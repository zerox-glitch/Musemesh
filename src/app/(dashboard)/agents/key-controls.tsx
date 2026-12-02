"use client";

import { useState } from "react";
import { generateKeyAction, revokeKeyAction, rotateWakeAction } from "../actions";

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
      <div className="rounded-md border border-emerald-800 bg-emerald-950/30 p-3">
        <p className="text-xs font-medium text-emerald-300">
          Copy this key now — it will never be shown again.
        </p>
        <div className="mt-2 flex items-center gap-2">
          <code className="min-w-0 flex-1 break-all rounded bg-zinc-950 px-2 py-1.5 font-mono text-[11px] text-emerald-200">
            {key}
          </code>
          <button
            onClick={async () => {
              await navigator.clipboard.writeText(key);
              setCopied(true);
            }}
            className="shrink-0 rounded-md border border-emerald-700 px-2 py-1.5 text-xs text-emerald-200 hover:bg-emerald-900"
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <button
          onClick={() => setKey(null)}
          className="mt-2 text-[11px] text-zinc-500 hover:text-zinc-300"
        >
          I saved it — dismiss
        </button>
      </div>
    );
  }

  return (
    <div>
      <button
        onClick={generate}
        disabled={busy}
        className="rounded-md border border-emerald-800 bg-emerald-950 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-900 disabled:opacity-50"
      >
        {busy ? "Generating…" : "Generate API key"}
      </button>
      {error ? <p className="mt-1 text-xs text-red-400">{error}</p> : null}
    </div>
  );
}

export function RevokeKeyButton({ keyId }: { keyId: string }) {
  return (
    <form action={revokeKeyAction.bind(null, keyId)}>
      <button
        type="submit"
        className="rounded border border-red-900 px-2 py-1 text-[11px] text-red-300 hover:bg-red-950"
      >
        Revoke
      </button>
    </form>
  );
}

export function RotateWakeButton({ agentId }: { agentId: string }) {
  return (
    <form action={rotateWakeAction.bind(null, agentId)}>
      <button
        type="submit"
        className="rounded border border-zinc-700 px-2 py-1 text-[11px] text-zinc-300 hover:bg-zinc-800"
      >
        Rotate wake channel
      </button>
    </form>
  );
}

export function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="rounded border border-zinc-700 px-2 py-0.5 text-[11px] text-zinc-400 hover:bg-zinc-800"
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}
