import { requireAdmin } from "@/lib/auth/session";
import { ensureSeed } from "@/lib/db";
import { AutoRefresh } from "@/components/auto-refresh";
import { MobileNav, Sidebar } from "@/components/nav";
import { BootSequence } from "@/components/hq/boot-sequence";
import { HqAmbience } from "@/components/hq/ambience";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdmin();
  await ensureSeed();

  return (
    <div className="relative isolate flex min-h-screen bg-zinc-950 text-zinc-200">
      <HqAmbience />
      <script
        dangerouslySetInnerHTML={{
          __html:
            "try{if(sessionStorage.getItem('hq-booted')==='1'||matchMedia('(prefers-reduced-motion: reduce)').matches){document.documentElement.classList.add('hq-boot-seen')}}catch(e){}",
        }}
      />
      <BootSequence />
      <Sidebar />
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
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
