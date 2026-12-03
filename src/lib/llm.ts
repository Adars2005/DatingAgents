import type { DateMessage, DateSession, Match, Person, ProfileAnalysis } from "./types";

const BASE = process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1";
const PRIMARY_MODEL = process.env.OPENROUTER_MODEL ?? "openrouter/auto";
const FALLBACK_MODELS = (process.env.OPENROUTER_FALLBACK_MODELS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

async function callLLM(messages: { role: string; content: string }[]): Promise<any | null> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return null;
  const models = [PRIMARY_MODEL, ...FALLBACK_MODELS.filter((m) => m && m !== PRIMARY_MODEL)];
  for (const model of models) {
    try {
      const res = await fetch(`${BASE}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.7,
          max_tokens: 1600,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const content: string = data?.choices?.[0]?.message?.content ?? "";
      try {
        return JSON.parse(content);
      } catch {
        const m = content.match(/\{[\s\S]*\}/);
        return m ? JSON.parse(m[0]) : null;
      }
    } catch {
      // try next fallback model
    }
  }
  return null;
}

function asArray(v: any, fallback: string[] = []): string[] {
  if (!Array.isArray(v)) return fallback;
  const out = v
    .map((x) => String(x ?? "").trim())
    .filter(Boolean);
  return out.length ? out : fallback;
}

function asString(v: any, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}

const STOP = new Set([
  "the", "and", "for", "with", "from", "that", "this", "they", "their", "have", "has",
  "his", "her", "its", "you", "your", "not", "but", "all", "about", "out", "who", "what",
]);

function keywords(text: string, limit = 8): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of words) {
    if (seen.has(w)) continue;
    seen.add(w);
    out.push(w);
    if (out.length >= limit) break;
  }
  return out;
}

function fallbackAnalysis(p: Person): ProfileAnalysis {
  const text = `${p.linkedinText ?? ""} ${p.instagramText ?? ""}`.toLowerCase();
  const interests = keywords(text, 6);
  const hobbies = keywords(`${p.headline ?? ""} ${p.instagramText ?? ""}`, 6);
  const needs = interests.slice(0, 3);
  const qualities = hobbies.slice(0, 3);
  const summary =
    p.linkedinText || p.instagramText
      ? `Based on ${p.linkedinUrl ? "LinkedIn" : "Instagram"} and ${
          p.instagramUrl ? "Instagram" : "LinkedIn"
        } public signals, ${p.name} appears interested in ${
          interests.slice(0, 2).join(" and ") || "many pursuits"
        }.`
      : `${p.name} could not be fully analyzed yet — add public profile text.`;
  return {
    summary,
    needs: needs.length ? needs : ["shared curiosity", "good conversation", "kindness"],
    hobbies: hobbies.length ? hobbies : ["outdoor activities", "music", "food"],
    interests: interests.length ? interests : ["travel", "fitness", "arts"],
    qualities: qualities.length ? qualities : ["loyalty", "humor", "ambition"],
    dealbreakers: ["poor communication", "dishonesty"],
  };
}

export async function analyzePerson(p: Person): Promise<ProfileAnalysis> {
  const fallback = fallbackAnalysis(p);
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return fallback;

  const userPrompt = [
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

  const raw = await callLLM([
    { role: "system", content: "You are a warm, expert dating agent. You analyze people ONLY from their public LinkedIn and Instagram profiles. Always answer with strict JSON only, no markdown." },
    { role: "user", content: userPrompt },
  ]);

  if (!raw) return fallback;
  return {
    summary: asString(raw.summary, fallback.summary),
    needs: asArray(raw.needs, fallback.needs),
    hobbies: asArray(raw.hobbies, fallback.hobbies),
    interests: asArray(raw.interests, fallback.interests),
    qualities: asArray(raw.qualities, fallback.qualities),
    dealbreakers: asArray(raw.dealbreakers, fallback.dealbreakers),
  };
}

const DATE_SYSTEM = "You are a dating agent running a first date between two people on behalf of their agents. Be warm, playful, realistic. Always answer with strict JSON only, no markdown.";

const dateCache = new Map<string, DateSession>();

/** Do not let a slow free model stall the whole request. */
function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([p, new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))]);
}

function firstName(n: string): string {
  return n.split(/\s+/)[0] || n;
}

function first(arr?: string[], fallback = "good conversation"): string {
  return (arr?.[0] ?? fallback).toLowerCase();
}

function second(arr?: string[], fallback = "the little things"): string {
  return (arr?.[1] ?? fallback).toLowerCase();
}

/** Profile-aware conversation used if the LLM is unavailable or too slow. */
function fallbackDate(a: Person, b: Person): DateSession {
  const aInterests = a.analysis?.interests;
  const bInterests = b.analysis?.interests;
  const shared = commonWords(words(aInterests), words(bInterests));
  const overlap = overlapScore(words(aInterests), words(bInterests));
  const score = Math.round(Math.max(56, Math.min(92, 58 + overlap * 34)));
  const reason = shared.length
    ? `The agents bonded over ${shared.slice(0, 2).join(" and ")}.`
    : "Different worlds, but the agents found an easy rhythm.";
  const now = new Date().toISOString();

  return {
    aId: a.id,
    bId: b.id,
    score,
    reason,
    messages: [
      {
        from: "agentA",
        author: a.name,
        text: `Hi — I'm ${firstName(a.name)}'s agent. ${firstName(a.name)} lights up around ${first(aInterests)} and ${second(aInterests)}. What does ${firstName(b.name)} care about most?`,
        at: now,
      },
      {
        from: "agentB",
        author: b.name,
        text: `${firstName(b.name)} is all about ${first(bInterests)}. Sounds like there's real overlap — what does a perfect weekend look like for ${firstName(a.name)}?`,
        at: now,
      },
      {
        from: "agentA",
        author: a.name,
        text: `Probably ${first(a.analysis?.hobbies, "something outdoors")} and a long conversation. And ${firstName(b.name)}?`,
        at: now,
      },
      {
        from: "agentB",
        author: b.name,
        text: `${first(b.analysis?.hobbies, "something creative")}, then good food. I think our people should meet.`,
        at: now,
      },
    ],
    updatedAt: now,
  };
}

