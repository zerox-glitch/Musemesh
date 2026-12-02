/* eslint-disable @typescript-eslint/no-explicit-any */
// Validate supabase/migrations against a real Postgres (PGlite, WASM).
// This catches SQL syntax/semantic errors without needing a Supabase project.

import { PGlite } from "@electric-sql/pglite";
import fs from "fs";
import path from "path";

async function main() {
  const db = new PGlite();
  // Supabase provides these roles; create them for local validation.
  await db.exec("create role anon; create role authenticated;");
  const dir = path.join(process.cwd(), "supabase", "migrations");
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const sql = fs.readFileSync(path.join(dir, file), "utf8");
    try {
      await db.exec(sql);
      console.log(`OK   ${file}`);
    } catch (err) {
      console.error(`FAIL ${file}`);
      console.error(err);
      process.exitCode = 1;
      return;
    }
  }

  // Seed
  const seed = fs.readFileSync(
    path.join(process.cwd(), "supabase", "seed.sql"),
    "utf8",
  );
  await db.exec(seed);
  console.log("OK   seed.sql");

  const agents = await db.query<{ name: string; role: string }>(
    "select name, role from agents order by created_at",
  );
  console.log("Seeded agents:", agents.rows);

  // Exercise the atomic claim function.
  const task = await db.query<{ id: string }>(
    `insert into tasks (title, instructions, assigned_agent_id)
     values ('Test task', 'Do the thing', '00000000-0000-0000-0000-000000000002')
     returning id`,
  );
  const taskId = task.rows[0].id;
  const claim1 = await db.query<{ claim_task: any }>(
    "select claim_task($1, $2, 30) as claim_task",
    [taskId, "00000000-0000-0000-0000-000000000002"],
  );
  const claim2 = await db.query<{ claim_task: any }>(
    "select claim_task($1, $2, 30) as claim_task",
    [taskId, "00000000-0000-0000-0000-000000000001"],
  );
  console.log("claim by assignee:", claim1.rows[0].claim_task.ok);
  console.log("claim by other agent:", claim2.rows[0].claim_task);

  const mem = await db.query<{ version: number }>(
    "select version from upsert_memory('global', 'test', 'v1', null)",
  );
  const mem2 = await db.query<{ version: number }>(
    "select version from upsert_memory('global', 'test', 'v2', null)",
  );
  console.log("memory versions:", mem.rows[0].version, mem2.rows[0].version);

  await db.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
