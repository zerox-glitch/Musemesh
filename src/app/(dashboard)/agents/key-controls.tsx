"use client";

import { useState } from "react";
import { generateKeyAction, revokeKeyAction, rotateWakeAction } from "../actions";
import { Icon } from "@/components/icons";

export function GenerateKeyButton({ agentId }: { agentId: string }) {
  const [key, setKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const result = await generateKeyAction(agentId);
      if (result.error) setError(result.error);
      else if (result.key) setKey(result.key);
    } finally {
      setBusy(false);
    }
  }

  if (key) {
    return (
      <div className="success-pop rounded-2xl border border-teal-300/20 bg-teal-300/[0.055] p-3">
        <p className="text-xs font-medium text-teal-200">
          Copy this key now — it will never be shown again.
        </p>
        <div className="mt-2 flex items-center gap-2">
          <code className="min-w-0 flex-1 break-all rounded-lg bg-black/30 px-2.5 py-2 font-mono text-[10px] text-teal-100">
            {key}
          </code>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(key);
              setCopied(true);
            }}
            className="btn btn-primary btn-sm shrink-0"
          >
            <Icon name={copied ? "check" : "copy"} className="h-3.5 w-3.5" />
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <button
          type="button"
          onClick={() => setKey(null)}
          className="mt-2 text-[11px] text-zinc-500 transition-colors hover:text-zinc-300"
        >
          I saved it — dismiss
        </button>
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={generate}
        disabled={busy}
        className="btn btn-default btn-sm"
      >
        {busy ? (
          <span className="btn-spinner" aria-hidden />
        ) : (
          <Icon name="key" className="h-3.5 w-3.5" />
        )}
        {busy ? "Generating…" : "Generate API key"}
      </button>
      {error ? <p className="mt-1 text-xs text-rose-300">{error}</p> : null}
    </div>
  );
}

export function RevokeKeyButton({ keyId }: { keyId: string }) {
  return (
    <form action={revokeKeyAction.bind(null, keyId)}>
      <button type="submit" className="btn btn-danger btn-sm">
        Revoke
      </button>
    </form>
  );
}

export function RotateWakeButton({ agentId }: { agentId: string }) {
  return (
    <form action={rotateWakeAction.bind(null, agentId)}>
      <button type="submit" className="btn btn-default btn-sm">
        Rotate
      </button>
    </form>
  );
}

export function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="btn btn-default btn-sm"
    >
      <Icon name={copied ? "check" : "copy"}
        className={`h-3.5 w-3.5 ${copied ? "success-pop text-teal-300" : ""}`}
      />
      {copied ? "Copied" : "Copy"}
    </button>
  );
}
