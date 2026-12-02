import { requireAdmin } from "@/lib/auth/session";
import { ensureSeed } from "@/lib/db";
import { AutoRefresh } from "@/components/auto-refresh";
import { MobileNav, Sidebar } from "@/components/nav";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdmin();
  await ensureSeed();

  return (
    <div className="flex min-h-screen bg-zinc-950 text-zinc-200">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileNav email={session.email} />
        <header className="hidden h-14 items-center justify-between border-b border-zinc-800 px-6 md:flex">
          <AutoRefresh />
          <span className="text-xs text-zinc-500">{session.email}</span>
        </header>
        <main className="min-w-0 flex-1 px-4 py-5 md:px-6 md:py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
