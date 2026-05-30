// STT via OpenAI Whisper, TTS via OpenAI TTS
// Falls back gracefully when API key is missing

import { env } from "../config/env";
import { logger } from "../utils/logger";

export async function transcribeAudio(audioBuffer: Buffer, mimeType: string): Promise<{ text: string; durationSec: number }> {
  if (!env.OPENAI_API_KEY) {
    logger.warn("OpenAI API key not configured — returning mock transcription");
    return { text: "(Voice transcription unavailable — OpenAI not configured)", durationSec: 0 };
  }

  const formData = new FormData();
  const blob = new Blob([audioBuffer], { type: mimeType });
  formData.append("file", blob, `audio.${mimeType.split("/")[1] || "ogg"}`);
  formData.append("model", "whisper-1");
  formData.append("response_format", "verbose_json");

  const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}` },
    body: formData,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Whisper transcription failed: ${res.status} — ${errText}`);
  }

  const data = await res.json() as any;
  logger.info({ duration: data.duration, model: "whisper-1" }, "Audio transcribed");

  return { text: data.text || "", durationSec: data.duration || 0 };
}

export async function generateSpeech(text: string, voice: "alloy" | "echo" | "fable" | "onyx" | "nova" | "shimmer" = "alloy"): Promise<Buffer> {
  if (!env.OPENAI_API_KEY) {
    logger.warn("OpenAI API key not configured — returning empty audio");
    return Buffer.alloc(0);
  }

  const res = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "tts-1",
      input: text,
      voice,
      response_format: "opus",
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`TTS generation failed: ${res.status} — ${errText}`);
  }

  const buffer = Buffer.from(await res.arrayBuffer());
  logger.info({ bytes: buffer.length, voice }, "Speech generated");
  return buffer;
}

export async function getAvailableVoices() {
  return [
    { id: "alloy", description: "Versatile, neutral" },
    { id: "echo", description: "Deep, resonant" },
    { id: "fable", description: "British, storytelling" },
    { id: "onyx", description: "Deep, authoritative" },
    { id: "nova", description: "Warm, female" },
    { id: "shimmer", description: "Bright, upbeat" },
  ];
}
