import Constants from "expo-constants";
import type { Candidate, Content, FunctionCall, Tool } from "@google/genai/web";

export const GEMINI_MODEL = "gemini-3.5-flash-lite";
export const GEMINI_MAX_OUTPUT_TOKENS = 650;
export const GEMINI_TEMPERATURE = 0.4;

export interface ProxyGenerateContentParams {
  model?: string;
  contents: Content[];
  systemInstruction?: string;
  tools?: Tool[];
  temperature?: number;
  maxOutputTokens?: number;
  authToken: string;
  signal?: AbortSignal;
}

export interface ProxyGenerateContentResponse {
  candidates?: Candidate[];
  text?: string;
  functionCalls?: FunctionCall[];
}

export class AiBackendError extends Error {
  code: string;
  status: number;

  constructor(message: string, code: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export function getAiApiUrl(): string {
  const configuredBase = process.env.EXPO_PUBLIC_AI_API_BASE_URL?.trim();
  if (configuredBase) {
    return `${configuredBase.replace(/\/+$/, "")}/api/ai/generate`;
  }

  if (process.env.EXPO_OS === "web") {
    return "/api/ai/generate";
  }

  if (__DEV__) {
    const hostUri = Constants.expoConfig?.hostUri;
    if (hostUri) {
      const protocol =
        hostUri.startsWith("http://") || hostUri.startsWith("https://")
          ? ""
          : "http://";
      return `${protocol}${hostUri}/api/ai/generate`;
    }
    return "http://localhost:8081/api/ai/generate";
  }

  throw new AiBackendError(
    "Missing EXPO_PUBLIC_AI_API_BASE_URL for production AI backend.",
    "BACKEND_URL_NOT_CONFIGURED",
    0,
  );
}

export async function generateGeminiContentViaBackend(
  params: ProxyGenerateContentParams,
): Promise<ProxyGenerateContentResponse> {
  const url = getAiApiUrl();
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.authToken}`,
    },
    signal: params.signal,
    body: JSON.stringify({
      model: params.model ?? GEMINI_MODEL,
      contents: params.contents,
      systemInstruction: params.systemInstruction,
      tools: params.tools,
      temperature: params.temperature ?? GEMINI_TEMPERATURE,
      maxOutputTokens: params.maxOutputTokens ?? GEMINI_MAX_OUTPUT_TOKENS,
    }),
  });

  const payload = (await res.json().catch(() => null)) as
    | (ProxyGenerateContentResponse & { error?: string; code?: string })
    | null;

  if (!res.ok) {
    throw new AiBackendError(
      payload?.error || `AI service request failed (${res.status}).`,
      payload?.code || "AI_PROXY_ERROR",
      res.status,
    );
  }

  return {
    candidates: payload?.candidates ?? [],
    text: payload?.text ?? "",
    functionCalls: payload?.functionCalls ?? [],
  };
}
