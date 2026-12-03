import { redirect } from "next/navigation";
import { getAdminSession, isDevAuthMode } from "@/lib/auth/session";
import { isSupabaseAuthConfigured } from "@/lib/supabase/server";
import { LogoMark } from "@/components/icons";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getAdminSession();
  if (session) redirect("/");

  return (
    <main className="login-shell">
      <div className="w-full max-w-[410px]">
        <div className="glass login-card">
          <div className="login-brand">
            <span className="brand-mark">
              <LogoMark />
            </span>
            <span className="brand-name">MuseMesh</span>
            <span className="brand-subtitle">Mission Control</span>
          </div>
          <p className="login-copy">
            Private mission control for your agent constellation. Admin sign-in
            only.
          </p>
          <LoginForm />
        </div>

        {!isSupabaseAuthConfigured() && !isDevAuthMode() ? (
          <p className="mt-4 rounded-2xl border border-rose-300/20 bg-rose-300/[0.06] px-4 py-3 text-center text-xs leading-5 text-rose-200">
            Server not configured. Set the Supabase environment variables in
            Vercel and redeploy.
          </p>
        ) : null}
        {isDevAuthMode() ? (
          <p className="mt-4 rounded-2xl border border-amber-200/15 bg-amber-200/[0.05] px-4 py-3 text-center text-xs leading-5 text-amber-100/80">
            Local dev mode · admin@musemesh.local / musemesh-dev
          </p>
        ) : null}
      </div>
    </main>
  );
}
