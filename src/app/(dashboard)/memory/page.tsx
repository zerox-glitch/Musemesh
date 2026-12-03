import Link from "next/link";
import { saveMemoryAction } from "../actions";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Textarea,
  formatTs,
} from "@/components/ui";
import { ensureSeed, getDB } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function MemoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  await ensureSeed();
  const db = getDB();
  const [agents, entries] = await Promise.all([
    db.listAgents(),
    db.listMemory({ namespace: params.namespace }),
  ]);
  const allEntries = params.namespace ? await db.listMemory() : entries;
  const namespaces = [...new Set(allEntries.map((e) => e.namespace))].sort();
  const nameOf = (id: string | null) =>
    id ? (agents.find((a) => a.id === id)?.name ?? "Unknown") : "dashboard";

  return (
    <div className="space-y-5">
      <PageHeader
        title="Shared Memory"
        subtitle="Durable knowledge shared across Muses. Upserts increment the version."
      />

      <div className="flex flex-wrap gap-2 text-xs">
        <Link
          href="/memory"
          className={`rounded-md border px-2 py-1 ${
            !params.namespace
              ? "border-emerald-700 bg-emerald-950 text-emerald-300"
              : "border-zinc-800 text-zinc-400 hover:bg-zinc-900"
          }`}
        >
          all namespaces
        </Link>
        {namespaces.map((ns) => (
          <Link
            key={ns}
            href={`/memory?namespace=${encodeURIComponent(ns)}`}
            className={`rounded-md border px-2 py-1 ${
              params.namespace === ns
                ? "border-emerald-700 bg-emerald-950 text-emerald-300"
                : "border-zinc-800 text-zinc-400 hover:bg-zinc-900"
            }`}
          >
            {ns}
          </Link>
        ))}
      </div>

      <Card title="New / update entry">
        <form action={saveMemoryAction} className="grid gap-3 sm:grid-cols-2">
          <Field label="Namespace">
            <Input
              name="namespace"
              required
              placeholder="global or project:rent-a-sandman"
              defaultValue={params.namespace ?? ""}
            />
          </Field>
          <Field label="Key">
            <Input name="key" required placeholder="brand-voice" />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Value (markdown or JSON)">
              <Textarea name="value" rows={4} />
            </Field>
          </div>
          <div>
            <Button type="submit" variant="primary">
              Save entry
            </Button>
          </div>
        </form>
      </Card>

      <Card title={`Entries (${entries.length})`}>
        {entries.length === 0 ? (
          <EmptyState
            title="No memory entries"
            hint="Agents write durable facts here via the memory API."
          />
        ) : (
          <ul className="space-y-3">
            {entries.map((entry) => (
              <li
                key={entry.id}
                className="rounded-md border border-zinc-800 bg-zinc-950/60 p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="violet">{entry.namespace}</Badge>
                  <span className="font-mono text-sm text-zinc-200">
                    {entry.key}
                  </span>
                  <Badge>v{entry.version}</Badge>
                  <span className="ml-auto text-[11px] text-zinc-600">
                    {nameOf(entry.updated_by_agent_id)} · {formatTs(entry.updated_at)}
                  </span>
                </div>
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs text-zinc-500 hover:text-zinc-300">
                    View / edit value
                  </summary>
                  <form action={saveMemoryAction} className="mt-2 space-y-2">
                    <input type="hidden" name="namespace" value={entry.namespace} />
                    <input type="hidden" name="key" value={entry.key} />
                    <Textarea name="value" rows={6} defaultValue={entry.value} />
                    <Button type="submit">Save new version</Button>
                  </form>
                </details>
                <p className="mt-2 line-clamp-2 whitespace-pre-wrap break-words font-mono text-[11px] text-zinc-500">
                  {entry.value || "(empty)"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
