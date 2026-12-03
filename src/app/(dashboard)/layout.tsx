import { requireAdmin } from "@/lib/auth/session";
import { ensureSeed } from "@/lib/db";
import { AutoRefresh } from "@/components/auto-refresh";
import { MobileNav, MobileTabBar, Sidebar } from "@/components/nav";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdmin();
  await ensureSeed();

  return (
    <div className="relative z-[1] flex min-h-screen">
      <Sidebar email={session.email} />
      <div className="app-content flex min-w-0 flex-col">
        <MobileNav email={session.email} />
        <header className="desktop-topbar">
          <AutoRefresh />
          <span className="text-[11px] text-zinc-500">{session.email}</span>
        </header>
        <main className="main-content flex-1">{children}</main>
      </div>
      <MobileTabBar />
    </div>
  );
}
