"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cx } from "./ui";

const LINKS = [
  { href: "/", label: "Overview" },
  { href: "/tasks", label: "Tasks" },
  { href: "/messages", label: "Messages" },
  { href: "/memory", label: "Memory" },
  { href: "/agents", label: "Agents & Keys" },
  { href: "/approvals", label: "Approvals" },
  { href: "/files", label: "Files" },
];

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="relative z-10 hidden w-56 shrink-0 flex-col border-r border-zinc-800 bg-zinc-950/90 backdrop-blur md:flex">
      <div className="flex h-14 items-center gap-2 border-b border-zinc-800 px-4">
        <span className="flex h-6 w-6 items-center justify-center rounded border border-zinc-700 bg-zinc-900 font-mono text-xs text-emerald-400">
          M
        </span>
        <span className="leading-tight">
          <span className="block text-sm font-semibold tracking-tight text-zinc-100">
            MuseMesh
          </span>
          <span className="block font-mono text-[8px] tracking-[0.3em] text-emerald-500">
            HEADQUARTERS
          </span>
        </span>
      </div>
      <nav className="flex-1 space-y-0.5 p-2">
        {LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={cx(
              "block rounded-md px-3 py-2 text-sm transition-colors",
              pathname === link.href
                ? "bg-zinc-800 text-zinc-100"
                : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200",
            )}
          >
            {link.label}
          </Link>
        ))}
      </nav>
      <div className="border-t border-zinc-800 p-3">
        <LogoutButton />
      </div>
    </aside>
  );
}

export function MobileNav({ email }: { email: string }) {
  const pathname = usePathname();
  return (
    <div className="sticky top-0 z-20 border-b border-zinc-800 bg-zinc-950/95 backdrop-blur md:hidden">
      <div className="flex h-12 items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded border border-zinc-700 bg-zinc-900 font-mono text-xs text-emerald-400">
            M
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-semibold text-zinc-100">
              MuseMesh
            </span>
            <span className="block font-mono text-[8px] tracking-[0.3em] text-emerald-500">
              HEADQUARTERS
            </span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="max-w-[120px] truncate text-[11px] text-zinc-500">
            {email}
          </span>
          <LogoutButton compact />
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto px-3 pb-2">
        {LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={cx(
              "whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs",
              pathname === link.href
                ? "bg-zinc-800 text-zinc-100"
                : "text-zinc-400",
            )}
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

export function LogoutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }
  return (
    <button
      onClick={logout}
      className={cx(
        "rounded-md border border-zinc-800 text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-100",
        compact ? "px-2 py-1 text-[11px]" : "w-full px-3 py-2 text-sm",
      )}
    >
      Sign out
    </button>
  );
}
