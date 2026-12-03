"use client";

import { useActionState, useEffect, useRef } from "react";
import {
  createTaskStateAction,
  type TaskFormState,
} from "../actions";
import {
  Button,
  Field,
  Input,
  Select,
  Textarea,
} from "@/components/ui";
import { Icon } from "@/components/icons";

const INITIAL: TaskFormState = { ok: false, message: "" };

export function TaskCreateForm({
  agents,
}: {
  agents: { id: string; name: string }[];
}) {
  const [state, formAction, pending] = useActionState(
    createTaskStateAction,
    INITIAL,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="grid gap-3 sm:grid-cols-2">
      <Field label="Title">
        <Input
          name="title"
          required
          maxLength={300}
          placeholder="Research competitor pricing"
        />
      </Field>
      <Field label="Assign to">
        <Select name="assigned_agent_id" defaultValue="open">
          <option value="open">Open pool (any specialist)</option>
          {agents.map((agent) => (
            <option key={agent.id} value={agent.id}>
              {agent.name}
            </option>
          ))}
        </Select>
      </Field>
      <div className="sm:col-span-2">
        <Field label="Instructions (markdown)">
          <Textarea
            name="instructions"
            required
            rows={4}
            placeholder="What should the Muse do? Include context and expected output."
          />
        </Field>
      </div>
      <Field label="Priority">
        <Select name="priority" defaultValue="normal">
          <option value="low">low</option>
          <option value="normal">normal</option>
          <option value="high">high</option>
          <option value="urgent">urgent</option>
        </Select>
      </Field>
      <div className="flex flex-wrap items-end gap-3">
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? (
            <span className="btn-spinner" aria-hidden />
          ) : (
            <Icon name="plus" className="h-4 w-4" />
          )}
          {pending ? "Routing…" : "Create task"}
        </Button>
        {state.message ? (
          <span
            role="status"
            className={`success-pop inline-flex items-center gap-1.5 pb-2 text-xs ${
              state.ok ? "text-teal-300" : "text-rose-300"
            }`}
          >
            {state.ok ? <Icon name="check" className="h-3.5 w-3.5" /> : null}
            {state.message}
          </span>
        ) : null}
      </div>
    </form>
  );
}
