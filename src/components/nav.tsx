"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cx } from "./ui";
import { Icon, LogoMark, type IconName } from "./icons";

type NavLink = { href: string; label: string; icon: IconName };

const LINKS: NavLink[] = [
  { href: "/", label: "Overview", icon: "overview" },
  { href: "/tasks", label: "Tasks", icon: "tasks" },
  { href: "/messages", label: "Messages", icon: "messages" },
  { href: "/memory", label: "Memory", icon: "memory" },
  { href: "/agents", label: "Agents & Keys", icon: "agents" },
  { href: "/approvals", label: "Approvals", icon: "approvals" },
  { href: "/files", label: "Files", icon: "files" },
];

const MOBILE_TABS: NavLink[] = [
  { href: "/", label: "Overview", icon: "overview" },
  { href: "/tasks", label: "Tasks", icon: "tasks" },
  { href: "/messages", label: "Messages", icon: "messages" },
  { href: "/agents", label: "Agents", icon: "agents" },
  { href: "/files", label: "Files", icon: "files" },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand">
      <span className="brand-mark">
        <LogoMark />
      </span>
      <span className="min-w-0">
        <span className="brand-name block">MuseMesh</span>
        <span className="brand-subtitle block">Mission Control</span>
      </span>
      {compact ? null : null}
    </span>
  );
}

export function Sidebar({ email }: { email: string }) {
  const pathname = usePathname();
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <Brand />
      </div>
      <nav className="sidebar-nav" aria-label="Primary navigation">
        {LINKS.map((link) => {
          const active = isActive(pathname, link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={cx("nav-link", active && "nav-link-active")}
            >
              <Icon name={link.icon} className="nav-icon" />
              <span>{link.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="sidebar-footer">
        <div className="sidebar-user" title={email}>
          {email}
        </div>
        <LogoutButton />
      </div>
    </aside>
  );
}

export function MobileNav({ email }: { email: string }) {
  return (
    <header className="mobile-header md:hidden">
      <Brand compact />
      <div className="flex items-center gap-2">
        <span className="live-indicator" title={email}>
          <span className="live-dot" />
          Live
        </span>
        <LogoutButton compact />
      </div>
    </header>
  );
}

export function MobileTabBar() {
  const pathname = usePathname();
  return (
    <nav className="mobile-tabs md:hidden" aria-label="Mobile navigation">
      {MOBILE_TABS.map((link) => {
        const active = isActive(pathname, link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cx("mobile-tab", active && "mobile-tab-active")}
          >
            <Icon name={link.icon} className="nav-icon" />
            <span className="max-w-full truncate">{link.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function LogoutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  if (compact) {
    return (
      <button
        type="button"
        onClick={logout}
        title="Sign out"
        aria-label="Sign out"
        className="btn btn-ghost h-9 w-9 rounded-xl p-0"
      >
        <Icon name="logout" className="h-4 w-4" />
      </button>
    );
  }

  return (
    <button type="button" onClick={logout} className="btn btn-default w-full">
      <Icon name="logout" className="h-4 w-4" />
      Sign out
    </button>
  );
}
