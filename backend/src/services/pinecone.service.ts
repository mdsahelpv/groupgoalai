import { env } from "../config/env";
import { logger } from "../utils/logger";

interface PineconeVector {
  id: string;
  values: number[];
  metadata?: Record<string, any>;
}

interface PineconeQueryResult {
  id: string;
  score: number;
  metadata?: Record<string, any>;
}

let pineconeInitialized = false;
let pineconeHost = "";

async function ensureIndex(): Promise<string> {
  if (pineconeHost) return pineconeHost;

  const apiKey = env.PINECONE_API_KEY;
  if (!apiKey) {
    logger.warn("No Pinecone API key configured — using in-memory fallback");
    return "";
  }

  const indexName = env.PINECONE_INDEX_NAME;

  try {
    const listRes = await fetch("https://api.pinecone.io/indexes", {
      headers: { "Api-Key": apiKey },
    });
    const indexes = await listRes.json() as any;
    const existing = indexes.indexes?.find((i: any) => i.name === indexName);

    if (existing) {
      pineconeHost = existing.host;
    } else {
      const createRes = await fetch("https://api.pinecone.io/indexes", {
        method: "POST",
        headers: { "Api-Key": apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          name: indexName,
          dimension: 1536,
          metric: "cosine",
          spec: { serverless: { cloud: "aws", region: "us-east-1" } },
        }),
      });
      if (!createRes.ok && createRes.status !== 409) {
        throw new Error(`Failed to create Pinecone index: ${await createRes.text()}`);
      }
      const created = await createRes.json() as any;
      pineconeHost = created.host || `${indexName}-${apiKey.substring(0, 8)}.svc.pinecone.io`;
    }

    pineconeInitialized = true;
    logger.info({ index: indexName, host: pineconeHost }, "Pinecone index ready");
    return pineconeHost;
  } catch (err: any) {
    logger.error({ err: err.message }, "Pinecone init failed — using fallback");
    return "";
  }
}

export async function upsertVectors(vectors: PineconeVector[], namespace = "default"): Promise<void> {
  const host = await ensureIndex();
  if (!host) return;

  const apiKey = env.PINECONE_API_KEY!;
  const batchSize = 100;

  for (let i = 0; i < vectors.length; i += batchSize) {
    const batch = vectors.slice(i, i + batchSize);
    const res = await fetch(`https://${host}/vectors/upsert`, {
      method: "POST",
      headers: { "Api-Key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ vectors: batch, namespace }),
    });
    if (!res.ok) {
      logger.error({ status: res.status, text: await res.text() }, "Pinecone upsert failed");
    }
  }
}

export async function queryVectors(
  vector: number[],
  topK = 5,
  namespace = "default",
  filter?: Record<string, any>
): Promise<PineconeQueryResult[]> {
  const host = await ensureIndex();
  if (!host) return [];

  const apiKey = env.PINECONE_API_KEY!;
  const res = await fetch(`https://${host}/query`, {
    method: "POST",
    headers: { "Api-Key": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      vector,
      topK,
      namespace,
      includeMetadata: true,
      filter: filter || undefined,
    }),
  });

  if (!res.ok) {
    logger.error({ status: res.status }, "Pinecone query failed");
    return [];
  }

  const data = await res.json() as any;
  return (data.matches || []).map((m: any) => ({
    id: m.id,
    score: m.score || 0,
    metadata: m.metadata,
  }));
}

export async function deleteVectors(ids: string[], namespace = "default"): Promise<void> {
  const host = await ensureIndex();
  if (!host) return;

  const apiKey = env.PINECONE_API_KEY!;
  await fetch(`https://${host}/vectors/delete`, {
    method: "POST",
    headers: { "Api-Key": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({ ids, namespace }),
  });
}

export async function describeIndexStats(): Promise<any> {
  const host = await ensureIndex();
  if (!host) return { totalVectorCount: 0 };

  const apiKey = env.PINECONE_API_KEY!;
  const res = await fetch(`https://${host}/describe_index_stats`, {
    headers: { "Api-Key": apiKey },
  });
  return res.ok ? res.json() : { totalVectorCount: 0 };
}
