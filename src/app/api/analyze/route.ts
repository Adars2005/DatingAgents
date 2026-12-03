import { NextResponse } from "next/server";
import { analyzePerson } from "@/lib/llm";
import { savePerson } from "@/lib/store";
import { rememberPerson } from "@/lib/session";
import type { Person } from "@/lib/types";

export const maxDuration = 60;

function slugify(s: string) {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "person"
  );
}

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const name = String(body.name ?? "").trim();
  if (!name) return NextResponse.json({ error: "name is required" }, { status: 400 });

  const person: Person = {
    id: slugify(name) + "-" + Math.abs(hash(name)).toString(36),
    name,
    headline: String(body.headline ?? ""),
    location: String(body.location ?? ""),
    hue: Math.floor(Math.random() * 360),
    linkedinUrl: body.linkedinUrl ? String(body.linkedinUrl) : undefined,
    instagramUrl: body.instagramUrl ? String(body.instagramUrl) : undefined,
    linkedinText: body.linkedinText ? String(body.linkedinText) : undefined,
    instagramText: body.instagramText ? String(body.instagramText) : undefined,
    analyzed: false,
    createdAt: new Date().toISOString(),
  };

  const analysis = await analyzePerson(person);
  person.analysis = analysis;
  person.analyzed = true;
  savePerson(person);

  const res = NextResponse.json({ person });
  return rememberPerson(res, person);
}
