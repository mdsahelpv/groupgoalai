import { env } from "../config/env";
import { logger } from "../utils/logger";

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const PHONE_RE = /\b\+?\d{1,3}[-.\s]?\(?\d{1,4}\)?[-.\s]?\d{1,4}[-.\s]?\d{1,9}\b/g;
const SSN_RE = /\b\d{3}-\d{2}-\d{4}\b/g;
const CARD_RE = /\b(?:\d{4}[-\s]?){3}\d{4}\b/g;
const ZIP_RE = /\b\d{5}(?:-\d{4})?\b/g;
const IP_RE = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
const KEY_RE = /\b(sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{36,}|AKIA[0-9A-Z]{16}|sha256[-_][A-Fa-f0-9]{64})\b/g;
const URL_WITH_CREDS_RE = /https?:\/\/[^:]+:[^@]+@/g;

interface RedactionResult {
  redacted: string;
  stats: { emails: number; phones: number; ssns: number; cards: number; keys: number; ips: number; };
  original: string;
}

export function redactPII(text: string): RedactionResult {
  const stats = { emails: 0, phones: 0, ssns: 0, cards: 0, keys: 0, ips: 0 };
  let redacted = text;

  redacted = redacted.replace(URL_WITH_CREDS_RE, (m) => {
    const [proto] = m.split("://");
    return `${proto}://***:***@`;
  });
  redacted = redacted.replace(EMAIL_RE, () => { stats.emails++; return "[EMAIL]"; });
  redacted = redacted.replace(SSN_RE, () => { stats.ssns++; return "[SSN]"; });
  redacted = redacted.replace(CARD_RE, () => { stats.cards++; return "[CARD]"; });
  redacted = redacted.replace(KEY_RE, () => { stats.keys++; return "[KEY]"; });
  redacted = redacted.replace(IP_RE, () => { stats.ips++; return "[IP]"; });
  redacted = redacted.replace(PHONE_RE, () => { stats.phones++; return "[PHONE]"; });
  redacted = redacted.replace(ZIP_RE, () => { return "[ZIP]"; });

  if (stats.emails + stats.phones + stats.ssns + stats.cards + stats.keys + stats.ips > 0) {
    logger.info({ stats }, "PII redacted from text");
  }
  return { redacted, stats, original: text };
}

export function redactPromptForLLM(messages: { role: string; content: string }[]): { role: string; content: string }[] {
  return messages.map((msg) => ({
    ...msg,
    content: msg.content ? redactPII(msg.content).redacted : msg.content,
  }));
}
