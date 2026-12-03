import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import type { Person } from "./types";
import { getAllPeople, getPerson } from "./store";
import { repairAnalysis } from "./llm";

/**
 * People added through the form are kept in a cookie as well as in memory.
 * On Vercel every route runs in its own serverless function, so in-memory
 * state does not travel between /api/analyze and /person/[id]. The cookie
 * carries the analyzed profile across those function boundaries (and across
 * cold starts), which is what makes the "paste your own links" flow work.
 */
export const PROFILES_COOKIE = "da_added_profiles";
const MAX_COOKIE_BYTES = 3800;

function slim(p: Person, level = 0): Person {
  const analysis = p.analysis
    ? {
        summary: p.analysis.summary.slice(0, level > 0 ? 180 : 360),
        needs: p.analysis.needs.slice(0, level > 0 ? 3 : 6),
        hobbies: p.analysis.hobbies.slice(0, level > 0 ? 3 : 6),
        interests: p.analysis.interests.slice(0, level > 0 ? 3 : 6),
        qualities: p.analysis.qualities.slice(0, level > 0 ? 3 : 6),
        dealbreakers: p.analysis.dealbreakers.slice(0, 3),
      }
    : undefined;

  return {
    id: p.id,
    name: p.name,
    headline: (p.headline ?? "").slice(0, 120),
    location: (p.location ?? "").slice(0, 80),
    hue: p.hue,
    linkedinUrl: p.linkedinUrl,
    instagramUrl: p.instagramUrl,
    analyzed: p.analyzed,
    analysis,
    createdAt: p.createdAt,
  };
}

function byteLength(s: string): number {
  return new TextEncoder().encode(s).length;
}

function encode(list: Person[]): string {
  for (const level of [0, 1, 2]) {
    const json = JSON.stringify(list.map((p) => slim(p, level)));
    if (byteLength(json) <= MAX_COOKIE_BYTES) return json;
  }
  return JSON.stringify(list.slice(0, 1).map((p) => slim(p, 2)));
}

export async function cookiePeople(): Promise<Person[]> {
  try {
    const store = await cookies();
    const raw = store.get(PROFILES_COOKIE)?.value;
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return (arr as Person[])
      .filter((p) => p && typeof p.id === "string" && typeof p.name === "string")
      .map((p) => ({ ...p, analysis: repairAnalysis(p) }));
  } catch {
    return [];
  }
}

/** Demo store people plus anyone added in this browser session. */
export async function allPeople(): Promise<Person[]> {
  const base = getAllPeople();
  const extra = (await cookiePeople()).filter((c) => !base.some((b) => b.id === c.id));
  return [...base, ...extra];
}

export async function findPerson(id: string): Promise<Person | undefined> {
  if (!id) return undefined;
  return getPerson(id) ?? (await cookiePeople()).find((p) => p.id === id);
}

/** Persist a freshly analyzed person onto the outgoing response. */
export async function rememberPerson(res: NextResponse, person: Person): Promise<NextResponse> {
  const existing = await cookiePeople();
  const next = [slim(person, 0), ...existing.filter((p) => p.id !== person.id)];
  res.cookies.set(PROFILES_COOKIE, encode(next), {
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    sameSite: "lax",
  });
  return res;
}