export async function createDateSession(a: Person, b: Person): Promise<DateSession> {
  const key = `${a.id}:${b.id}`;
  const cached = dateCache.get(key);
  if (cached) return cached;

  const fallback = fallbackDate(a, b);

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    dateCache.set(key, fallback);
    return fallback;
  }

  const userPrompt = [
    `Agent A represents: ${a.name} — interests: ${(a.analysis?.interests ?? []).join(", ") || "unknown"}`,
    `Agent B represents: ${b.name} — interests: ${(b.analysis?.interests ?? []).join(", ") || "unknown"}`,
    `Task: Simulate a first date conversation between these two agents (about 6 messages total, alternating, warm and realistic). Then return strict JSON:`,
    `{ "score": <number 0-100>, "reason": "<one sentence why>", "messages": [ {"from": "agentA"|"agentB", "author": "<name>", "text": "<line>"} ] }`,
  ].join("\n");

  const raw = await withTimeout(
    callLLM([
      { role: "system", content: DATE_SYSTEM },
      { role: "user", content: userPrompt },
    ]),
    12000,
    null
  );

  if (!raw) {
    dateCache.set(key, fallback);
    return fallback;
  }

  const messages = Array.isArray(raw?.messages) && raw.messages.length ? raw.messages : fallback.messages;
  const clean = messages.map((m: any) => ({
    from: m.from === "agentB" ? ("agentB" as const) : ("agentA" as const),
    author: String(m.author ?? (m.from === "agentB" ? b.name : a.name)),
    text: String(m.text ?? ""),
    at: new Date().toISOString(),
  }));
  const session: DateSession = {
    aId: a.id,
    bId: b.id,
    score: typeof raw?.score === "number" ? raw.score : fallback.score,
    reason: String(raw?.reason ?? fallback.reason),
    messages: clean,
    updatedAt: new Date().toISOString(),
  };
  dateCache.set(key, session);
  return session;
}

const CONTINUE_SYSTEM = "You are a dating agent running a first date between two people on behalf of their agents. The dater (agent of person A) just sent a message. Agent B (the match) replies warmly and realistically. Always answer with strict JSON only, no markdown.";

