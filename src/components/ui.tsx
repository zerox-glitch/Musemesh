import React from "react";
import { Icon, type IconName } from "./icons";

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function formatTs(ts: string | null | undefined): string {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.toISOString().replace("T", " ").slice(0, 16)} UTC`;
}

export function relativeTs(ts: string | null | undefined): string {
  if (!ts) return "never";
  const diff = Date.now() - new Date(ts).getTime();
  if (diff < 0) return "just now";
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

const TONES: Record<string, string> = {
  zinc: "badge-zinc",
  green: "badge-green",
  amber: "badge-amber",
  red: "badge-red",
  blue: "badge-blue",
  violet: "badge-violet",
  gold: "badge-gold",
  teal: "badge-teal",
};

export function Badge({
  children,
  tone = "zinc",
  dot = false,
}: {
  children: React.ReactNode;
  tone?: keyof typeof TONES;
  dot?: boolean;
}) {
  return (
    <span className={cx("badge", TONES[tone] ?? TONES.zinc)}>
      {dot ? <span className="badge-dot" /> : null}
      {children}
    </span>
  );
}

export const STATUS_COLORS: Record<string, string> = {
  online: "bg-emerald-300",
  idle: "bg-violet-300",
  busy: "bg-amber-300",
  blocked: "bg-rose-300",
  offline: "bg-slate-500",
};

export function StatusDot({ status }: { status: string }) {
  return (
    <span
      className={cx("status-dot", `status-dot-${status}`)}
      title={status}
    />
  );
}

export function taskTone(status: string): keyof typeof TONES {
  switch (status) {
    case "done":
      return "green";
    case "failed":
    case "cancelled":
      return "red";
    case "blocked":
    case "needs_approval":
      return "amber";
    case "in_progress":
    case "claimed":
      return "blue";
    default:
      return "zinc";
  }
}

export function Card({
  title,
  action,
  children,
  className,
  style,
  kicker,
}: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  kicker?: React.ReactNode;
}) {
  return (
    <section className={cx("glass card-enter", className)} style={style}>
      {title ? (
        <header className="card-header">
          <div>
            {kicker ? <div className="card-kicker">{kicker}</div> : null}
            <h2 className="card-title">{title}</h2>
          </div>
          {action}
        </header>
      ) : null}
      <div className="card-body">{children}</div>
    </section>
  );
}

const PAGE_ICONS: Record<string, IconName> = {
  Overview: "overview",
  Tasks: "tasks",
  Messages: "messages",
  "Agents & Keys": "agents",
  Files: "files",
  "Shared Memory": "memory",
  Approvals: "approvals",
};

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  const icon = PAGE_ICONS[title];
  return (
    <div className="page-header">
      <div className="flex min-w-0 items-center gap-3">
        {icon ? (
          <span className="page-icon">
            <Icon name={icon} className="h-5 w-5" />
          </span>
        ) : null}
        <div className="min-w-0">
          <div className="page-kicker">MuseMesh / Mission Control</div>
          <h1 className="page-title">{title}</h1>
          {subtitle ? <p className="page-subtitle">{subtitle}</p> : null}
        </div>
      </div>
      {action}
    </div>
  );
}

export function StatCard({
  label,
  value,
  tone = "zinc",
  icon,
  hint,
}: {
  label: string;
  value: number | string;
  tone?: keyof typeof TONES;
  icon?: IconName;
  hint?: string;
}) {
  return (
    <div className={cx("glass stat-card", `stat-${tone}`)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="stat-label">{label}</div>
          <div className="stat-value">{value}</div>
          {hint ? <div className="stat-hint">{hint}</div> : null}
        </div>
        {icon ? (
          <span className="stat-icon">
            <Icon name={icon} className="h-5 w-5" />
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  hint,
  icon = "activity",
}: {
  title: string;
  hint?: string;
  icon?: IconName;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <p className="empty-title">{title}</p>
      {hint ? <p className="empty-hint">{hint}</p> : null}
    </div>
  );
}

export function Button({
  children,
  variant = "default",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "primary" | "danger" | "ghost";
}) {
  const variants = {
    default: "btn-default",
    primary: "btn-primary",
    danger: "btn-danger",
    ghost: "btn-ghost",
  };
  return (
    <button
      className={cx("btn", variants[variant], className)}
      {...props}
    >
      {children}
    </button>
  );
}

export const inputClass = "input";

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={inputClass} {...props} />;
}

export function Textarea(
  props: React.TextareaHTMLAttributes<HTMLTextAreaElement>,
) {
  return <textarea className={cx(inputClass, "font-mono text-xs")} {...props} />;
}

export function Select(
  props: React.SelectHTMLAttributes<HTMLSelectElement>,
) {
  return <select className={inputClass} {...props} />;
}

export function Label({ children }: { children: React.ReactNode }) {
  return <label className="field-label">{children}</label>;
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Label>{label}</Label>
      {children}
    </div>
  );
}

/** Current epoch ms. Isolated so server components stay render-pure. */
export function nowMs(): number {
  return Date.now();
}
