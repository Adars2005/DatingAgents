import { NextResponse } from "next/server";
import { createDateSession } from "@/lib/llm";
import { getPerson } from "@/lib/store";
import type { DateSession } from "@/lib/types";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const aId = String(body.aId ?? "");
  const bId = String(body.bId ?? "");
  const message = body.message ? String(body.message) : undefined;

  const a = getPerson(aId);
  const b = getPerson(bId);
  if (!a || !b) return NextResponse.json({ error: "person not found" }, { status: 404 });

  let session: DateSession = await createDateSession(a, b);

  if (message) {
    const last = session.messages[session.messages.length - 1];
    session.messages.push({ from: "agentA", author: a.name, text: message, at: new Date().toISOString() });
    const updated = await createDateSession(a, b);
    // agent B replies to the new message
    const reply = updated.messages.find((m) => m.from === "agentB");
    if (reply) session.messages.push(reply);
    session = { ...updated, messages: session.messages };
    session.updatedAt = new Date().toISOString();
  }

  return NextResponse.json({ session });
}
