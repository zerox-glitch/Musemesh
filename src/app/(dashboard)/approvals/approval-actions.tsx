"use client";

import { useActionState } from "react";
import {
  decideApprovalStateAction,
  type ApprovalDecisionState,
} from "../actions";
import { Button } from "@/components/ui";
import { Icon } from "@/components/icons";

const INITIAL: ApprovalDecisionState = { ok: false, message: "" };

export function ApprovalActions({ approvalId }: { approvalId: string }) {
  const [approveState, approveAction, approvePending] = useActionState(
    decideApprovalStateAction.bind(null, approvalId, "approved"),
    INITIAL,
  );
  const [denyState, denyAction, denyPending] = useActionState(
    decideApprovalStateAction.bind(null, approvalId, "denied"),
    INITIAL,
  );
  const state = approveState.message ? approveState : denyState;
  const pending = approvePending || denyPending;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <form action={approveAction}>
        <Button type="submit" variant="primary" disabled={pending}>
          {approvePending ? (
            <span className="btn-spinner" aria-hidden />
          ) : (
            <Icon name="check" className="h-4 w-4" />
          )}
          {approvePending ? "Approving…" : "Approve"}
        </Button>
      </form>
      <form action={denyAction}>
        <Button type="submit" variant="danger" disabled={pending}>
          {denyPending ? <span className="btn-spinner" aria-hidden /> : null}
          {denyPending ? "Denying…" : "Deny"}
        </Button>
      </form>
      {state.message ? (
        <span
          role="status"
          className={`success-pop inline-flex items-center gap-1.5 text-xs ${
            state.ok ? "text-teal-300" : "text-rose-300"
          }`}
        >
          {state.ok ? <Icon name="check" className="h-3.5 w-3.5" /> : null}
          {state.message}
        </span>
      ) : null}
    </div>
  );
}
