import { logger } from "./logger";

type CircuitState = "closed" | "open" | "half-open";

interface CircuitOptions {
  failureThreshold: number;
  successThreshold: number;
  timeoutMs: number;
  name: string;
}

interface CircuitStats {
  state: CircuitState;
  failures: number;
  successes: number;
  lastFailure: Date | null;
  openedAt: Date | null;
}

const circuits = new Map<string, CircuitStats>();

export function getCircuitStatus(name: string): CircuitStats {
  if (!circuits.has(name)) {
    circuits.set(name, {
      state: "closed",
      failures: 0,
      successes: 0,
      lastFailure: null,
      openedAt: null,
    });
  }
  return circuits.get(name)!;
}

export function isCircuitOpen(name: string): boolean {
  const stats = getCircuitStatus(name);

  if (stats.state === "open") {
    const elapsed = Date.now() - (stats.openedAt?.getTime() || 0);
    if (elapsed >= 30000) {
      stats.state = "half-open";
      logger.info({ circuit: name }, "Circuit half-open — allowing test request");
      return false;
    }
    return true;
  }

  return false;
}

export function recordSuccess(name: string) {
  const stats = getCircuitStatus(name);
  stats.successes++;
  stats.failures = 0;

  if (stats.state === "half-open" && stats.successes >= 2) {
    stats.state = "closed";
    stats.successes = 0;
    logger.info({ circuit: name }, "Circuit closed — service recovered");
  }
}

export function recordFailure(name: string) {
  const stats = getCircuitStatus(name);
  stats.failures++;
  stats.lastFailure = new Date();

  if (stats.failures >= 5) {
    stats.state = "open";
    stats.openedAt = new Date();
    logger.warn({ circuit: name, failures: stats.failures }, "Circuit opened — service unavailable");
  }
}

export function withCircuitBreaker<T>(
  name: string,
  fn: () => Promise<T>,
  fallback: () => Promise<T>
): Promise<T> {
  if (isCircuitOpen(name)) {
    logger.warn({ circuit: name }, "Circuit open — using fallback");
    return fallback();
  }

  return fn().then((result) => {
    recordSuccess(name);
    return result;
  }).catch((err) => {
    recordFailure(name);
    return fallback();
  });
}
