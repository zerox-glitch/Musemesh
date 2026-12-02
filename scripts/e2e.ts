/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * MuseMesh end-to-end test with two fake agents.
 *
 * Exercises the real agent API route handlers against the in-memory store:
 * master delegates -> specialist doorbell flips -> claim -> progress ->
 * message -> file -> complete -> master doorbell -> shared memory ->
 * approval request/decision, plus scope, revocation, and lease/attempt rules.
 *
 * Run: MUSEMESH_DB=memory npx tsx scripts/e2e.ts
 */

process.env.MUSEMESH_DB = "memory";

import assert from "node:assert/strict";
import { ensureSeed, getDB } from "../src/lib/db";
import { generateApiKey, hashApiKey, keyDisplayPrefix } from "../src/lib/auth/keys";
import { MASTER_SCOPES, SPECIALIST_SCOPES } from "../src/lib/db/types";
import { decideApprovalService, runMaintenance } from "../src/lib/services";

import { GET as wakeGET } from "../src/app/api/wake/[channelId]/route";
import { GET as meGET } from "../src/app/api/agent/me/route";
import { GET as inboxGET } from "../src/app/api/agent/inbox/route";
import { POST as tasksPOST } from "../src/app/api/agent/tasks/route";
import { POST as claimPOST } from "../src/app/api/agent/tasks/[id]/claim/route";
import { POST as progressPOST } from "../src/app/api/agent/tasks/[id]/progress/route";
import { POST as completePOST } from "../src/app/api/agent/tasks/[id]/complete/route";
import { POST as failPOST } from "../src/app/api/agent/tasks/[id]/fail/route";
import { GET as messagesGET } from "../src/app/api/agent/messages/route";
import { GET as memoryGET, PUT as memoryPUT } from "../src/app/api/agent/memory/route";
import { POST as filesPOST } from "../src/app/api/agent/files/route";
import { POST as approvalsPOST } from "../src/app/api/agent/approvals/route";
import { GET as approvalGET } from "../src/app/api/agent/approvals/[id]/route";

type Handler = (req: Request, ctx?: any) => Promise<Response>;

