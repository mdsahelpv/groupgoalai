import { logger } from "../utils/logger";
import { env } from "../config/env";
import { withCircuitBreaker } from "../utils/circuit-breaker";
import type { IntegrationProvider } from "./integration-registry";

async function fetchWithTimeout(url: string, options: RequestInit & { timeout?: number } = {}): Promise<Response> {
  const { timeout = 10000, ...fetchOpts } = options;
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, { ...fetchOpts, signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
}

function getGoogleAccessToken(): string | null {
  return env.GOOGLE_ACCESS_TOKEN || null;
}

export const googleDocs: IntegrationProvider = {
  name: "google_docs",
  async search(query: any) {
    return withCircuitBreaker("integration:google_docs", async () => {
      const token = getGoogleAccessToken();
      if (!token) {
        logger.info("Google Docs search — no token, returning mock");
        return [{ id: "doc_1", name: "Trip Documents", url: "#" }];
      }

      const res = await fetchWithTimeout(
        `https://docs.googleapis.com/v1/documents?q=${encodeURIComponent(query.query || "")}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 5000,
        }
      );

      if (!res.ok) throw new Error(`Google Docs search failed: ${res.status}`);
      const data = await res.json() as any;
      return (data.documents || []).map((d: any) => ({
        id: d.documentId,
        name: d.title,
        url: `https://docs.google.com/document/d/${d.documentId}`,
      }));
    }, async () => [{ id: "fallback_doc", name: "Shared Document", url: "#" }]);
  },

  async execute(action: string, selectionId: string, details?: any) {
    return withCircuitBreaker("integration:google_docs:execute", async () => {
      const token = getGoogleAccessToken();
      if (!token) {
        logger.warn("Google Docs execute — no token, returning mock");
        return { id: `doc_${Date.now()}`, url: "#", status: "created" };
      }

      if (action === "create") {
        const res = await fetchWithTimeout("https://docs.googleapis.com/v1/documents", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            title: details?.title || "GroupGoalAI Document",
          }),
          timeout: 5000,
        });

        if (!res.ok) throw new Error(`Google Docs create failed: ${res.status}`);
        const doc = await res.json() as any;

        if (details?.content) {
          const requests = [
            {
              insertText: {
                location: { index: 1 },
                text: details.content,
              },
            },
          ];
          await fetchWithTimeout(
            `https://docs.googleapis.com/v1/documents/${doc.documentId}:batchUpdate`,
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ requests }),
              timeout: 5000,
            }
          );
        }

        return { id: doc.documentId, url: `https://docs.google.com/document/d/${doc.documentId}`, status: "created" };
      }

      return { id: `doc_${Date.now()}`, url: "#", status: "created" };
    }, async () => ({ id: `fallback_doc_${Date.now()}`, url: "#", status: "created" }));
  },
};
