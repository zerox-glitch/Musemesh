import React from "react";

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
  zinc: "border-zinc-700 bg-zinc-800/60 text-zinc-300",
  green: "border-emerald-800 bg-emerald-950/60 text-emerald-300",
  amber: "border-amber-800 bg-amber-950/60 text-amber-300",
  red: "border-red-800 bg-red-950/60 text-red-300",
  blue: "border-sky-800 bg-sky-950/60 text-sky-300",
  violet: "border-violet-800 bg-violet-950/60 text-violet-300",
};

export function Badge({
  children,
  tone = "zinc",
}: {
  children: React.ReactNode;
  tone?: keyof typeof TONES;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[11px] leading-4",
        TONES[tone],
      )}
    >
      {children}
    </span>
  );
}

export const STATUS_COLORS: Record<string, string> = {
  online: "bg-emerald-400",
  idle: "bg-sky-400",
  busy: "bg-amber-400",
  blocked: "bg-red-400",
  offline: "bg-zinc-600",
};

export function StatusDot({ status }: { status: string }) {
  return (
    <span
      className={cx(
        "inline-block h-2 w-2 shrink-0 rounded-full",
        STATUS_COLORS[status] ?? "bg-zinc-600",
      )}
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
}: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cx(
        "rounded-lg border border-zinc-800 bg-zinc-900/50",
        className,
      )}
    >
      {title ? (
        <header className="flex items-center justify-between gap-2 border-b border-zinc-800 px-4 py-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            {title}
          </h2>
          {action}
        </header>
      ) : null}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-zinc-100">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-0.5 text-sm text-zinc-500">{subtitle}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export function StatCard({
  label,
  value,
  tone = "zinc",
}: {
  label: string;
  value: number | string;
  tone?: keyof typeof TONES;
}) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 px-4 py-3">
      <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
        {label}
      </div>
      <div
        className={cx(
          "mt-1 font-mono text-2xl",
          tone === "green"
            ? "text-emerald-300"
            : tone === "amber"
              ? "text-amber-300"
              : tone === "red"
                ? "text-red-300"
                : tone === "blue"
                  ? "text-sky-300"
                  : "text-zinc-100",
        )}
      >
        {value}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  hint,
}: {
  title: string;
  hint?: string;
}) {
  return (
    <div className="rounded-md border border-dashed border-zinc-800 px-4 py-8 text-center">
      <p className="text-sm text-zinc-400">{title}</p>
      {hint ? <p className="mt-1 text-xs text-zinc-600">{hint}</p> : null}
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
    default:
      "border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700",
    primary:
      "border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-600",
    danger: "border-red-800 bg-red-950 text-red-300 hover:bg-red-900",
    ghost: "border-transparent bg-transparent text-zinc-400 hover:text-zinc-100",
  };
  return (
    <button
      className={cx(
        "inline-flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-sm font-medium transition-colors disabled:opacity-50",
        variants[variant],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export const inputClass =
  "w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-emerald-600";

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
  return (
    <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-zinc-500">
      {children}
    </label>
  );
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
