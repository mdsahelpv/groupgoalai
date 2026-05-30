import { prisma } from "../config/database";
import { logger } from "../utils/logger";

interface VectorRecord {
  id: string;
  values: number[];
  metadata?: Record<string, any>;
}

interface QueryResult {
  id: string;
  score: number;
  metadata?: Record<string, any>;
}

export async function upsertVectors(vectors: VectorRecord[], namespace = "default"): Promise<void> {
  const tableName = `vector_store_${namespace.replace(/[^a-zA-Z0-9_]/g, "_")}`;
  try {
    await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "${tableName}" (id UUID PRIMARY KEY, embedding vector(1536), metadata JSONB DEFAULT '{}', created_at TIMESTAMPTZ DEFAULT NOW())`);
    for (const v of vectors) {
      await prisma.$executeRawUnsafe(
        `INSERT INTO "${tableName}" (id, embedding, metadata) VALUES ($1, $2::vector, $3::jsonb) ON CONFLICT (id) DO UPDATE SET embedding = $2::vector, metadata = $3::jsonb`,
        v.id, `[${v.values.join(",")}]`, JSON.stringify(v.metadata || {})
      );
    }
  } catch (err: any) {
    logger.error({ err: err.message, namespace }, "Vector store upsert failed");
  }
}

export async function queryVectors(vector: number[], topK = 5, namespace = "default"): Promise<QueryResult[]> {
  const tableName = `vector_store_${namespace.replace(/[^a-zA-Z0-9_]/g, "_")}`;
  try {
    const rows = await prisma.$queryRawUnsafe<Array<{ id: string; metadata: any; distance: number }>>(
      `SELECT id, metadata, embedding <-> $1::vector AS distance FROM "${tableName}" ORDER BY distance LIMIT $2`,
      `[${vector.join(",")}]`, topK
    );
    return rows.map((r) => ({ id: r.id, score: 1 - r.distance, metadata: r.metadata }));
  } catch {
    return [];
  }
}

export async function deleteVectors(ids: string[], namespace = "default"): Promise<void> {
  const tableName = `vector_store_${namespace.replace(/[^a-zA-Z0-9_]/g, "_")}`;
  try {
    const placeholders = ids.map((_, i) => `$${i + 1}`).join(",");
    await prisma.$executeRawUnsafe(`DELETE FROM "${tableName}" WHERE id IN (${placeholders})`, ...ids);
  } catch {
  }
}
