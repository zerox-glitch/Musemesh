import { decideApprovalAction } from "../actions";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  formatTs,
} from "@/components/ui";
import { ensureSeed, getDB } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function ApprovalsPage() {
  await ensureSeed();
  const db = getDB();
  const [agents, pending, decided] = await Promise.all([
    db.listAgents(),
    db.listApprovals({ status: "pending", limit: 100 }),
    db.listApprovals({ limit: 100 }),
  ]);
  const decidedOnly = decided.filter((a) => a.status !== "pending");
  const nameOf = (id: string | null) =>
    id ? (agents.find((a) => a.id === id)?.name ?? "Unknown") : "dashboard";

  return (
    <div className="space-y-5">
      <PageHeader
        title="Approvals"
        subtitle="Consequential actions wait here. Decisions are recorded in MuseMesh only — in-account approval cards still apply."
      />

      <Card title={`Pending (${pending.length})`}>
        {pending.length === 0 ? (
          <EmptyState
            title="Nothing awaiting approval"
            hint="Agents request approval before spending, posting publicly, deleting, or connecting accounts."
          />
        ) : (
          <ul className="space-y-3">
            {pending.map((approval) => (
              <li
                key={approval.id}
                className="rounded-md border border-amber-900/50 bg-amber-950/20 p-3"
              >
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
                  <Badge tone="amber">pending</Badge>
                  <span>{nameOf(approval.requested_by_agent_id)}</span>
                  <span>{formatTs(approval.created_at)}</span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm text-zinc-200">
                  {approval.action_description}
                </p>
                <div className="mt-3 flex gap-2">
                  <form
                    action={decideApprovalAction.bind(
                      null,
                      approval.id,
                      "approved",
                    )}
                  >
                    <Button type="submit" variant="primary">
                      Approve
                    </Button>
                  </form>
                  <form
                    action={decideApprovalAction.bind(
                      null,
                      approval.id,
                      "denied",
                    )}
                  >
                    <Button type="submit" variant="danger">
                      Deny
                    </Button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title={`Recent decisions (${decidedOnly.length})`}>
        {decidedOnly.length === 0 ? (
          <EmptyState title="No decisions yet" />
        ) : (
          <ul className="space-y-2">
            {decidedOnly.map((approval) => (
              <li
                key={approval.id}
                className="flex flex-wrap items-center gap-2 rounded-md border border-zinc-800 bg-zinc-950/60 p-2.5 text-xs"
              >
                <Badge tone={approval.status === "approved" ? "green" : "red"}>
                  {approval.status}
                </Badge>
                <span className="min-w-0 flex-1 truncate text-zinc-300">
                  {approval.action_description}
                </span>
                <span className="text-[11px] text-zinc-600">
                  {nameOf(approval.requested_by_agent_id)} · {formatTs(approval.decided_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
