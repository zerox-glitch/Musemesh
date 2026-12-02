import { clearDevSessionCookie, isDevAuthMode } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST() {
  if (isDevAuthMode()) {
    await clearDevSessionCookie();
  } else {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  return Response.json({ ok: true });
}
