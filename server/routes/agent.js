import express from "express";
import jwt from "jsonwebtoken";
import {
  runAgentToolLoop,
  callGeminiJSONWithRetry,
  languageWord,
  isValidQuizPayload,
} from "../services/llm.js";
import { searchYouTube } from "../services/youtube.js";
import CourseProgress from "../models/CourseProgress.js";

const router = express.Router();

// Auth is optional here: logged-in users get their remediation history
// saved (and read back by the agent as memory), guests still get the full
// agent experience, just without cross-session memory or persistence.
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
 * Tool declarations handed to the model. The MODEL decides which of these
 * to call, with what arguments, and in what order - this route does not
 * hardcode "call A, then B, then C". That decision-making is what makes
 * this an agent rather than a scripted pipeline.
 */
const AGENT_TOOLS = [
  {
    name: "check_prior_attempts",
    description:
      "Look up whether this learner has already tried (and possibly mastered) a given concept before, " +
      "either earlier in this same remediation session or in a past visit (if logged in). " +
      "Call this BEFORE committing to a diagnosed concept, so you don't recommend something already mastered.",
    parameters: {
      type: "object",
      properties: {
        concept: {
          type: "string",
          description:
            "The short concept name to check, e.g. 'recursion' or 'SQL joins'.",
        },
      },
      required: ["concept"],
    },
  },
  {
    name: "search_youtube_video",
    description:
      "Search YouTube for a beginner-friendly tutorial video on a specific search phrase. " +
      "Returns the best-matching video (title, channel, url, thumbnail) or null if nothing decent was found.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "A precise YouTube search phrase for the diagnosed concept, e.g. 'React useState hook explained for beginners'.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "generate_followup_quiz",
    description:
      "Generate a short multiple-choice check-up quiz focused ONLY on one concept, to test whether the " +
      "learner has mastered it after watching the recommended video. Call this LAST, once a concept has " +
      "been chosen and confirmed not to be already mastered.",
    parameters: {
      type: "object",
      properties: {
        concept: {
          type: "string",
          description: "The exact concept name the quiz should test.",
        },
        questionCount: {
          type: "integer",
          description: "How many questions to generate. Default 3.",
        },
      },
      required: ["concept"],
    },
  },
];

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

  const normalizedTopic = topic.trim().toLowerCase();
  const userId = req.userId || null;

  // Cache one DB lookup per request instead of hitting Mongo on every tool call.
  let progressDocPromise = null;
  const getProgressDoc = () => {
    if (!userId) return Promise.resolve(null);
    if (!progressDocPromise) {
      progressDocPromise = CourseProgress.findOne({
        user: userId,
        topic: normalizedTopic,
      });
    }
    return progressDocPromise;
  };

  // ---- Tool executors: the real work behind each tool the model can call ----
  const executors = {
    check_prior_attempts: async ({ concept }) => {
      const triedThisSession = priorConcepts.some(
        (c) => c.toLowerCase() === String(concept).toLowerCase(),
      );
      const course = await getProgressDoc();
      const record = course?.remediations?.find(
        (r) => r.concept.toLowerCase() === String(concept).toLowerCase(),
      );
      return {
        triedThisSession,
        priorRecord: record
          ? { attempts: record.attempts, mastered: record.mastered }
          : null,
      };
    },

    search_youtube_video: async ({ query }) => {
      const videos = await searchYouTube(query, language, 3);
      return {
        video: videos[0] || null,
        alternativesFound: Math.max(videos.length - 1, 0),
      };
    },

    generate_followup_quiz: async ({ concept, questionCount }) => {
      const count = Math.min(Math.max(Number(questionCount) || 3, 2), 5);
      const quizPrompt = `Create a ${count}-question multiple choice quiz for a beginner learning ONLY the concept "${concept}" (within the broader topic "${topic}").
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
      const result = await callGeminiJSONWithRetry(quizPrompt, (p) =>
        isValidQuizPayload(p, count),
      );
      return { questions: result.questions };
    },
  };

  const missedSummary = wrongQuestions
    .map(
      (q, i) =>
        `${i + 1}. Question: ${q.question}\n   Correct answer: ${q.options?.[q.correctIndex]}\n   Learner's answer: ${
          q.options?.[q.userAnswerIndex] ?? "(skipped)"
        }\n   Explanation: ${q.explanation || "n/a"}`,
    )
    .join("\n");

  const avoidList = priorConcepts.length
    ? `Concepts already targeted in this session (avoid re-selecting these unless truly necessary): ${priorConcepts.join(", ")}.`
    : "";

  const systemPrompt = `You are an autonomous learning-remediation agent embedded in an online course platform.
A learner is studying "${topic}". Your job, in order:
1. Read the questions they got wrong and diagnose the SINGLE most important underlying concept they are weak on.
   Keep it short and specific enough to search YouTube for (1-4 words), e.g. "recursion", "SQL joins", "React useState".
2. Call check_prior_attempts on your candidate concept. If priorRecord.mastered is true, pick a DIFFERENT
   underlying concept from the wrong answers instead - don't recommend something they already mastered.
3. Once you have a concept you're confident about, call search_youtube_video with a precise, beginner-friendly
   search phrase for it.
4. Call generate_followup_quiz for that exact concept to produce a short check-up quiz.
5. Only after those tool calls, respond with your FINAL answer as plain text - ONLY valid JSON, no markdown
   fences, no extra commentary - in exactly this shape:
{"concept": "string", "reason": "one short encouraging sentence (max 25 words) explaining the diagnosis directly to the learner"}

Call at most one tool per turn. Do not call the same tool twice with the same arguments. Mastery threshold for this platform is ${Math.round(
    MASTERY_THRESHOLD * 100,
  )}%.`;

  const userPrompt = `Topic: ${topic}
Missed questions:
${missedSummary}
${avoidList}`;

  const trace = [];
  const pushStep = (text) => trace.push(text);

  try {
    pushStep(
      `Reviewed ${wrongQuestions.length} question(s) you missed in "${topic}".`,
    );

    const { finalText, trace: toolTrace } = await runAgentToolLoop({
      systemPrompt,
      userPrompt,
      tools: AGENT_TOOLS,
      executors,
      maxSteps: 8,
    });

    // Turn the model's own tool-call trace into human-readable steps for the UI.
    let video = null;
    let followUpQuiz = [];
    for (const call of toolTrace) {
      if (call.tool === "check_prior_attempts") {
        const rec = call.result?.priorRecord;
        pushStep(
          rec
            ? `Checked prior attempts on "${call.args.concept}" — previously attempted ${rec.attempts}x, ${
                rec.mastered ? "already mastered" : "not yet mastered"
              }.`
            : `Checked prior attempts on "${call.args.concept}" — no prior history found.`,
        );
      } else if (call.tool === "search_youtube_video") {
        video = call.result?.video || video;
        pushStep(
          video
            ? `Searched YouTube for "${call.args.query}" — found "${video.title}" by ${video.channelTitle}.`
            : `Searched YouTube for "${call.args.query}" — no strong match found.`,
        );
      } else if (call.tool === "generate_followup_quiz") {
        followUpQuiz = call.result?.questions || followUpQuiz;
        pushStep(
          `Generated a ${followUpQuiz.length}-question check-up quiz on "${call.args.concept}".`,
        );
      }
    }

    let diagnosis;
    try {
      diagnosis = JSON.parse(finalText.replace(/```json|```/g, "").trim());
    } catch {
      throw new Error("Agent's final diagnosis was not valid JSON.");
    }
    if (!diagnosis?.concept) {
      throw new Error("Agent did not return a diagnosed concept.");
    }
    pushStep(
      `Diagnosed weak concept: "${diagnosis.concept}" — ${diagnosis.reason || ""}`,
    );

    // Safety net: if the model skipped a tool it should have called (rare,
    // but LLM tool use isn't 100% reliable), fill the gap directly rather
    // than surfacing a broken response to the learner.
    if (!video) {
      pushStep(
        `Searching YouTube for: "${diagnosis.concept} tutorial for beginners"`,
      );
      const videos = await searchYouTube(
        `${diagnosis.concept} tutorial for beginners`,
        language,
        3,
      );
      video = videos[0] || null;
    }
    if (!followUpQuiz.length) {
      const { questions } = await executors.generate_followup_quiz({
        concept: diagnosis.concept,
      });
      followUpQuiz = questions;
    }

    pushStep("Ready with a targeted check-up quiz.");

    res.json({
      steps: trace,
      concept: diagnosis.concept,
      conceptReason: diagnosis.reason,
      video,
      followUpQuiz,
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
