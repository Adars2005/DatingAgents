import { NextResponse } from "next/server";
import { continueDate, createDateSession } from "@/lib/llm";
import { findPerson } from "@/lib/session";
import type { DateSession } from "@/lib/types";

export const maxDuration = 60;

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const aId = String(body.aId ?? "");
  const bId = String(body.bId ?? "");
  const message = body.message ? String(body.message) : undefined;

  const a = await findPerson(aId);
  const b = await findPerson(bId);
  if (!a || !b) return NextResponse.json({ error: "person not found" }, { status: 404 });

  let session: DateSession;
  if (message) {
    session = await continueDate(a, b, message);
  } else {
    session = await createDateSession(a, b);
  }

  return NextResponse.json({ session });
}
