import { env } from "../config/env";
import { logger } from "../utils/logger";
import { scoreConfidence, shouldAcceptResponse } from "../engine/confidence-scorer";
import { withCircuitBreaker } from "../utils/circuit-breaker";

export type TaskType = "chat" | "decompose" | "nudge" | "intent" | "tone_analysis";

interface LlmResult {
  content: string;
  model: string;
  tokensIn: number;
  tokensOut: number;
  latencyMs: number;
}

interface ModelConfig {
  provider: "openai" | "together" | "ollama";
  model: string;
  parseJson: boolean;
  timeoutMs: number;
  maxTokens: number;
}

const useOllama = !!env.OLLAMA_BASE_URL;

const MODEL_CONFIGS: Record<TaskType, ModelConfig> = {
  chat:        { provider: useOllama ? "ollama" : "openai",   model: useOllama ? env.OLLAMA_MODEL : "gpt-4o-mini", parseJson: false, timeoutMs: 15000, maxTokens: 300 },
  nudge:       { provider: useOllama ? "ollama" : "openai",   model: useOllama ? env.OLLAMA_MODEL : "gpt-4o-mini", parseJson: false, timeoutMs: 15000, maxTokens: 300 },
  intent:      { provider: useOllama ? "ollama" : "openai",   model: useOllama ? env.OLLAMA_MODEL : "gpt-4o-mini", parseJson: true,  timeoutMs: 15000, maxTokens: 300 },
  decompose:   { provider: useOllama ? "ollama" : "openai",   model: useOllama ? env.OLLAMA_MODEL : "gpt-4o",      parseJson: true,  timeoutMs: 60000, maxTokens: 1000 },
  tone_analysis: { provider: useOllama ? "ollama" : "together", model: useOllama ? env.OLLAMA_MODEL : "meta-llama/Meta-Llama-3-70B-Instruct-Turbo", parseJson: true, timeoutMs: 30000, maxTokens: 500 },
};

const FALLBACK_CHAIN: Record<string, string[]> = {
  "gpt-4o": ["gpt-4o-mini"],
  "gpt-4o-mini": [],
  "meta-llama/Meta-Llama-3-70B-Instruct-Turbo": ["gpt-4o-mini"],
};

async function callOpenAI(
  model: string,
  systemPrompt: string,
  userMessage: string,
  parseJson: boolean,
  timeoutMs: number,
  maxTokens: number,
  signal?: AbortSignal
): Promise<any> {
  const start = Date.now();
  const { OpenAI } = await import("openai");

  const openai = new OpenAI({
    apiKey: env.OPENAI_API_KEY,
    timeout: timeoutMs,
    maxRetries: 0,
  });

  const response = await openai.chat.completions.create(
    {
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      response_format: parseJson ? { type: "json_object" } : undefined,
      temperature: 0.7,
      max_tokens: maxTokens,
    },
    { signal }
  );

  const latency = Date.now() - start;
  const content = response.choices[0]?.message?.content || "";
  const tokensIn = response.usage?.prompt_tokens || 0;
  const tokensOut = response.usage?.completion_tokens || 0;

  logger.debug({ model, latency, tokensIn, tokensOut }, "OpenAI call");

  if (parseJson) {
    try { return JSON.parse(content); }
    catch { return content; }
  }

  return { content, model, tokensIn, tokensOut, latencyMs: latency };
}

async function callTogether(
  model: string,
  systemPrompt: string,
  userMessage: string,
  timeoutMs: number,
  maxTokens: number,
  signal?: AbortSignal
): Promise<LlmResult> {
  const start = Date.now();

  const response = await fetch("https://api.together.xyz/v1/chat/completions", {
    signal,
    method: "POST",
    headers: {
      "Authorization": `Bearer ${env.TOGETHER_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      temperature: 0.7,
      max_tokens: maxTokens,
    }),
  });

  if (!response.ok) {
    throw new Error(`Together API returned ${response.status}: ${await response.text()}`);
  }

  const data = await response.json() as any;
  const latency = Date.now() - start;

  return {
    content: data.choices?.[0]?.message?.content || "",
    model,
    tokensIn: data.usage?.prompt_tokens || 0,
    tokensOut: data.usage?.completion_tokens || 0,
    latencyMs: latency,
  };
}

export async function llmRouter(
  task: TaskType,
  prompt: string,
  systemPrompt?: string
): Promise<any> {
  const config = MODEL_CONFIGS[task];
  if (!config) {
    throw new Error(`Unknown task type: ${task}`);
  }

  const circuitName = `llm:${config.provider}:${config.model}`;

  return withCircuitBreaker(
    circuitName,
    async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), config.timeoutMs);

      try {
        let result: any;

        if (config.provider === "openai") {
          result = await callOpenAI(
            config.model, systemPrompt || "", prompt,
            config.parseJson, config.timeoutMs, config.maxTokens,
            controller.signal
          );
        } else if (config.provider === "ollama") {
          const { callOllama } = await import("./client");
          result = await callOllama(
            systemPrompt || "", prompt,
            { model: config.model, parseJson: config.parseJson, timeoutMs: config.timeoutMs, maxTokens: config.maxTokens, signal: controller.signal }
          );
        } else {
          result = await callTogether(
            config.model, systemPrompt || "", prompt,
            config.timeoutMs, config.maxTokens,
            controller.signal
          );
        }

        clearTimeout(timeout);

        // Confidence scoring for non-JSON responses
        if (typeof result === "object" && result.content) {
          const scored = scoreConfidence(
            result.content, result.model,
            result.latencyMs, result.tokensIn + result.tokensOut
          );

          if (scored.needsEscalation) {
            const fallbacks = FALLBACK_CHAIN[config.model] || [];
            for (const fallbackModel of fallbacks) {
              logger.warn({ from: config.model, to: fallbackModel, reason: scored.reason }, "Escalating to fallback model");
              const fallbackResult = await callOpenAI(
                fallbackModel, systemPrompt || "", prompt,
                config.parseJson, config.timeoutMs * 1.5, config.maxTokens
              );
              if (typeof fallbackResult === "object" && fallbackResult.content) {
                const fallbackScored = scoreConfidence(
                  fallbackResult.content, fallbackResult.model,
                  fallbackResult.latencyMs, fallbackResult.tokensIn + fallbackResult.tokensOut
                );
                if (shouldAcceptResponse(fallbackScored.confidence, 0.6)) {
                  return fallbackResult;
                }
              }
              return result;
            }
          }
        }

        return result;
      } finally {
        clearTimeout(timeout);
      }
    },
    // Fallback when circuit is open
    async () => {
      if (config.provider === "ollama") {
        return { content: "I'm having trouble processing that right now. Can you try again?", model: "fallback", tokensIn: 0, tokensOut: 0, latencyMs: 0 };
      }
      if (config.model !== "gpt-4o-mini") {
        logger.warn({ task }, "Circuit open — falling back to GPT-4o mini");
        return callOpenAI("gpt-4o-mini", systemPrompt || "", prompt, config.parseJson, config.timeoutMs * 2, config.maxTokens);
      }
      return { content: "I'm having trouble processing that right now. Can you try again?", model: "fallback", tokensIn: 0, tokensOut: 0, latencyMs: 0 };
    }
  );
}
