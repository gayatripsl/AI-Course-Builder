import axios from "axios";

// This service used to call Google's Gemini API. It now calls Groq's
// OpenAI-compatible chat completions API instead, because Gemini's free
// tier requires a linked billing account on some Google accounts (even
// though it's not charged), and Groq's free tier works with no card at all.
// All function names/exports are kept the same as before so the routes
// that use this service (quiz.js, agent.js) didn't need to change.

export const LANGUAGE_MAP = {
  en: "English",
  hi: "Hindi",
  te: "Telugu",
  es: "Spanish",
};

const REQUEST_TIMEOUT_MS = 20000;
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
// Free, fast, and supports both JSON mode and tool-calling on Groq.
const MODEL = "llama-3.3-70b-versatile";

function getApiKey() {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GROQ_API_KEY is not set on the server. Add it to your .env file.",
    );
  }
  return apiKey;
}

/**
 * Low-level helper: sends a prompt and returns the raw text reply.
 */
async function callLLM(prompt, { jsonMode = false } = {}) {
  const apiKey = getApiKey();

  let response;
  try {
    response = await axios.post(
      GROQ_URL,
      {
        model: MODEL,
        messages: [{ role: "user", content: prompt }],
        ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        timeout: REQUEST_TIMEOUT_MS,
      },
    );
  } catch (err) {
    throw new Error(
      `Groq API error: ${err.response?.data?.error?.message || err.message}`,
    );
  }

  const text = response.data?.choices?.[0]?.message?.content;
  if (!text) {
    throw new Error("Groq returned an empty response.");
  }
  return text;
}

/**
 * Sends a prompt that MUST return JSON, strips accidental markdown fences,
 * and parses it. Throws if the model didn't return valid JSON.
 */
export async function callGeminiJSON(prompt) {
  // Ask Groq's JSON mode to enforce valid JSON output directly.
  const jsonInstructedPrompt = `${prompt}\n\nRespond with ONLY the JSON object, nothing else.`;
  const rawText = await callLLM(jsonInstructedPrompt, { jsonMode: true });
  const cleaned = rawText.replace(/```json|```/g, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new Error("Model did not return valid JSON.");
  }
}

/**
 * Same as callGeminiJSON, but validates the parsed result with `validate`
 * and retries once with a follow-up prompt if the first attempt is
 * malformed or incomplete (missing fields, wrong option count, etc).
 */
export async function callGeminiJSONWithRetry(
  prompt,
  validate,
  maxAttempts = 2,
) {
  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const parsed = await callGeminiJSON(prompt);
      if (!validate(parsed)) {
        throw new Error("Model response failed shape validation.");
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
 * Runs a genuine agentic tool-calling loop using Groq's OpenAI-compatible
 * function calling. The model itself decides which declared tool to call,
 * with what arguments, and in what order - this is not a hardcoded
 * sequence of prompts.
 *
 * - `tools`: array of tool declarations
 *     [{ name, description, parameters: <JSON schema> }, ...]
 * - `executors`: { [toolName]: async (args) => resultObject }
 * - Loop ends when the model responds with plain content instead of a
 *   tool call. That content is expected to be the final JSON answer.
 *
 * Returns { finalText, trace } where `trace` is an ordered list of
 * { tool, args, result } for every tool call the agent made.
 */
export async function runAgentToolLoop({
  systemPrompt,
  userPrompt,
  tools,
  executors,
  maxSteps = 6,
}) {
  const apiKey = getApiKey();

  const messages = [
    ...(systemPrompt ? [{ role: "system", content: systemPrompt }] : []),
    { role: "user", content: userPrompt },
  ];

  const openAiTools = (tools || []).map((t) => ({
    type: "function",
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters,
    },
  }));

  const trace = [];
  const calledSignatures = new Set();

  for (let step = 0; step < maxSteps; step++) {
    // On the final allowed step, stop offering tools entirely so the model
    // is forced to produce its final text answer instead of requesting
    // another tool call it won't get to use. This is what actually
    // prevents "exceeded max reasoning steps" when a model over-calls tools.
    const isLastStep = step === maxSteps - 1;

    let response;
    try {
      response = await axios.post(
        GROQ_URL,
        {
          model: MODEL,
          messages,
          ...(isLastStep
            ? {}
            : {
                tools: openAiTools.length ? openAiTools : undefined,
                tool_choice: openAiTools.length ? "auto" : undefined,
              }),
        },
        {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          timeout: REQUEST_TIMEOUT_MS,
        },
      );
    } catch (err) {
      throw new Error(
        `Groq tool-call request failed: ${err.response?.data?.error?.message || err.message}`,
      );
    }

    const message = response.data?.choices?.[0]?.message;
    const toolCalls = isLastStep ? null : message?.tool_calls;

    if (!toolCalls || toolCalls.length === 0) {
      const finalText = message?.content;
      if (!finalText) {
        throw new Error(
          "Agent loop ended without a final answer or tool call.",
        );
      }
      return { finalText, trace };
    }

    // Echo the model's own tool call request back into the conversation so
    // it has full memory of what it decided to do, then run the real tool.
    // Only handle the first tool call per turn to keep the trace linear
    // and easy to turn into human-readable UI steps.
    const call = toolCalls[0];
    const name = call.function?.name;
    let args = {};
    try {
      args = JSON.parse(call.function?.arguments || "{}");
    } catch {
      args = {};
    }

    messages.push({
      role: "assistant",
      content: message.content || null,
      tool_calls: [call],
    });

    // Guard against the model calling the exact same tool with the exact
    // same arguments repeatedly (a common way tool-calling loops stall) -
    // return the cached result instead of re-running the side effect, so
    // the model still gets an answer and can move on.
    const signature = `${name}:${JSON.stringify(args)}`;
    let result;
    if (calledSignatures.has(signature)) {
      result = {
        note: "Already called with these exact arguments earlier.",
        repeated: true,
      };
    } else {
      calledSignatures.add(signature);
      const executor = executors[name];
      try {
        result = executor
          ? await executor(args)
          : { error: `Unknown tool "${name}".` };
      } catch (err) {
        result = { error: err.message || "Tool execution failed." };
      }
      trace.push({ tool: name, args, result });
    }

    messages.push({
      role: "tool",
      tool_call_id: call.id,
      content: JSON.stringify(result),
    });
  }

  throw new Error(
    "Agent exceeded its maximum reasoning steps without finishing.",
  );
}

/**
 * Validates the shape of a { questions: [...] } quiz payload.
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
      typeof q.explanation === "string",
  );
}
