import OpenAI from "openai";
import { env } from "../config/env";
import { logger } from "../utils/logger";

const OLLAMA_TIMEOUT = 30000;

export interface LlmCallOptions {
  model?: string;
  maxTokens?: number;
  temperature?: number;
  parseJson?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export interface LlmResponse {
  content: string;
  model: string;
  tokensIn: number;
  tokensOut: number;
  latencyMs: number;
}

let openaiClient: OpenAI | null = null;

function getClient(): OpenAI {
  if (!openaiClient) {
    openaiClient = new OpenAI({
      apiKey: env.OPENAI_API_KEY,
      timeout: 15000,
      maxRetries: 2,
    });
  }
  return openaiClient;
}

export async function callOpenAI(
  systemPrompt: string,
  userMessage: string,
  options: LlmCallOptions = {}
): Promise<LlmResponse> {
  const {
    model = "gpt-4o-mini",
    maxTokens = 500,
    temperature = 0.7,
    parseJson = false,
    timeoutMs = 15000,
    signal,
  } = options;

  const start = Date.now();
  const client = getClient();

  const response = await client.chat.completions.create(
    {
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      response_format: parseJson ? { type: "json_object" } : undefined,
      temperature,
      max_tokens: maxTokens,
    },
    { signal, timeout: timeoutMs }
  );

  const latency = Date.now() - start;
  const content = response.choices[0]?.message?.content || "";
  const tokensIn = response.usage?.prompt_tokens || 0;
  const tokensOut = response.usage?.completion_tokens || 0;

  logger.debug({ model, latency, tokensIn, tokensOut }, "OpenAI call");

  return { content, model, tokensIn, tokensOut, latencyMs: latency };
}

export async function callOllama(
  systemPrompt: string,
  userMessage: string,
  options: LlmCallOptions = {}
): Promise<LlmResponse> {
  const {
    model = env.OLLAMA_MODEL,
    maxTokens = 500,
    temperature = 0.7,
    parseJson = false,
    timeoutMs = OLLAMA_TIMEOUT,
    signal,
  } = options;

  const baseUrl = (env.OLLAMA_BASE_URL || "http://localhost:11434").replace(/\/+$/, "");
  const start = Date.now();

  const response = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      stream: false,
      options: {
        temperature,
        num_predict: maxTokens,
      },
    }),
    signal: signal ?? AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    throw new Error(`Ollama API returned ${response.status}: ${await response.text()}`);
  }

  const data = await response.json() as any;
  const latency = Date.now() - start;

  const content = data.message?.content || "";
  const tokensOut = content.split(/\s+/).length;

  if (parseJson) {
    try { return JSON.parse(content); }
    catch { return content; }
  }

  return { content, model, tokensIn: tokensOut * 2, tokensOut, latencyMs: latency };
}

export async function callTogether(
  systemPrompt: string,
  userMessage: string,
  options: LlmCallOptions = {}
): Promise<LlmResponse> {
  const {
    model = "meta-llama/Meta-Llama-3-70B-Instruct-Turbo",
    maxTokens = 500,
    temperature = 0.7,
    timeoutMs = 10000,
    signal,
  } = options;

  const start = Date.now();

  const response = await fetch("https://api.together.xyz/v1/chat/completions", {
    signal,
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.TOGETHER_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      temperature,
      max_tokens: maxTokens,
    }),
  });

  if (!response.ok) {
    throw new Error(`Together API returned ${response.status}: ${await response.text()}`);
  }

  const data = (await response.json()) as any;
  const latency = Date.now() - start;

  return {
    content: data.choices?.[0]?.message?.content || "",
    model,
    tokensIn: data.usage?.prompt_tokens || 0,
    tokensOut: data.usage?.completion_tokens || 0,
    latencyMs: latency,
  };
}
