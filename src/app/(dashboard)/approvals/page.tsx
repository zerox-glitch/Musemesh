import { Badge, Card, EmptyState, PageHeader, formatTs } from "@/components/ui";
import { ensureSeed, getDB } from "@/lib/db";
import { ApprovalActions } from "./approval-actions";

export const dynamic = "force-dynamic";

export default async function ApprovalsPage() {
  await ensureSeed();
  const db = getDB();
  const [agents, pending, decided] = await Promise.all([
    db.listAgents(),
    db.listApprovals({ status: "pending", limit: 100 }),
    db.listApprovals({ limit: 100 }),
  ]);
  const decidedOnly = decided.filter((approval) => approval.status !== "pending");
  const nameOf = (id: string | null) =>
    id ? (agents.find((a) => a.id === id)?.name ?? "Unknown") : "dashboard";

  return (
    <div className="space-y-5">
      <PageHeader
        title="Approvals"
        subtitle="Consequential actions wait here. Decisions are recorded in MuseMesh only — in-account approval cards still apply."
      />

      <Card kicker="Decision queue" title={`Pending (${pending.length})`}>
        {pending.length === 0 ? (
          <EmptyState
            icon="approvals"
            title="Nothing awaiting approval"
            hint="Agents request approval before spending, posting publicly, deleting, or connecting accounts."
          />
        ) : (
          <ul className="stagger space-y-3">
            {pending.map((approval) => (
              <li key={approval.id} className="approval-pending p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="amber" dot>
                    pending
                  </Badge>
                  <span className="text-xs text-zinc-300">
                    {nameOf(approval.requested_by_agent_id)}
                  </span>
                  <span className="ml-auto font-mono text-[9px] text-zinc-600">
                    {formatTs(approval.created_at)}
                  </span>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-zinc-200">
                  {approval.action_description}
                </p>
                <ApprovalActions approvalId={approval.id} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card kicker="Audit trail" title={`Recent decisions (${decidedOnly.length})`}>
        {decidedOnly.length === 0 ? (
          <EmptyState icon="shield" title="No decisions yet" />
        ) : (
          <ul className="stagger space-y-2">
            {decidedOnly.map((approval) => (
              <li
                key={approval.id}
                className="inset-panel flex flex-wrap items-center gap-2 p-3 text-xs"
              >
                <Badge tone={approval.status === "approved" ? "green" : "red"} dot>
                  {approval.status}
                </Badge>
                <span className="min-w-0 flex-1 truncate text-zinc-300">
                  {approval.action_description}
                </span>
                <span className="text-[10px] text-zinc-600">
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
