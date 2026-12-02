// Agent API key generation and hashing.
// Keys are shown to the admin exactly once at creation; only SHA-256 hashes
// are persisted. Format: mm_live_<43 chars base64url>.

import { createHash, randomBytes, timingSafeEqual } from "crypto";

const KEY_NAMESPACE = "mm_live_";

export function generateApiKey(): string {
  return `${KEY_NAMESPACE}${randomBytes(32).toString("base64url")}`;
}

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function keyDisplayPrefix(key: string): string {
  // Enough to identify a key in the dashboard without revealing it.
  return `${key.slice(0, 12)}…`;
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

export function looksLikeApiKey(value: string): boolean {
  return value.startsWith(KEY_NAMESPACE) && value.length > KEY_NAMESPACE.length + 20;
}