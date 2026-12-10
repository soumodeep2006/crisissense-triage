import { GoogleGenAI, type Schema } from "@google/genai";

export const GEMINI_MODEL = "gemini-2.5-flash";
export const GEMINI_COMPAT_FALLBACK_MODEL = "gemini-3.5-flash-lite";
export const TRIAGE_TEMPERATURE = 0.1;

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;
let resolvedModel = GEMINI_MODEL;

/**
 * Returns a configured Gemini client if `GEMINI_API_KEY` is present and valid.
 *
 * @returns Initialized `GoogleGenAI` client instance.
 * @throws {Error} When `GEMINI_API_KEY` is missing or left as the placeholder value.
 */
export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    throw new Error("GEMINI_API_KEY is missing or unconfigured.");
  }

  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedApiKey = apiKey;
    resolvedModel = GEMINI_MODEL;
  }

  return cachedClient;
}

export interface StructuredAgentCallOptions {
  systemInstruction: string;
  userPrompt: string;
  responseSchema: Schema;
}

function isModelNotFoundError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes("NOT_FOUND") &&
    message.includes("no longer available")
  );
}

/**
 * Executes a deterministic (temperature 0.1) structured JSON call against Gemini.
 * Uses `gemini-2.5-flash` first and transparently falls back to `gemini-3.5-flash-lite`
 * only if the API reports the model is retired for the caller's key.
 *
 * @template T - Expected parsed JSON output shape.
 * @param options - System instruction, user prompt, and OpenAPI response schema.
 * @returns Parsed structured JSON payload of type `T`.
 * @throws {Error} When Gemini returns an empty response or an API error occurs.
 */
export async function generateStructuredJson<T>({
  systemInstruction,
  userPrompt,
  responseSchema,
}: StructuredAgentCallOptions): Promise<T> {
  const ai = getGeminiClient();

  const invoke = (model: string) =>
    ai.models.generateContent({
      model,
      contents: userPrompt,
      config: {
        systemInstruction,
        temperature: TRIAGE_TEMPERATURE,
        responseMimeType: "application/json",
        responseSchema,
      },
    });

  let response;
  try {
    response = await invoke(resolvedModel);
  } catch (error) {
    if (
      resolvedModel === GEMINI_MODEL &&
      isModelNotFoundError(error)
    ) {
      resolvedModel = GEMINI_COMPAT_FALLBACK_MODEL;
      response = await invoke(resolvedModel);
    } else {
      throw error;
    }
  }

  const text = response.text?.trim();
  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  return JSON.parse(text) as T;
}
