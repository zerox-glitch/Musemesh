"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import {
  postMessageStateAction,
  type PostMessageState,
} from "@/app/(dashboard)/actions";
import { Button, inputClass } from "@/components/ui";

const INITIAL_STATE: PostMessageState = { ok: false, message: "" };

/**
 * Main-page messenger: broadcasts to every agent by default, with an
 * optional single-agent recipient. Uses the same real message service as
 * the Messages tab and rings each recipient's doorbell.
 */
export function BroadcastComposer({
  agents,
}: {
  agents: { id: string; name: string }[];
}) {
  const [state, formAction, pending] = useActionState(
    postMessageStateAction,
    INITIAL_STATE,
  );
  const [recipient, setRecipient] = useState("broadcast");
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (state.ok && bodyRef.current) bodyRef.current.value = "";
  }, [state]);

  const recipientName =
    recipient === "broadcast"
      ? null
      : agents.find((agent) => agent.id === recipient)?.name;

  return (
    <form action={formAction} className="mt-4">
      <div className="grid gap-3 lg:grid-cols-[230px_1fr]">
        <div>
          <label
            htmlFor="hq-recipient"
            className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-zinc-500"
          >
            Recipients
          </label>
          <select
            id="hq-recipient"
            name="to_agent_id"
            value={recipient}
            onChange={(event) => setRecipient(event.target.value)}
            className={inputClass}
          >
            <option value="broadcast">All agents (broadcast)</option>
            {agents.map((agent) => (
              <option key={agent.id} value={agent.id}>
                {agent.name}
              </option>
            ))}
          </select>
          <p className="mt-1.5 font-mono text-[10px] text-zinc-600">
            {recipient === "broadcast"
              ? `${agents.length} inboxes · ${agents.length} doorbells`
              : "Direct message · one doorbell"}
          </p>
        </div>

        <div>
          <label
            htmlFor="hq-message"
            className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-zinc-500"
          >
            Message
          </label>
          <textarea
            ref={bodyRef}
            id="hq-message"
            name="body"
            required
            rows={3}
            maxLength={10000}
            placeholder="Broadcast instructions to the crew…"
            className={`${inputClass} resize-y font-mono text-xs leading-5`}
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending
            ? "Transmitting…"
            : recipient === "broadcast"
              ? "Broadcast to all agents"
              : `Send to ${recipientName ?? "agent"}`}
        </Button>
        <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-600">
          {recipient === "broadcast"
            ? "One transmission · entire crew"
            : "Secure direct channel"}
        </span>
        {state.message ? (
          <span
            role="status"
            className={`text-xs ${
              state.ok ? "text-emerald-400" : "text-red-400"
            }`}
          >
            {state.message}
          </span>
        ) : null}
      </div>
    </form>
  );
}
