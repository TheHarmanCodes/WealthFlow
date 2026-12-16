import { GoogleGenAI, type Content, type Tool } from "@google/genai";

const ALLOWED_MODELS = new Set([
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
]);

interface JwkKey {
  kid?: string;
  kty?: string;
  n?: string;
  e?: string;
  alg?: string;
  use?: string;
}

let cachedJwks: JwkKey[] | null = null;
let cachedJwksAt = 0;
const JWKS_TTL_MS = 10 * 60 * 1000;

function decodeBase64UrlToUint8Array(input: string): Uint8Array {
  const base64 = input.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const bytes = decodeBase64UrlToUint8Array(segment);
  const json = new TextDecoder().decode(bytes);
  return JSON.parse(json) as T;
}

async function fetchClerkJwks(forceRefresh = false): Promise<JwkKey[]> {
  const now = Date.now();
  if (!forceRefresh && cachedJwks && now - cachedJwksAt < JWKS_TTL_MS) {
    return cachedJwks;
  }

  const clerkSecret = process.env.CLERK_SECRET_KEY?.trim();
  if (!clerkSecret) {
    throw new Error("CLERK_SECRET_KEY is not configured on the server.");
  }

  const res = await fetch("https://api.clerk.com/v1/jwks", {
    headers: {
      Authorization: `Bearer ${clerkSecret}`,
    },
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch Clerk JWKS (${res.status}).`);
  }

  const data = (await res.json()) as { keys?: JwkKey[] };
  cachedJwks = Array.isArray(data.keys) ? data.keys : [];
  cachedJwksAt = now;
  return cachedJwks;
}

async function verifyClerkBearerToken(
  authHeader: string | null,
): Promise<{ userId: string }> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new Error("Missing Bearer authorization token.");
  }

  const token = authHeader.slice("Bearer ".length).trim();
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed session token.");
  }

  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(
    encodedHeader,
  );
  const payload = decodeBase64UrlJson<{
    sub?: string;
    exp?: number;
    nbf?: number;
  }>(encodedPayload);

  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("Unsupported token signing algorithm.");
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== "number" || payload.exp <= nowSec) {
    throw new Error("Session token has expired.");
  }
  if (typeof payload.nbf === "number" && payload.nbf > nowSec + 5) {
    throw new Error("Session token is not valid yet.");
  }
  if (typeof payload.sub !== "string" || !payload.sub.trim()) {
    throw new Error("Session token missing subject.");
  }

  let keys = await fetchClerkJwks(false);
  let jwk = keys.find((k) => k.kid === header.kid && k.kty === "RSA");
  if (!jwk) {
    keys = await fetchClerkJwks(true);
    jwk = keys.find((k) => k.kid === header.kid && k.kty === "RSA");
  }
  if (!jwk) {
    throw new Error("No matching signing key found for session token.");
  }

  const cryptoKey = await crypto.subtle.importKey(
    "jwk",
    jwk as JsonWebKey,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );

  const signingInput = new TextEncoder().encode(
    `${encodedHeader}.${encodedPayload}`,
  );
  const signature = decodeBase64UrlToUint8Array(encodedSignature);
  const verified = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    signature.buffer as ArrayBuffer,
    signingInput,
  );

  if (!verified) {
    throw new Error("Invalid session token signature.");
  }

  return { userId: payload.sub };
}

export async function POST(request: Request): Promise<Response> {
  try {
    await verifyClerkBearerToken(request.headers.get("Authorization"));
  } catch (err) {
    return Response.json(
      {
        error: err instanceof Error ? err.message : "Authentication required.",
        code: "UNAUTHORIZED",
      },
      { status: 401 },
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return Response.json(
      {
        error:
          "Server GEMINI_API_KEY is not configured. Add GEMINI_API_KEY to your server environment.",
        code: "GEMINI_NOT_CONFIGURED",
      },
      { status: 503 },
    );
  }

  try {
    const body = (await request.json()) as {
      model?: string;
      contents?: Content[];
      systemInstruction?: string;
      tools?: Tool[];
      temperature?: number;
      maxOutputTokens?: number;
    };

    if (!Array.isArray(body.contents) || body.contents.length === 0) {
      return Response.json(
        { error: "Request contents are required." },
        { status: 400 },
      );
    }

    const model =
      body.model && ALLOWED_MODELS.has(body.model)
        ? body.model
        : "gemini-3.5-flash-lite";

    const maxOutputTokens =
      typeof body.maxOutputTokens === "number" &&
      body.maxOutputTokens > 0 &&
      body.maxOutputTokens <= 8192
        ? Math.round(body.maxOutputTokens)
        : 650;

    const temperature =
      typeof body.temperature === "number" &&
      body.temperature >= 0 &&
      body.temperature <= 2
        ? body.temperature
        : 0.4;

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: body.contents,
      config: {
        systemInstruction: body.systemInstruction,
        tools: body.tools,
        temperature,
        maxOutputTokens,
      },
    });

    return Response.json({
      candidates: response.candidates ?? [],
      text: response.text ?? "",
      functionCalls: response.functionCalls ?? [],
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gemini request failed on server.";
    return Response.json(
      { error: message, code: "GEMINI_ERROR" },
      { status: 502 },
    );
  }
}
