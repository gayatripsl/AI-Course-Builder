import express from "express";
import jwt from "jsonwebtoken";
import {
  callGeminiJSONWithRetry,
  languageWord,
  isValidQuizPayload,
} from "../services/llm.js";
import { searchYouTube } from "../services/youtube.js";
import CourseProgress from "../models/CourseProgress.js";

const router = express.Router();

// Auth is optional here: logged-in users get their remediation history
// saved, guests still get the full agent experience, just not persisted.
function attachUserIfPresent(req, _res, next) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    try {
      const decoded = jwt.verify(
        authHeader.split(" ")[1],
        process.env.JWT_SECRET,
      );
      req.userId = decoded.userId;
    } catch {
      // invalid/expired token: just treat as a guest, don't fail the request
    }
  }
  next();
}
router.use(attachUserIfPresent);

const MASTERY_THRESHOLD = 0.7; // 70%+ on the follow-up quiz counts as mastered

/**
 * POST /api/agent/remediate
 * body: {
 *   topic: "python",
 *   language: "en",
 *   wrongQuestions: [{ question, options, correctIndex, userAnswerIndex, explanation }],
 *   priorConcepts: ["loops"]   // optional - concepts already covered in earlier loops, to avoid repeats
 * }
 *
 * This is the agent's OBSERVE -> REASON -> ACT loop:
 *  1. OBSERVE  - look at exactly which questions the user got wrong
 *  2. REASON   - ask Gemini to diagnose the single weakest underlying concept
 *  3. ACT (1)  - the agent decides a search query itself and calls the YouTube tool
 *  4. ACT (2)  - the agent calls Gemini again to generate a focused follow-up quiz
 * Each step is returned in `steps` so the UI can show the agent's reasoning trace.
 */
router.post("/remediate", async (req, res) => {
  const {
    topic,
    language = "en",
    wrongQuestions = [],
    priorConcepts = [],
  } = req.body;

  if (!topic || topic.trim() === "") {
    return res.status(400).json({ error: "A 'topic' field is required." });
  }
  if (!Array.isArray(wrongQuestions) || wrongQuestions.length === 0) {
    return res
      .status(400)
      .json({ error: "At least one 'wrongQuestions' entry is required." });
  }

  const steps = [];

  try {
    // ---- STEP 1: OBSERVE ----
    steps.push(
      `Reviewed ${wrongQuestions.length} question(s) you missed in "${topic}".`,
    );

    // ---- STEP 2: REASON ----
    const missedSummary = wrongQuestions
      .map(
        (q, i) =>
          `${i + 1}. Question: ${q.question}\n   Correct answer: ${q.options?.[q.correctIndex]}\n   Your answer: ${q.options?.[q.userAnswerIndex] ?? "(skipped)"}\n   Explanation: ${q.explanation || "n/a"}`,
      )
      .join("\n");

    const avoidList = priorConcepts.length
      ? `Do NOT choose any of these concepts again, the learner already tried them: ${priorConcepts.join(", ")}.`
      : "";

    const diagnosisPrompt = `You are a learning agent for a course on "${topic}".
A learner just got these quiz questions wrong:
${missedSummary}

Diagnose the SINGLE most important underlying concept the learner is weak on (a short 1-4 word concept name, specific enough to search YouTube for, e.g. "recursion", "SQL joins", "React useState").
${avoidList}
Also write one short, encouraging sentence (max 25 words) explaining the diagnosis directly to the learner, and a good YouTube search phrase to find a beginner-friendly video on exactly that concept.

Respond with ONLY valid JSON (no markdown fences, no extra text) in exactly this shape:
{
  "concept": "string",
  "reason": "string",
  "youtubeSearchPhrase": "string"
}`;

    const diagnosis = await callGeminiJSONWithRetry(
      diagnosisPrompt,
      (p) =>
        typeof p?.concept === "string" &&
        p.concept.trim().length > 0 &&
        typeof p?.reason === "string" &&
        typeof p?.youtubeSearchPhrase === "string" &&
        p.youtubeSearchPhrase.trim().length > 0,
    );
    steps.push(
      `Diagnosed weak concept: "${diagnosis.concept}" — ${diagnosis.reason}`,
    );

    // ---- STEP 3: ACT (tool call #1 - YouTube search, agent-chosen query) ----
    steps.push(`Searching YouTube for: "${diagnosis.youtubeSearchPhrase}"`);
    const videos = await searchYouTube(
      diagnosis.youtubeSearchPhrase,
      language,
      3,
    );
    const video = videos[0] || null;
    if (video) {
      steps.push(`Found a video: "${video.title}" by ${video.channelTitle}.`);
    } else {
      steps.push("No strong video match found — continuing without one.");
    }

    // ---- STEP 4: ACT (tool call #2 - generate a focused follow-up quiz) ----
    steps.push(
      `Generating a 3-question check-up quiz on "${diagnosis.concept}".`,
    );
    const quizPrompt = `Create a 3-question multiple choice quiz for a beginner learning ONLY the concept "${diagnosis.concept}" (within the broader topic "${topic}").
Write the questions, options, and explanations in ${languageWord(language)}.
Respond with ONLY valid JSON (no markdown fences, no extra text) in exactly this shape:
{
  "questions": [
    {
      "question": "string",
      "options": ["string", "string", "string", "string"],
      "correctIndex": 0,
      "explanation": "string"
    }
  ]
}`;
    const followUp = await callGeminiJSONWithRetry(quizPrompt, (p) =>
      isValidQuizPayload(p, 3),
    );
    steps.push("Ready with a targeted check-up quiz.");

    res.json({
      steps,
      concept: diagnosis.concept,
      conceptReason: diagnosis.reason,
      video,
      followUpQuiz: followUp.questions,
    });
  } catch (error) {
    console.error(
      "Agent remediate error:",
      error.response?.data || error.message,
    );
    res.status(500).json({
      error:
        "The learning agent hit an error. Check API keys/quota, or try again.",
    });
  }
});

