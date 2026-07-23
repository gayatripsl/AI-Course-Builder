import axios from "axios";

export const LANGUAGE_MAP = {
  en: "English",
  hi: "Hindi",
  te: "Telugu",
  es: "Spanish",
};

const REQUEST_TIMEOUT_MS = 20000;

/**
 * Low-level helper: sends a prompt to Gemini and returns the raw text reply.
 */
async function callGemini(prompt) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set on the server. Add it to your .env file.");
  }

  const response = await axios.post(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${apiKey}`,
    { contents: [{ parts: [{ text: prompt }] }] },
    { timeout: REQUEST_TIMEOUT_MS }
  );

  const text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }
  return text;
}

/**
 * Sends a prompt that MUST return JSON, strips accidental markdown fences,
 * and parses it. Throws if the model didn't return valid JSON.
 */
export async function callGeminiJSON(prompt) {
  const rawText = await callGemini(prompt);
  const cleaned = rawText.replace(/```json|```/g, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new Error("Gemini did not return valid JSON.");
  }
}

/**
 * Same as callGeminiJSON, but validates the parsed result with `validate`
 * (which should throw/return false on bad shape) and retries once with a
 * follow-up prompt if the first attempt is malformed or incomplete.
 * This protects quiz generation from occasional bad model output
 * (missing fields, wrong option count, truncated JSON, etc).
 */
export async function callGeminiJSONWithRetry(prompt, validate, maxAttempts = 2) {
  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const parsed = await callGeminiJSON(prompt);
      if (!validate(parsed)) {
        throw new Error("Gemini response failed shape validation.");
      }
      return parsed;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

export function languageWord(language) {
  return LANGUAGE_MAP[language] || "English";
}

/**
 * Validates the shape of a { questions: [...] } quiz payload from Gemini.
 * Used to decide whether a retry is needed before sending bad data to the client.
 */
export function isValidQuizPayload(parsed, expectedCount) {
  if (!parsed || !Array.isArray(parsed.questions)) return false;
  if (expectedCount && parsed.questions.length < expectedCount) return false;
  return parsed.questions.every(
    (q) =>
      typeof q.question === "string" &&
      q.question.trim().length > 0 &&
      Array.isArray(q.options) &&
      q.options.length === 4 &&
      q.options.every((o) => typeof o === "string" && o.trim().length > 0) &&
      Number.isInteger(q.correctIndex) &&
      q.correctIndex >= 0 &&
      q.correctIndex <= 3 &&
      typeof q.explanation === "string"
  );
}
