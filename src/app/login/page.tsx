import { redirect } from "next/navigation";
import { getAdminSession, isDevAuthMode } from "@/lib/auth/session";
import { isSupabaseAuthConfigured } from "@/lib/supabase/server";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getAdminSession();
  if (session) redirect("/");

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-md border border-zinc-800 bg-zinc-900 font-mono text-sm text-emerald-400">
            M
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
            MuseMesh
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Private control room. Admin sign-in only.
          </p>
        </div>
        <LoginForm />
        {!isSupabaseAuthConfigured() && !isDevAuthMode() ? (
          <p className="mt-4 rounded-md border border-red-900/50 bg-red-950/30 px-3 py-2 text-center text-xs text-red-300">
            Server not configured. Set the Supabase environment variables in
            Vercel and redeploy.
          </p>
        ) : null}
        {isDevAuthMode() ? (
          <p className="mt-4 rounded-md border border-amber-900/50 bg-amber-950/30 px-3 py-2 text-center text-xs text-amber-300">
            Local dev mode (no Supabase configured). Default:
            admin@musemesh.local / musemesh-dev
          </p>
        ) : null}
      </div>
    </main>
  );
}
