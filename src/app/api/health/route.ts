// Public deployment health check. Reports configuration PRESENCE only —
// never secret values. Use this to verify a Vercel deployment is live and
// whether Supabase env vars are wired.

export const dynamic = "force-dynamic";

export async function GET() {
  const has = (name: string) => Boolean(process.env[name]);
  const supabaseConfigured =
    has("NEXT_PUBLIC_SUPABASE_URL") &&
    has("NEXT_PUBLIC_SUPABASE_ANON_KEY") &&
    has("SUPABASE_SERVICE_ROLE_KEY");

  return Response.json(
    {
      ok: true,
      app: "musemesh",
      time: new Date().toISOString(),
      config: {
        db_mode:
          process.env.MUSEMESH_DB === "memory"
            ? "memory"
            : supabaseConfigured
              ? "supabase"
              : "unconfigured",
        supabase_url: has("NEXT_PUBLIC_SUPABASE_URL"),
        supabase_anon_key: has("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
        supabase_service_role_key: has("SUPABASE_SERVICE_ROLE_KEY"),
        admin_email_set: has("MUSEMESH_ADMIN_EMAIL"),
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
