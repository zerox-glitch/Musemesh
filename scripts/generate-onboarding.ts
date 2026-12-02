/**
 * Render a per-agent onboarding bundle from /onboarding templates.
 *
 * Usage:
 *   npx tsx scripts/generate-onboarding.ts \
 *     --agent "Video Muse" \
 *     --channel <wake_channel_id> \
 *     --base-url https://your-app.vercel.app \
 *     --out onboarding/out/video-muse
 *
 * No API key is ever written. The key is generated separately in the
 * dashboard and entered into the Muse's secure credential storage.
 */

import fs from "node:fs";
import path from "node:path";

function arg(name: string): string | undefined {
  const idx = process.argv.indexOf(`--${name}`);
  return idx >= 0 ? process.argv[idx + 1] : undefined;
}

const agent = arg("agent");
const channel = arg("channel");
const baseUrl = arg("base-url");
const out = arg("out");

if (!agent || !channel || !baseUrl || !out) {
  console.error(
    "Usage: npx tsx scripts/generate-onboarding.ts --agent <name> --channel <id> --base-url <url> --out <dir>",
  );
  process.exit(1);
}

const templateDir = path.join(process.cwd(), "onboarding");
const outDir = path.resolve(out);
fs.mkdirSync(outDir, { recursive: true });

const replacements: Record<string, string> = {
  "{{AGENT_NAME}}": agent,
  "{{CHANNEL_ID}}": channel,
  "{{BASE_URL}}": baseUrl.replace(/\/$/, ""),
};

for (const file of fs.readdirSync(templateDir)) {
  if (!file.endsWith(".tmpl")) continue;
  let content = fs.readFileSync(path.join(templateDir, file), "utf8");
  for (const [token, value] of Object.entries(replacements)) {
    content = content.split(token).join(value);
  }
  const outName = file.replace(/\.tmpl$/, "");
  fs.writeFileSync(path.join(outDir, outName), content);
  if (outName.endsWith(".mjs")) fs.chmodSync(path.join(outDir, outName), 0o755);
  console.log(`wrote ${path.join(outDir, outName)}`);
}

console.log(
  "\nBundle ready. Reminder: generate the API key in the dashboard and store it in the Muse's secure credential storage only.",
);
