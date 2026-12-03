import { headers } from "next/headers";
import { createAgentAction, updateAgentAction } from "../actions";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  StatusDot,
  formatTs,
} from "@/components/ui";
import { ensureSeed, getDB } from "@/lib/db";
import { AgentAvatar } from "@/components/agent-avatar";
import {
  CopyButton,
  GenerateKeyButton,
  RevokeKeyButton,
  RotateWakeButton,
} from "./key-controls";

export const dynamic = "force-dynamic";

export default async function AgentsPage() {
  await ensureSeed();
  const db = getDB();
  const [agents, keys] = await Promise.all([db.listAgents(), db.listApiKeys()]);

  const h = await headers();
  const host = h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? "http";
  const baseUrl = `${proto}://${host}`;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Agents & Keys"
        subtitle="One agent per Muse account. One key per agent. Keys are shown once and stored only as SHA-256 hashes."
      />

      <Card title="Add agent">
        <form action={createAgentAction} className="grid gap-3 sm:grid-cols-2">
          <Field label="Name">
            <Input name="name" required placeholder="Research Muse" />
          </Field>
          <Field label="Role">
            <Select name="role" defaultValue="specialist">
              <option value="specialist">specialist</option>
              <option value="master">master</option>
            </Select>
          </Field>
          <Field label="Specialty">
            <Input name="specialty" placeholder="Research and fact-checking" />
          </Field>
          <Field label="Plan / usage note">
            <Input name="plan_note" placeholder="Free, resets Dec 6" />
          </Field>
          <div className="sm:col-span-2">
            <Button type="submit" variant="primary">
              Create agent
            </Button>
          </div>
        </form>
      </Card>

      {agents.length === 0 ? (
        <EmptyState title="No agents yet" hint="Create the master Muse first." />
      ) : (
        <div className="space-y-4">
          {agents.map((agent) => {
            const agentKeys = keys.filter((k) => k.agent_id === agent.id);
            const wakeUrl = `${baseUrl}/api/wake/${agent.wake_channel_id}`;
            return (
              <Card
                key={agent.id}
                title={
                  <span className="flex items-center gap-2">
                    <AgentAvatar agent={agent} size={26} showStatus={false} />
                    <StatusDot status={agent.status} />
                    {agent.name}
                  </span>
                }
                action={
                  <Badge tone={agent.role === "master" ? "violet" : "zinc"}>
                    {agent.role}
                  </Badge>
                }
              >
                <div className="space-y-4">
                  <div className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
                    <AgentAvatar agent={agent} size={56} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-100">
                        {agent.name}
                      </p>
                      <p className="truncate text-xs text-zinc-500">
                        {agent.specialty || "No specialty set"}
                      </p>
                      <p className="mt-0.5 text-[11px] text-zinc-600">
                        {agent.status} · seen {formatTs(agent.last_seen_at)}
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-2 text-xs text-zinc-500 sm:grid-cols-2">
                    <span>specialty: {agent.specialty || "—"}</span>
                    <span>status: {agent.status}</span>
                    <span>last seen: {formatTs(agent.last_seen_at)}</span>
                    <span>plan: {agent.plan_note || "—"}</span>
                  </div>

                  <div className="rounded-md border border-zinc-800 bg-zinc-950 p-3">
                    <div className="text-[11px] uppercase tracking-wider text-zinc-500">
                      Doorbell URL (public, content-free)
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <code className="min-w-0 flex-1 break-all font-mono text-[11px] text-zinc-300">
                        {wakeUrl}
                      </code>
                      <CopyButton value={wakeUrl} />
                      <RotateWakeButton agentId={agent.id} />
                    </div>
                  </div>

                  <details className="rounded-md border border-zinc-800 bg-zinc-950/50 p-3">
                    <summary className="cursor-pointer text-xs text-zinc-400 hover:text-zinc-200">
                      Edit agent
                    </summary>
                    <form
                      action={updateAgentAction}
                      className="mt-3 grid gap-3 sm:grid-cols-2"
                    >
                      <input type="hidden" name="id" value={agent.id} />
                      <Field label="Name">
                        <Input name="name" defaultValue={agent.name} />
                      </Field>
                      <Field label="Status">
                        <Select name="status" defaultValue={agent.status}>
                          <option value="online">online</option>
                          <option value="idle">idle</option>
                          <option value="busy">busy</option>
                          <option value="blocked">blocked</option>
                          <option value="offline">offline</option>
                        </Select>
                      </Field>
                      <Field label="Specialty">
                        <Input name="specialty" defaultValue={agent.specialty} />
                      </Field>
                      <Field label="Plan / usage note">
                        <Input name="plan_note" defaultValue={agent.plan_note} />
                      </Field>
                      <div className="sm:col-span-2">
                        <Button type="submit">Save changes</Button>
                      </div>
                    </form>
                  </details>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[11px] uppercase tracking-wider text-zinc-500">
                        API keys ({agentKeys.length})
                      </span>
                      <GenerateKeyButton agentId={agent.id} />
                    </div>
                    {agentKeys.length === 0 ? (
                      <p className="text-xs text-zinc-600">
                        No keys. Generate one to connect this Muse.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {agentKeys.map((key) => (
                          <li
                            key={key.id}
                            className="flex flex-wrap items-center gap-2 rounded-md border border-zinc-800 bg-zinc-950 p-2"
                          >
                            <code className="font-mono text-xs text-zinc-300">
                              {key.key_prefix}
                            </code>
                            {key.revoked_at ? (
                              <Badge tone="red">revoked</Badge>
                            ) : (
                              <Badge tone="green">active</Badge>
                            )}
                            <span className="text-[11px] text-zinc-600">
                              {key.scopes.length} scopes · used {formatTs(key.last_used_at)}
                            </span>
                            {!key.revoked_at ? (
                              <span className="ml-auto">
                                <RevokeKeyButton keyId={key.id} />
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