async function call(
  handler: Handler,
  opts: {
    key?: string;
    method?: string;
    body?: unknown;
    params?: Record<string, string>;
    url?: string;
  } = {},
) {
  const headers: Record<string, string> = {};
  if (opts.key) headers.authorization = `Bearer ${opts.key}`;
  const init: RequestInit = { method: opts.method ?? "GET", headers };
  if (opts.body !== undefined) {
    headers["content-type"] = "application/json";
    init.body = JSON.stringify(opts.body);
    init.method = opts.method ?? "POST";
  }
  const req = new Request(opts.url ?? "http://localhost/api/test", init);
  const res = await handler(req, {
    params: Promise.resolve(opts.params ?? {}),
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

function log(step: string, detail = "") {
  console.log(`  ✓ ${step}${detail ? ` — ${detail}` : ""}`);
}

async function main() {
  const db = getDB();
  await ensureSeed();
  const agents = await db.listAgents();
  const master = agents.find((a) => a.role === "master")!;
  const specialist = agents.find((a) => a.role === "specialist")!;
  assert.ok(master && specialist, "seed must create master + specialist");

  async function makeKey(agentId: string, scopes: any) {
    const key = generateApiKey();
    await db.createApiKey({
      agent_id: agentId,
      key_hash: hashApiKey(key),
      key_prefix: keyDisplayPrefix(key),
      scopes,
    });
    return key;
  }

  const masterKey = await makeKey(master.id, MASTER_SCOPES);
  const specialistKey = await makeKey(specialist.id, SPECIALIST_SCOPES);

  console.log("MuseMesh E2E — two fake agents\n");

  // 1. Identity + scopes
  const me = await call(meGET, { key: specialistKey });
  assert.equal(me.status, 200);
  assert.equal(me.data.agent.name, "Video Muse");
  assert.ok(!me.data.key.scopes.includes("tasks:delegate"));
  log("specialist /me", `role=${me.data.agent.role}`);

  // 2. Doorbell starts quiet and leaks nothing
  const quiet = await call(wakeGET, {
    params: { channelId: specialist.wake_channel_id },
  });
  assert.equal(quiet.status, 200);
  assert.deepEqual(Object.keys(quiet.data).sort(), ["pending", "version"]);
  assert.equal(quiet.data.pending, false);
  log("public wake response shape", JSON.stringify(quiet.data));

  // 3. Master delegates a task
  const t0 = Date.now();
  const created = await call(tasksPOST, {
    key: masterKey,
    body: {
      title: "Generate a 10s product teaser",
      instructions: "Use the brand kit in shared memory. Return an mp4.",
      assigned_agent_id: specialist.id,
      priority: "high",
    },
  });
  assert.equal(created.status, 201);
  const taskId = created.data.task.id;
  log("master created task", taskId);

  // 4. Specialist doorbell flips
  const ringing = await call(wakeGET, {
    params: { channelId: specialist.wake_channel_id },
  });
  const latency = Date.now() - t0;
  assert.equal(ringing.data.pending, true);
  assert.ok(ringing.data.version > 0);
  assert.ok(!JSON.stringify(ringing.data).includes("product teaser"));
  log("specialist doorbell pending", `version=${ringing.data.version}, in-process latency=${latency}ms`);

  // 5. Inbox shows the task
  const inbox = await call(inboxGET, { key: specialistKey });
  assert.equal(inbox.status, 200);
  assert.ok(inbox.data.tasks.some((t: any) => t.id === taskId));
  assert.equal(inbox.data.counts.queued, 1);
  log("specialist inbox", `queued=${inbox.data.counts.queued}`);

  // 6. Claim is idempotent for the same agent
  const claim1 = await call(claimPOST, {
    key: specialistKey,
    method: "POST",
    params: { id: taskId },
  });
  assert.equal(claim1.status, 200);
  assert.equal(claim1.data.task.status, "claimed");
  assert.equal(claim1.data.task.attempts, 1);
  const claimAgain = await call(claimPOST, {
    key: specialistKey,
    method: "POST",
    params: { id: taskId },
  });
  assert.equal(claimAgain.status, 200);
  assert.equal(claimAgain.data.task.attempts, 1, "idempotent re-claim");
  log("claim + idempotent re-claim", "attempts=1");

  // 7. Another agent cannot claim an assigned task
  const steal = await call(claimPOST, {
    key: masterKey,
    method: "POST",
    params: { id: taskId },
  });
  assert.equal(steal.status, 403);
  log("assigned task cannot be stolen", steal.data.error.code);

  // 8. Progress with a message back to the creator
  const progress = await call(progressPOST, {
    key: specialistKey,
    body: { status: "in_progress", message: "Storyboard ready; rendering now." },
    params: { id: taskId },
  });
  assert.equal(progress.status, 200);
  assert.equal(progress.data.task.status, "in_progress");
  log("progress posted", "in_progress + message");

  // 9. Master can read the message
  const masterMessages = await call(messagesGET, { key: masterKey });
  assert.equal(masterMessages.status, 200);
  assert.ok(
    masterMessages.data.messages.some(
      (m: any) => m.body === "Storyboard ready; rendering now.",
    ),
  );
  log("message reached master", `count=${masterMessages.data.messages.length}`);

  // 10. Register a result file
  const file = await call(filesPOST, {
    key: specialistKey,
    body: {
      file_name: "teaser.mp4",
      mime_type: "video/mp4",
      size_bytes: 123456,
      task_id: taskId,
      external_url: "https://example.com/teaser.mp4",
      expires_at: new Date(Date.now() + 86400_000).toISOString(),
    },
  });
  assert.equal(file.status, 201);
  log("file registered", file.data.file.file_name);

  // 11. Complete the task
  const completed = await call(completePOST, {
    key: specialistKey,
    body: {
      result_summary: "Rendered teaser.mp4 (10s, 1080p).",
      result_payload: { duration_seconds: 10 },
    },
    params: { id: taskId },
  });
  assert.equal(completed.status, 200);
  assert.equal(completed.data.task.status, "done");
  log("task completed", "done");

  // 12. Master doorbell flips for the completed task
  const masterWake = await call(wakeGET, {
    params: { channelId: master.wake_channel_id },
  });
  assert.equal(masterWake.data.pending, true);
  log("master doorbell pending after completion");

  // 13. Shared memory round-trip + versioning
  const mem1 = await call(memoryPUT, {
    key: specialistKey,
    method: "PUT",
    body: { namespace: "global", key: "brand-voice", value: "Crisp, warm, no hype." },
  });
  assert.equal(mem1.status, 200);
  assert.equal(mem1.data.entry.version, 1);
  const mem2 = await call(memoryPUT, {
    key: specialistKey,
    method: "PUT",
    body: { namespace: "global", key: "brand-voice", value: "Crisp, warm, no hype. v2" },
  });
  assert.equal(mem2.data.entry.version, 2);
  const memRead = await call(memoryGET, {
    key: masterKey,
    url: "http://localhost/api/agent/memory?namespace=global&key=brand-voice",
  });
  assert.equal(memRead.data.entry.value, "Crisp, warm, no hype. v2");
  log("memory upsert + read", "version 1 -> 2");

  // 14. Approval request -> admin decision -> agent polls decision
  const approval = await call(approvalsPOST, {
    key: specialistKey,
    body: {
      action_description: "Publish teaser.mp4 to the public YouTube channel.",
      task_id: taskId,
    },
  });
  assert.equal(approval.status, 201);
  const approvalId = approval.data.approval.id;
  const pending = await call(approvalGET, {
    key: specialistKey,
    params: { id: approvalId },
  });
  assert.equal(pending.data.approval.status, "pending");
  await decideApprovalService(db, approvalId, "approved");
  const decided = await call(approvalGET, {
    key: specialistKey,
    params: { id: approvalId },
  });
  assert.equal(decided.data.approval.status, "approved");
  log("approval round-trip", "pending -> approved");

  // 15. Scope enforcement: specialist cannot delegate to another agent
  const forbidden = await call(tasksPOST, {
    key: specialistKey,
    body: {
      title: "Do my work",
      instructions: "Delegate this.",
      assigned_agent_id: master.id,
    },
  });
  assert.equal(forbidden.status, 403);
  assert.equal(forbidden.data.error.code, "insufficient_scope");
  log("scope violation blocked", "403 insufficient_scope");

  // 16. Open pool task: only one agent can claim it
  const openTask = await call(tasksPOST, {
    key: masterKey,
    body: {
      title: "Open pool task",
      instructions: "Anyone can take this.",
      open_pool: true,
    },
  });
  assert.equal(openTask.status, 201);
  assert.equal(openTask.data.task.assigned_agent_id, null);
  const openClaim = await call(claimPOST, {
    key: specialistKey,
    method: "POST",
    params: { id: openTask.data.task.id },
  });
  assert.equal(openClaim.status, 200);
  const openSteal = await call(claimPOST, {
    key: masterKey,
    method: "POST",
    params: { id: openTask.data.task.id },
  });
  assert.equal(openSteal.status, 409);
  log("open-pool claim is exclusive", openSteal.data.error.code);

  // 17. Lease expiry requeues; max 3 attempts then failed
  const leaseTask = await call(tasksPOST, {
    key: masterKey,
    body: {
      title: "Flaky task",
      instructions: "Simulate a dead worker.",
      assigned_agent_id: specialist.id,
    },
  });
  const leaseId = leaseTask.data.task.id;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const c = await call(claimPOST, {
      key: specialistKey,
      method: "POST",
      params: { id: leaseId },
    });
    assert.equal(c.status, 200);
    await db.updateTask(leaseId, {
      claim_lease_expires_at: new Date(Date.now() - 1000).toISOString(),
    });
    await runMaintenance(db);
    const t = await db.getTask(leaseId);
    if (attempt < 3) {
      assert.equal(t!.status, "queued", `attempt ${attempt} requeues`);
    } else {
      assert.equal(t!.status, "failed", "attempt 3 fails");
    }
  }
  log("lease expiry + attempts policy", "queued, queued, failed");

  // 18. Fail endpoint requeues until attempts exhausted
  const failTask = await call(tasksPOST, {
    key: masterKey,
    body: {
      title: "Explicit failure",
      instructions: "Fail me.",
      assigned_agent_id: specialist.id,
    },
  });
  const failId = failTask.data.task.id;
  await call(claimPOST, { key: specialistKey, method: "POST", params: { id: failId } });
  const failed = await call(failPOST, {
    key: specialistKey,
    body: { reason: "Upstream API unavailable." },
    params: { id: failId },
  });
  assert.equal(failed.data.task.status, "queued");
  log("fail requeues", "attempts=1 -> queued");

  // 19. Revoked key is rejected immediately
  const keys = await db.listApiKeys(specialist.id);
  const activeKey = keys.find((k) => !k.revoked_at)!;
  await db.revokeApiKey(activeKey.id);
  const afterRevoke = await call(meGET, { key: specialistKey });
  assert.equal(afterRevoke.status, 401);
  log("revoked key rejected", "401");

  // 20. Private inboxes: a specialist cannot see another agent's tasks/messages
  const specialistKey2 = await makeKey(specialist.id, SPECIALIST_SCOPES);
  const masterOnly = await call(tasksPOST, {
    key: masterKey,
    body: {
      title: "Master private task",
      instructions: "Only the master should see this in its inbox.",
      assigned_agent_id: master.id,
    },
  });
  assert.equal(masterOnly.status, 201);
  const specialistInbox = await call(inboxGET, { key: specialistKey2 });
  assert.ok(
    !specialistInbox.data.tasks.some((t: any) => t.id === masterOnly.data.task.id),
    "specialist must not see master's private task",
  );
  const masterInbox = await call(inboxGET, { key: masterKey });
  assert.ok(
    masterInbox.data.tasks.some((t: any) => t.id === masterOnly.data.task.id),
  );
  log("private inbox isolation", "specialist cannot read master's tasks");

  // 21. Public doorbell is rate-limited
  let limited = 0;
  for (let i = 0; i < 65; i++) {
    const r = await call(wakeGET, {
      params: { channelId: master.wake_channel_id },
    });
    if (r.status === 429) {
      limited = r.status;
      break;
    }
  }
  assert.equal(limited, 429, "wake endpoint must rate-limit");
  log("wake rate limit", "429 after burst");

  // 22. Event timeline captured the flow
  const events = await db.listEvents({ limit: 500 });
  const types = new Set(events.map((e) => e.type));
  for (const expected of [
    "task_created",
    "task_claimed",
    "task_progress",
    "message_posted",
    "file_uploaded",
    "task_done",
    "memory_updated",
    "approval_requested",
    "approval_decided",
    "wake_pending",
  ]) {
    assert.ok(types.has(expected as any), `missing event ${expected}`);
  }
  log("event timeline", `${events.length} events, all expected types present`);

  console.log("\nALL E2E CHECKS PASSED");
}

main().catch((err) => {
  console.error("\nE2E FAILED:", err);
  process.exit(1);
});
