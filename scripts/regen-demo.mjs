import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = join(root, ".env");
const env = {};
for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}

const API_KEY = env.OPENROUTER_API_KEY;
if (!API_KEY) throw new Error("no OPENROUTER_API_KEY in .env");
const BASE = env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1";
const PRIMARY = env.OPENROUTER_MODEL || "openrouter/auto";
const FALLBACKS = (env.OPENROUTER_FALLBACK_MODELS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const MODELS = [PRIMARY, ...FALLBACKS.filter((m) => m !== PRIMARY)];

const dataPath = join(root, "src", "lib", "demoData.json");
const people = JSON.parse(readFileSync(dataPath, "utf8"));

const SYSTEM =
  "You are a warm, expert dating agent. You analyze people ONLY from their public LinkedIn and Instagram profiles. Always answer with strict JSON only, no markdown.";

function prompt(p) {
  return [
    `Full name: ${p.name}`,
    `Headline: ${p.headline ?? ""}`,
    `Location: ${p.location ?? ""}`,
    `LinkedIn: ${p.linkedinUrl ?? "n/a"}`,
    `LinkedIn public text: ${p.linkedinText ?? "n/a"}`,
    `Instagram: ${p.instagramUrl ?? "n/a"}`,
    `Instagram public text: ${p.instagramText ?? "n/a"}`,
    `Task: Analyze this person as a dating agent would, using ONLY the public LinkedIn and Instagram sources.`,
    `Return strict JSON with keys: summary (string), needs (string[]), hobbies (string[]), interests (string[]), qualities (string[]), dealbreakers (string[]).`,
  ].join("\n");
}

function parseJson(content) {
  try {
    return JSON.parse(content);
  } catch {
    const m = content.match(/\{[\s\S]*\}/);
    return m ? JSON.parse(m[0]) : null;
  }
}

async function analyze(p) {
  for (const model of MODELS) {
    try {
      const res = await fetch(`${BASE}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${API_KEY}` },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: SYSTEM },
            { role: "user", content: prompt(p) },
          ],
          temperature: 0.7,
          max_tokens: 1600,
        }),
        signal: AbortSignal.timeout(45000),
      });
      if (!res.ok) {
        console.log(`  ! ${p.id} ${model} HTTP ${res.status}`);
        continue;
      }
      const data = await res.json();
      const raw = parseJson(data?.choices?.[0]?.message?.content ?? "");
      if (!raw || !raw.summary) continue;
      return {
        summary: String(raw.summary),
        needs: Array.isArray(raw.needs) ? raw.needs.map(String).slice(0, 6) : [],
        hobbies: Array.isArray(raw.hobbies) ? raw.hobbies.map(String).slice(0, 6) : [],
        interests: Array.isArray(raw.interests) ? raw.interests.map(String).slice(0, 6) : [],
        qualities: Array.isArray(raw.qualities) ? raw.qualities.map(String).slice(0, 6) : [],
        dealbreakers: Array.isArray(raw.dealbreakers) ? raw.dealbreakers.map(String).slice(0, 4) : [],
      };
    } catch (e) {
      console.log(`  ! ${p.id} ${model} ${e.message}`);
    }
  }
  return null;
}

let done = 0;
async function worker(queue) {
  while (queue.length) {
    const p = queue.shift();
    process.stdout.write(`[${done + 1}/${people.length}] ${p.name} ... `);
    const analysis = await analyze(p);
    if (analysis) {
      p.analysis = analysis;
      p.analyzed = true;
      done++;
      console.log(`ok — ${analysis.summary.slice(0, 70)}…`);
    } else {
      console.log("FAILED (kept old analysis)");
    }
    writeFileSync(dataPath, JSON.stringify(people, null, 2) + "\n");
  }
}

const queue = process.argv[2] ? people.filter((p) => p.id === process.argv[2]) : [...people];
await Promise.all(Array.from({ length: 4 }, () => worker(queue)));
writeFileSync(dataPath, JSON.stringify(people, null, 2) + "\n");
console.log(`\nDONE ${done}/${people.length} regenerated`);
