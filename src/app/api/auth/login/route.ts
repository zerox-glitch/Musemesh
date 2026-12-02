import { clientIp } from "@/lib/auth/agent-auth";
import { rateLimit } from "@/lib/auth/rate-limit";
import {
  isDevAuthMode,
  setDevSessionCookie,
  verifyDevCredentials,
} from "@/lib/auth/session";
import {
  createSupabaseServerClient,
  isSupabaseAuthConfigured,
} from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const limit = rateLimit(`login:${clientIp(req)}`, 10, 60_000);
  if (!limit.ok) {
    return Response.json(
      { error: { code: "rate_limited", message: "Too many attempts." } },
      { status: 429 },
    );
  }

  let body: { email?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json(
      { error: { code: "invalid_json", message: "Invalid request." } },
      { status: 400 },
    );
  }
  const email = typeof body.email === "string" ? body.email : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!isDevAuthMode() && !isSupabaseAuthConfigured()) {
    return Response.json(
      {
        error: {
          code: "not_configured",
          message:
            "MuseMesh is not configured. Set the Supabase environment variables in Vercel and redeploy.",
        },
      },
      { status: 503 },
    );
  }

  if (isDevAuthMode()) {
    if (!verifyDevCredentials(email, password)) {
      return Response.json(
        {
          error: {
            code: "invalid_credentials",
            message: "Invalid email or password.",
          },
        },
        { status: 401 },
      );
    }
    await setDevSessionCookie(email.trim().toLowerCase());
    return Response.json({ ok: true });
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return Response.json(
      {
        error: {
          code: "invalid_credentials",
          message: "Invalid email or password.",
        },
      },
      { status: 401 },
    );
  }
  return Response.json({ ok: true });
}
