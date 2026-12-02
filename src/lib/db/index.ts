// DB factory. Production uses Supabase; tests/local dev can use the in-memory
// implementation via MUSEMESH_DB=memory.

import { getServiceClient, isSupabaseConfigured } from "../supabase/admin";
import { getMemoryDB, MemoryDB } from "./memory";
import { SupabaseDB } from "./supabase";
import { MuseMeshDB } from "./types";

let cached: MuseMeshDB | null = null;
let warned = false;

export function getDB(): MuseMeshDB {
  if (cached) return cached;

  if (process.env.MUSEMESH_DB === "memory") {
    cached = getMemoryDB();
    return cached;
  }

  if (isSupabaseConfigured()) {
    cached = new SupabaseDB(getServiceClient());
    return cached;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "MuseMesh is not configured: set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY (or MUSEMESH_DB=memory for local testing only).",
    );
  }

  if (!warned) {
    warned = true;
    console.warn(
      "[musemesh] Supabase env vars not set — using in-memory storage (local dev only).",
    );
  }
  cached = getMemoryDB();
  return cached;
}

/** Test helper: reset the cached singleton. */
export function resetDBForTests(db: MuseMeshDB | null): void {
  cached = db;
}

export { MemoryDB, getMemoryDB };
export * from "./types";

/**
 * Seed the in-memory DB with one master and one specialist (no API keys).
 * Mirrors supabase/seed.sql. Safe to call repeatedly.
 */
export async function seedMemoryDB(db: MemoryDB): Promise<void> {
  const agents = await db.listAgents();
  if (agents.length > 0) return;
  await db.createAgent({
    name: "Master Muse",
    role: "master",
    specialty: "Coordinator — delegates work to specialist Muses.",
    plan_note: "",
  });
  await db.createAgent({
    name: "Video Muse",
    role: "specialist",
    specialty: "Video generation and editing.",
    plan_note: "",
  });
}
let seedPromise: Promise<void> | null = null;

/** Ensure the in-memory store has its seed agents (no-op for Supabase). */
export function ensureSeed(): Promise<void> {
  const db = getDB();
  if (db instanceof MemoryDB) {
    seedPromise ??= seedMemoryDB(db);
    return seedPromise;
  }
  return Promise.resolve();
}
