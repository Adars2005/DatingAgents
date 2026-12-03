import type { DateMessage, DateSession, Match, Person, ProfileAnalysis } from "./types";
import { isJunkItem, isMeaningfulSource, meaningfulWords } from "./text";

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

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seeded(seed: string): () => number {
  let s = hashString(seed) || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

function pickN<T>(pool: T[], n: number, rnd: () => number): T[] {
  const copy = [...pool];
  const out: T[] = [];
  while (out.length < n && copy.length) {
    out.push(copy.splice(Math.floor(rnd() * copy.length), 1)[0]);
  }
  return out;
}

function unique<T>(arr: T[]): T[] {
  return [...new Set(arr)];
}

function keywords(text: string, limit = 8, exclude: Set<string> = new Set()): string[] {
  return unique(meaningfulWords(text).filter((w) => !exclude.has(w))).slice(0, limit);
}

const NEED_POOL = [
  "good conversation",
  "emotional availability",
  "shared curiosity",
  "consistency",
  "someone who supports their ambitions",
  "playfulness",
  "honesty",
  "space to recharge",
  "someone who plans real dates",
  "warmth",
  "mutual respect",
  "a sense of adventure",
];

const HOBBY_POOL = [
  "trying new restaurants",
  "travel",
  "staying active",
  "live music",
  "cooking",
  "film nights",
  "hiking",
  "reading",
  "photography",
  "coffee walks",
  "art galleries",
  "beach days",
];

const INTEREST_POOL = [
  "food",
  "travel",
  "music",
  "culture",
  "fitness",
  "design",
  "technology",
  "nature",
  "sports",
  "film",
  "books",
  "fashion",
  "art",
  "entrepreneurship",
];

const QUALITY_POOL = [
  "curious",
  "warm",
  "driven",
  "funny",
  "loyal",
  "adventurous",
  "thoughtful",
  "grounded",
  "ambitious",
  "easygoing",
  "creative",
  "kind",
];

const DEALBREAKER_POOL = [
  "poor communication",
  "dishonesty",
  "flakiness",
  "disrespect",
  "closed-mindedness",
];

function fallbackAnalysis(p: Person): ProfileAnalysis {
  // Only trust text that looks like a real bio. Login walls get ignored.
  const li = isMeaningfulSource(p.linkedinText) ? p.linkedinText! : "";
  const ig = isMeaningfulSource(p.instagramText) ? p.instagramText! : "";
  const sourceText = `${li} ${ig}`.trim();

  const nameWords = new Set(p.name.toLowerCase().split(/\s+/).filter(Boolean));
  const headlineWords = keywords(p.headline ?? "", 3, nameWords);
  const textWords = keywords(sourceText, 8, nameWords);
  const rnd = seeded(`${p.name}|${p.location ?? ""}|${p.headline ?? ""}`);

  const interests = unique([...headlineWords, ...textWords, ...pickN(INTEREST_POOL, 3, rnd)]).slice(0, 5);
  const hobbies = unique(pickN(HOBBY_POOL, 5, rnd)).slice(0, 5);
  const needs = pickN(NEED_POOL, 4, rnd);
  const qualities = pickN(QUALITY_POOL, 4, rnd);
  const dealbreakers = pickN(DEALBREAKER_POOL, 3, rnd);

  const base = `${p.name}${p.headline ? ` — ${p.headline}` : ""}${
    p.location ? `, ${p.location}` : ""
  }`;
  const summary = sourceText
    ? `${base}. From their public LinkedIn and Instagram signals, the agent reads someone drawn to ${interests
        .slice(0, 3)
        .join(", ")} and looking for ${needs[0]} and ${needs[1]}.`
    : `${base}. Public profile text wasn't available, so the agent built this read from their name and headline: ${qualities
        .slice(0, 3)
        .join(", ")} — and looking for ${needs[0]} with ${needs[1]}.`;

  return { summary, needs, hobbies, interests, qualities, dealbreakers };
}

/**
 * Older saved profiles (e.g. from before login-wall filtering) can contain
 * junk signals like ["instagram"]. Repair them deterministically on read so
 * the site self-heals without needing a re-analysis.
 */
export function repairAnalysis(p: Person): ProfileAnalysis {
  const a = p.analysis;
  if (!a) return fallbackAnalysis(p);
  const items = [...(a.needs ?? []), ...(a.hobbies ?? []), ...(a.interests ?? []), ...(a.qualities ?? [])];
  const good = items.filter((x) => !isJunkItem(x, p.name));
  if (good.length >= 6 && a.summary && !/appears interested in\s+(instagram|linkedin)/i.test(a.summary)) {
    return a;
  }
  return fallbackAnalysis(p);
}

export async function analyzePerson(p: Person): Promise<ProfileAnalysis> {
  const fallback = fallbackAnalysis(p);
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return fallback;

  const li = isMeaningfulSource(p.linkedinText) ? p.linkedinText! : "";
  const ig = isMeaningfulSource(p.instagramText) ? p.instagramText! : "";
  const hasText = Boolean(li || ig);

  const userPrompt = [
    `Full name: ${p.name}`,
    `Headline: ${p.headline ?? ""}`,
    `Location: ${p.location ?? ""}`,
    `LinkedIn: ${p.linkedinUrl ?? "n/a"}`,
    `LinkedIn public text: ${li || "n/a (not available)"}`,
    `Instagram: ${p.instagramUrl ?? "n/a"}`,
    `Instagram public text: ${ig || "n/a (not available)"}`,
    hasText
      ? `Task: Analyze this person as a dating agent would, using ONLY the public LinkedIn and Instagram text above.`
      : `Task: The public pages could not be read. Infer a cautious, plausible dating profile from the name, headline and location only. Do not mention Instagram or LinkedIn.`,
    `Never output "instagram" or "linkedin" as a need, hobby, interest, quality or dealbreaker.`,
    `Return strict JSON with keys: summary (string), needs (string[]), hobbies (string[]), interests (string[]), qualities (string[]), dealbreakers (string[]).`,
  ].join("\n");

  const raw = await callLLM([
    { role: "system", content: "You are a warm, expert dating agent. You analyze people from their public LinkedIn and Instagram profiles. If the text is unavailable, infer carefully from the name and headline. Always answer with strict JSON only, no markdown." },
    { role: "user", content: userPrompt },
  ]);

  if (!raw) return fallback;

  const cleanList = (v: any, fb: string[]) => {
    const items = asArray(v, []).filter((x) => !isJunkItem(x, p.name)).slice(0, 6);
    return items.length >= 2 ? items : fb;
  };
  const rawSummary = asString(raw.summary, fallback.summary);
  const summary = /appears interested in\s+(instagram|linkedin)/i.test(rawSummary)
    ? fallback.summary
    : rawSummary;

  const result: ProfileAnalysis = {
    summary,
    needs: cleanList(raw.needs, fallback.needs),
    hobbies: cleanList(raw.hobbies, fallback.hobbies),
    interests: cleanList(raw.interests, fallback.interests),
    qualities: cleanList(raw.qualities, fallback.qualities),
    dealbreakers: cleanList(raw.dealbreakers, fallback.dealbreakers),
  };
  const total =
    result.needs.length + result.hobbies.length + result.interests.length + result.qualities.length;
  return total >= 6 ? result : fallback;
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

function cleanSignals(arr?: string[], personName = ""): string[] {
  return (arr ?? []).filter((x) => !isJunkItem(x, personName)).map((x) => x.toLowerCase());
}

function first(arr?: string[], fallback = "good conversation", personName = ""): string {
  return cleanSignals(arr, personName)[0] ?? fallback;
}

function second(arr?: string[], fallback = "the little things", personName = ""): string {
  return cleanSignals(arr, personName)[1] ?? fallback;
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
  const rnd = seeded(`${a.id}:${b.id}`);
  const choose = <T,>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)];
  const fnA = firstName(a.name);
  const fnB = firstName(b.name);
  const aInt1 = first(aInterests, "good conversation", a.name);
  const aInt2 = second(aInterests, "the little things", a.name);
  const bInt1 = first(bInterests, "good conversation", b.name);
  const bInt2 = second(bInterests, "the little things", b.name);
  const aHobby1 = first(a.analysis?.hobbies, "something outdoors", a.name);
  const aHobby2 = second(a.analysis?.hobbies, "a slow morning", a.name);
  const bHobby1 = first(b.analysis?.hobbies, "something creative", b.name);
  const bHobby2 = second(b.analysis?.hobbies, "good food", b.name);
  const aNeed = first(a.analysis?.needs, "good communication", a.name);

  const intro = choose([
    `Hi — I'm ${fnA}'s agent. ${fnA} lights up around ${aInt1} and ${aInt2}. What does ${fnB} care about most?`,
    `Hey, I represent ${fnA}. ${fnA} is happiest around ${aInt1}. Before we go further — what matters most to ${fnB}?`,
    `Hi from ${fnA}'s agent. ${fnA} is big on ${aInt1} and ${aInt2}. What's ${fnB}'s idea of a good time?`,
  ]);
  const bReply = choose([
    `${fnB} is all about ${bInt1}. Sounds like there's real overlap — what does a perfect weekend look like for ${fnA}?`,
    `${fnB} would say ${bInt1} first. I like this already. What does ${fnA} do to unwind?`,
    `${fnB} cares about ${bInt1} and ${bInt2}. That feels compatible. How does ${fnA} spend a free weekend?`,
  ]);
  const aWeekend = choose([
    `Probably ${aHobby1} and a long conversation. And ${fnB}?`,
    `${aHobby1}, usually — plus ${aHobby2} if there's time. What about ${fnB}?`,
    `A slow morning, then ${aHobby1}. ${fnB} sounds like they'd keep up. What's their version?`,
  ]);
  const bWeekend = choose([
    `${bHobby1}, then good food. I think our people should meet.`,
    `${bHobby1} and ${bHobby2}. Honestly, this feels promising.`,
    `${bHobby2}, and ${bHobby1} when the weather's good. I'd set them up.`,
  ]);
  const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  const aNeedMsg = choose([
    `Agreed. ${fnA} keeps asking for ${aNeed} — and ${fnB} seems to have it.`,
    `I'm in. ${cap(aNeed)} is the thing ${fnA} won't compromise on, and this reads well.`,
    `Same page. ${fnA} wants ${aNeed}; ${fnB} gives that impression.`,
  ]);
  const bClose = choose([
    `Then let's exchange numbers and let them take it from there.`,
    `Perfect. I'll send ${fnB} your way — they can plan the first one.`,
    `Deal. I think this one's worth a real date.`,
  ]);

  return {
    aId: a.id,
    bId: b.id,
    score,
    reason,
    messages: [
      { from: "agentA", author: a.name, text: intro, at: now },
      { from: "agentB", author: b.name, text: bReply, at: now },
      { from: "agentA", author: a.name, text: aWeekend, at: now },
      { from: "agentB", author: b.name, text: bWeekend, at: now },
      { from: "agentA", author: a.name, text: aNeedMsg, at: now },
      { from: "agentB", author: b.name, text: bClose, at: now },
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
      ? `${firstName(b.name)} would say ${first(b.analysis?.interests, "good conversation", b.name)} is the thing they can't stop talking about. What about ${firstName(a.name)}?`
      : `I love that. ${firstName(b.name)} is big on ${first(b.analysis?.interests, "good conversation", b.name)} too — this is going well.`;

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
    for (const w of meaningfulWords(String(it))) set.add(w);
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
  const degenerate = raws.length > 0 && max === min;

  const ranked = scored
    .map((m) => {
      const pairHash = hashString(`${person.id}:${m.personId}`);
      const spark = pairHash % 5;
      const base =
        m.raw < 0
          ? 52
          : degenerate
            ? 58 + (pairHash % 25)
            : Math.round(55 + ((m.raw - min) / (max - min)) * 40);
      return {
        personId: m.personId,
        personName: m.personName,
        score: Math.min(98, base + (m.raw < 0 ? 0 : spark)),
        reason: m.reason,
      };
    })
    .sort(
      (x, y) =>
        y.score - x.score ||
        hashString(`${person.id}:${x.personId}`) - hashString(`${person.id}:${y.personId}`)
    )
    .slice(0, 10);

  // Keep displayed scores unique in a tie-run so the ranking reads clearly.
  for (let i = 1; i < ranked.length; i++) {
    if (ranked[i].score >= ranked[i - 1].score) ranked[i].score = Math.max(40, ranked[i - 1].score - 1);
  }
  return ranked;
}
