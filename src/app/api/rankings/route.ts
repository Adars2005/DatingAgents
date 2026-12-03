import { NextResponse } from "next/server";
import { rankPerson } from "@/lib/llm";
import { allPeople, findPerson } from "@/lib/session";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const personId = url.searchParams.get("personId") ?? "";
  const all = await allPeople();
  const person = await findPerson(personId);
  if (!person) return NextResponse.json({ error: "person not found" }, { status: 404 });
  const matches = rankPerson(person, all);
  return NextResponse.json({ personId: person.id, matches });
}
