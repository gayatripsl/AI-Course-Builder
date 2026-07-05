import express from "express";
import axios from "axios";

const router = express.Router();

// POST /api/quiz
// body: { topic: "python", language: "en", numQuestions: 5 }
// Uses Gemini to generate multiple-choice quiz questions as structured JSON.
router.post("/", async (req, res) => {
  const { topic, language = "en", numQuestions = 5 } = req.body;

  if (!topic || topic.trim() === "") {
    return res.status(400).json({ error: "A 'topic' field is required." });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: "GEMINI_API_KEY is not set on the server. Add it to your .env file.",
    });
  }

  const languageMap = {
    en: "English",
    hi: "Hindi",
    te: "Telugu",
    es: "Spanish",
  };
  const languageWord = languageMap[language] || "English";

  // We instruct the model to reply with ONLY JSON so we can parse it directly.
  const prompt = `Create a ${numQuestions}-question multiple choice quiz for a beginner learning "${topic}".
Write the questions, options, and explanations in ${languageWord}.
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
    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        contents: [{ parts: [{ text: prompt }] }],
      }
    );

    const rawText = response.data.candidates[0].content.parts[0].text;

    // Strip accidental markdown fences just in case the model adds them
    const cleaned = rawText.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(cleaned);

    res.json({ topic, language, ...parsed });
  } catch (error) {
    console.error("Gemini API error:", error.response?.data || error.message);
    res.status(500).json({
      error: "Failed to generate quiz. Check your API key, quota, or try again.",
    });
  }
});

export default router;
