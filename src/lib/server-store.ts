import { promises as fs } from "node:fs";
import path from "node:path";
import { get, put } from "@vercel/blob";
import { GRAPH_SCHEMA_VERSION, SEED_FAMILY_GRAPH } from "./seed-data";
import type { FamilyGraphState } from "./types";

const BLOB_PATH = "kinatlas/family-tree-v2.json";
const LOCAL_FALLBACK_FILE = path.join(
  process.cwd(),
  ".kinatlas-local-store.json"
);

export interface SharedFamilyRecord {
  revision: number;
  updatedAt: string;
  graph: FamilyGraphState;
}

function hasBlobCredentials(): boolean {
  if (process.env.KINATLAS_USE_LOCAL_STORE === "1") return false;
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function sanitizeGraphForSharedStorage(
  graph: FamilyGraphState
): FamilyGraphState {
  // Strip per-device `isSelf` flag so every relative keeps their own "Me" locally
  return {
    version: GRAPH_SCHEMA_VERSION,
    activeDimensionId:
      graph.activeDimensionId || graph.dimensions[0]?.id || "dim-family",
    dimensions: graph.dimensions,
    edges: graph.edges,
    members: graph.members.map((m) => {
      const { isSelf: _ignored, ...rest } = m;
      return rest;
    }),
  };
}

function isValidRecord(data: unknown): data is SharedFamilyRecord {
  if (!data || typeof data !== "object") return false;
  const rec = data as Partial<SharedFamilyRecord>;
  return (
    typeof rec.revision === "number" &&
    typeof rec.updatedAt === "string" &&
    Boolean(rec.graph) &&
    Array.isArray(rec.graph?.members) &&
    Array.isArray(rec.graph?.edges) &&
    Array.isArray(rec.graph?.dimensions) &&
    rec.graph!.dimensions.length > 0
  );
}

async function readStreamToText(
  stream: ReadableStream<Uint8Array>
): Promise<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let result = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) result += decoder.decode(value, { stream: true });
  }
  result += decoder.decode();
  return result;
}

async function createSeedRecord(): Promise<SharedFamilyRecord> {
  const seeded: SharedFamilyRecord = {
    revision: 1,
    updatedAt: new Date().toISOString(),
    graph: sanitizeGraphForSharedStorage(SEED_FAMILY_GRAPH),
  };
  await writeSharedFamilyRecord(seeded);
  return seeded;
}

export async function readSharedFamilyRecord(): Promise<{
  record: SharedFamilyRecord;
  seeded: boolean;
  storage: "vercel-blob" | "local-file";
}> {
  if (hasBlobCredentials()) {
    try {
      const res = await get(BLOB_PATH, {
        access: "private",
        useCache: false,
      });
      if (res && res.statusCode === 200 && res.stream) {
        const text = await readStreamToText(res.stream);
        const parsed = JSON.parse(text) as unknown;
        if (isValidRecord(parsed)) {
          return { record: parsed, seeded: false, storage: "vercel-blob" };
        }
      }
    } catch {
      // Blob may not exist yet on first run; fall through to seed
    }
    const seeded = await createSeedRecord();
    return { record: seeded, seeded: true, storage: "vercel-blob" };
  }

  // Local file fallback when running offline without BLOB_READ_WRITE_TOKEN
  try {
    const text = await fs.readFile(LOCAL_FALLBACK_FILE, "utf8");
    const parsed = JSON.parse(text) as unknown;
    if (isValidRecord(parsed)) {
      return { record: parsed, seeded: false, storage: "local-file" };
    }
  } catch {
    // Not initialized yet
  }
  const seeded = await createSeedRecord();
  return { record: seeded, seeded: true, storage: "local-file" };
}

export async function writeSharedFamilyRecord(
  record: SharedFamilyRecord
): Promise<SharedFamilyRecord> {
  const normalized: SharedFamilyRecord = {
    revision: record.revision,
    updatedAt: record.updatedAt,
    graph: sanitizeGraphForSharedStorage(record.graph),
  };

  if (hasBlobCredentials()) {
    await put(BLOB_PATH, JSON.stringify(normalized), {
      access: "private",
      allowOverwrite: true,
      addRandomSuffix: false,
      contentType: "application/json",
    });
    return normalized;
  }

  await fs.writeFile(
    LOCAL_FALLBACK_FILE,
    JSON.stringify(normalized, null, 2),
    "utf8"
  );
  return normalized;
}
