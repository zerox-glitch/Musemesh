// Single-admin dashboard session.
//
// Production: Supabase Auth (email + password). Public signups must be
// disabled in the Supabase project; only the admin user can sign in.
//
// Local dev without Supabase: a signed httpOnly cookie using
// MUSEMESH_ADMIN_PASSWORD (default "musemesh-dev"). This path is only used
// when Supabase Auth is not configured.

import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  createSupabaseServerClient,
  isSupabaseAuthConfigured,
} from "../supabase/server";

export const DEV_SESSION_COOKIE = "musemesh_admin";

export interface AdminSession {
  email: string;
  mode: "supabase" | "dev";
}

function devSecret(): string {
  return (
    process.env.MUSEMESH_SESSION_SECRET ??
    process.env.MUSEMESH_ADMIN_PASSWORD ??
    "musemesh-dev-secret"
  );
}

export function devAdminEmail(): string {
  return process.env.MUSEMESH_ADMIN_EMAIL ?? "admin@musemesh.local";
}

function devAdminPassword(): string {
  return process.env.MUSEMESH_ADMIN_PASSWORD ?? "musemesh-dev";
}

function sign(email: string): string {
  return createHmac("sha256", devSecret()).update(email).digest("base64url");
}

export function createDevToken(email: string): string {
  const payload = Buffer.from(email).toString("base64url");
  return `${payload}.${sign(email)}`;
}

export function verifyDevToken(token: string | undefined): string | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  let email: string;
  try {
    email = Buffer.from(payload, "base64url").toString("utf8");
  } catch {
    return null;
  }
  const expected = sign(email);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return email;
}

export function verifyDevCredentials(email: string, password: string): boolean {
  const expectedEmail = devAdminEmail().toLowerCase();
  const expectedPassword = devAdminPassword();
  const emailOk =
    email.trim().toLowerCase() === expectedEmail;
  const a = Buffer.from(password);
  const b = Buffer.from(expectedPassword);
  const passwordOk = a.length === b.length && timingSafeEqual(a, b);
  return emailOk && passwordOk;
}

export async function getAdminSession(): Promise<AdminSession | null> {
  if (isSupabaseAuthConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user?.email) return null;
      const allowed = process.env.MUSEMESH_ADMIN_EMAIL?.trim().toLowerCase();
      if (allowed && data.user.email.toLowerCase() !== allowed) return null;
      return { email: data.user.email, mode: "supabase" };
    } catch {
      return null;
    }
  }

  if (!isDevAuthMode()) return null;

  const store = await cookies();
  const email = verifyDevToken(store.get(DEV_SESSION_COOKIE)?.value);
  return email ? { email, mode: "dev" } : null;
}

export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) redirect("/login");
  return session;
}

export async function setDevSessionCookie(email: string): Promise<void> {
  const store = await cookies();
  store.set(DEV_SESSION_COOKIE, createDevToken(email), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearDevSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(DEV_SESSION_COOKIE);
}

export function isDevAuthMode(): boolean {
  if (isSupabaseAuthConfigured()) return false;
  // Never expose the default dev password on a production deployment.
  return (
    process.env.MUSEMESH_DB === "memory" ||
    process.env.NODE_ENV !== "production"
  );
}