/**
 * POST /api/agent/submit-followup
 * body: { topic, concept, correctCount, totalQuestions }
 *
 * Records whether the learner mastered the concept the agent targeted.
 * Only persists if the request is authenticated; guests still get the
 * mastered/notMastered verdict back so the loop can continue client-side.
 */
router.post("/submit-followup", async (req, res) => {
  const { topic, concept, correctCount, totalQuestions } = req.body;

  if (
    !topic ||
    !concept ||
    totalQuestions === undefined ||
    correctCount === undefined
  ) {
    return res.status(400).json({
      error: "topic, concept, correctCount, and totalQuestions are required.",
    });
  }

  const scorePercent = Math.round((correctCount / totalQuestions) * 100);
  const mastered = correctCount / totalQuestions >= MASTERY_THRESHOLD;

  if (!req.userId) {
    // Guest: return the verdict but nothing to persist.
    return res.json({ mastered, scorePercent, attempts: null });
  }

  try {
    const normalizedTopic = topic.trim().toLowerCase();
    let course = await CourseProgress.findOne({
      user: req.userId,
      topic: normalizedTopic,
    });
    if (!course) {
      course = new CourseProgress({
        user: req.userId,
        topic: normalizedTopic,
        displayTopic: topic.trim(),
      });
    }

    const existing = course.remediations.find(
      (r) => r.concept.toLowerCase() === concept.toLowerCase(),
    );
    if (existing) {
      existing.attempts += 1;
      existing.mastered = existing.mastered || mastered;
      existing.lastAttemptAt = new Date();
    } else {
      course.remediations.push({ concept, attempts: 1, mastered });
    }
    course.lastActivity = new Date();
    await course.save();

    const saved = course.remediations.find(
      (r) => r.concept.toLowerCase() === concept.toLowerCase(),
    );

    res.json({ mastered, scorePercent, attempts: saved.attempts });
  } catch (error) {
    console.error("submit-followup error:", error.message);
    res.status(500).json({ error: "Could not save remediation result." });
  }
});

export default router;
