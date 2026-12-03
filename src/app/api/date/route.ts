import { NextResponse } from "next/server";
import { continueDate, createDateSession } from "@/lib/llm";
import { findPerson } from "@/lib/session";
import type { DateSession, Person } from "@/lib/types";

export const maxDuration = 60;

function asPerson(v: unknown): Person | undefined {
  if (!v || typeof v !== "object") return undefined;
  const p = v as Person;
  if (typeof p.id !== "string" || typeof p.name !== "string") return undefined;
  return {
    id: p.id,
    name: p.name,
    headline: typeof p.headline === "string" ? p.headline : "",
    location: typeof p.location === "string" ? p.location : "",
    hue: typeof p.hue === "number" ? p.hue : 300,
    linkedinUrl: p.linkedinUrl,
    instagramUrl: p.instagramUrl,
    linkedinText: p.linkedinText,
    instagramText: p.instagramText,
    analyzed: Boolean(p.analyzed),
    analysis: p.analysis,
    createdAt: p.createdAt ?? new Date().toISOString(),
  };
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const aId = String(body.aId ?? "");
  const bId = String(body.bId ?? "");
  const message = body.message ? String(body.message) : undefined;

  // Cookies are the primary lookup, but serverless POST handlers can be
  // inconsistent about request cookies, so the client also sends the full
  // person objects as a fallback.
  const a = (await findPerson(aId)) ?? asPerson(body.personA);
  const b = (await findPerson(bId)) ?? asPerson(body.personB);
  if (!a || !b) return NextResponse.json({ error: "person not found" }, { status: 404 });

  let session: DateSession;
  if (message) {
    session = await continueDate(a, b, message);
  } else {
    session = await createDateSession(a, b);
  }

  return NextResponse.json({ session });
}
