import express from "express";
import {
  callGeminiJSONWithRetry,
  languageWord,
  isValidQuizPayload,
} from "../services/llm.js";

const router = express.Router();

const ALLOWED_DIFFICULTIES = ["easy", "medium", "hard"];

const DIFFICULTY_INSTRUCTIONS = {
  easy: "Keep questions at a true beginner level - basic definitions and simple recognition.",
  medium:
    "Use an intermediate level - some questions should require applying a concept, not just recalling it.",
  hard: "Use a challenging level - include edge cases, comparisons between similar concepts, and questions that require real understanding, not just memorization.",
};

// Fisher-Yates shuffle of a question's options, keeping correctIndex accurate.
// This means retaking the same topic doesn't show answers in the same position.
function shuffleQuestionOptions(question) {
  const options = [...question.options];
  const correctOption = options[question.correctIndex];

  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }

  return {
    ...question,
    options,
    correctIndex: options.indexOf(correctOption),
  };
}

// POST /api/quiz
// body: { topic: "python", language: "en", numQuestions: 5, difficulty: "medium" }
// Uses Gemini to generate multiple-choice quiz questions as structured JSON,
// validates the shape (retrying once if malformed), then shuffles each
// question's option order server-side.
router.post("/", async (req, res) => {
  const {
    topic,
    language = "en",
    numQuestions = 5,
    difficulty = "medium",
  } = req.body;

  if (!topic || topic.trim() === "") {
    return res.status(400).json({ error: "A 'topic' field is required." });
  }

  const safeNumQuestions = Math.min(Math.max(Number(numQuestions) || 5, 1), 15);
  const safeDifficulty = ALLOWED_DIFFICULTIES.includes(difficulty)
    ? difficulty
    : "medium";

  // We instruct the model to reply with ONLY JSON so we can parse it directly.
  const prompt = `Create a ${safeNumQuestions}-question multiple choice quiz for someone learning "${topic}".
Difficulty level: ${safeDifficulty}. ${DIFFICULTY_INSTRUCTIONS[safeDifficulty]}
Write the questions, options, and explanations in ${languageWord(language)}.
Every question must have EXACTLY 4 options, and correctIndex must be an integer 0-3 pointing to the right one.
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

  try {
    const parsed = await callGeminiJSONWithRetry(prompt, (p) =>
      isValidQuizPayload(p, safeNumQuestions),
    );

    const questions = parsed.questions
      .slice(0, safeNumQuestions)
      .map(shuffleQuestionOptions);

    res.json({ topic, language, difficulty: safeDifficulty, questions });
  } catch (error) {
    console.error("Gemini API error:", error.response?.data || error.message);
    res.status(502).json({
      error: "Failed to generate a valid quiz right now. Please try again.",
    });
  }
});

export default router;