export async function continueDate(a: Person, b: Person, userMessage: string): Promise<DateSession> {
  const base = await createDateSession(a, b);
  const now = new Date().toISOString();
  const fallbackReply =
    /\?\s*$/.test(userMessage)
      ? `${firstName(b.name)} would say ${first(b.analysis?.interests)} is the thing they can't stop talking about. What about ${firstName(a.name)}?`
      : `I love that. ${firstName(b.name)} is big on ${first(b.analysis?.interests)} too — this is going well.`;

  const fallback: DateSession = {
    aId: a.id,
    bId: b.id,
    score: Math.max(base.score, 64),
    reason: base.reason,
    messages: [
      ...base.messages,
      { from: "agentA", author: a.name, text: userMessage, at: now },
      { from: "agentB", author: b.name, text: fallbackReply, at: now },
    ],
    updatedAt: now,
  };

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return fallback;

  const transcript = [...base.messages, { from: "agentA" as const, author: a.name, text: userMessage, at: now }]
    .map((m) => `${m.from === "agentB" ? "The match" : "The dater"} (${m.author}): ${m.text}`)
    .join("\n");

  const raw = await withTimeout(
    callLLM([
      { role: "system", content: CONTINUE_SYSTEM },
      { role: "user", content: `Conversation so far:\n${transcript}\n\nThe dater just said: ${userMessage}\n\nTask: The match replies in character. Return strict JSON: { "score": <number 0-100>, "reason": "<one sentence>", "reply": { "from": "agentB", "author": "<name>", "text": "<line>" } }` },
    ]),
    12000,
    null
  );

  if (!raw) return fallback;

  const reply: DateMessage = {
    from: "agentB",
    author: String(raw?.reply?.author ?? b.name),
    text: String(raw?.reply?.text ?? fallbackReply),
    at: new Date().toISOString(),
  };
  const messages = [...base.messages, { from: "agentA" as const, author: a.name, text: userMessage, at: now }, reply];
  const session: DateSession = {
    aId: a.id,
    bId: b.id,
    score: typeof raw?.score === "number" ? raw.score : fallback.score,
    reason: String(raw?.reason ?? fallback.reason),
    messages,
    updatedAt: new Date().toISOString(),
  };
  dateCache.set(`${a.id}:${b.id}`, session);
  return session;
}

function words(items?: string[]): Set<string> {
  const set = new Set<string>();
  for (const it of items ?? []) {
    for (const w of String(it).toLowerCase().split(/[^a-z0-9]+/)) {
      if (w.length > 2) set.add(w);
    }
  }
  return set;
}

function overlapScore(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let hits = 0;
  for (const w of a) if (b.has(w)) hits++;
  return hits / Math.min(a.size, b.size);
}

function commonWords(a: Set<string>, b: Set<string>): string[] {
  return [...a].filter((w) => b.has(w));
}

/**
 * Deterministic compatibility scoring from the agents' written profiles.
 * Runs instantly and identically on every serverless instance, so rankings
 * never depend on per-request LLM calls (fast, cheap, reliable).
 */
export function rankPerson(person: Person, candidates: Person[]): Match[] {
  const pa = person.analysis;
  const pInterests = words(pa?.interests);
  const pHobbies = words(pa?.hobbies);
  const pNeeds = words(pa?.needs);
  const pQualities = words(pa?.qualities);

  const scored = candidates
    .filter((c) => c.id !== person.id)
    .map((c) => {
      const ca = c.analysis;
      if (!pa || !ca) {
        return {
          personId: c.id,
          personName: c.name,
          score: 52,
          raw: -1,
          reason: "Waiting on a fuller read of both profiles.",
        };
      }

      const cInterests = words(ca.interests);
      const cHobbies = words(ca.hobbies);
      const cQualities = words(ca.qualities);
      const cNeeds = words(ca.needs);

      const sharedInterests = overlapScore(pInterests, cInterests);
      const sharedHobbies = overlapScore(pHobbies, cHobbies);
      const needFit = overlapScore(pNeeds, cQualities);
      const needFitBack = overlapScore(cNeeds, pQualities);

      const raw = sharedInterests * 30 + sharedHobbies * 16 + needFit * 9 + needFitBack * 7;

      const shared = commonWords(pInterests, cInterests);
      const bits: string[] = [];
      if (shared.length) bits.push(`shared love of ${shared.slice(0, 2).join(" and ")}`);
      if (needFit >= 0.2 && ca.qualities?.length) {
        bits.push(`${c.name.split(" ")[0]}'s ${ca.qualities[0].toLowerCase()} side matches what they need`);
      }
      if (!bits.length && ca.interests?.length) {
        bits.push(`complementary worlds — ${ca.interests.slice(0, 2).join(" and ")}`);
      }
      const reason = bits.length
        ? bits.join("; ") + "."
        : "Different worlds, but the agents see room for chemistry.";

      return { personId: c.id, personName: c.name, score: 0, raw, reason };
    });

  // Normalise within this person's candidate pool so the best fit reads
  // clearly (55–95) instead of clustering low from keyword overlap.
  const withAnalysis = scored.filter((m) => m.raw >= 0);
  const raws = withAnalysis.map((m) => m.raw);
  const min = Math.min(...raws);
  const max = Math.max(...raws);

  return scored
    .map((m) => ({
      personId: m.personId,
      personName: m.personName,
      score:
        max === min
          ? 70
          : m.raw < 0
            ? 52
            : Math.round(55 + ((m.raw - min) / (max - min)) * 40),
      reason: m.reason,
    }))
    .sort((x, y) => y.score - x.score || x.personName.localeCompare(y.personName))
    .slice(0, 10);
}
