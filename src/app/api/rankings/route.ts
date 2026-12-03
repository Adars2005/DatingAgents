import { NextResponse } from "next/server";
import { rankPerson } from "@/lib/llm";
import { getAllPeople, getPerson } from "@/lib/store";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const personId = url.searchParams.get("personId") ?? "";
  const all = getAllPeople();
  const person = getPerson(personId);
  if (!person) return NextResponse.json({ error: "person not found" }, { status: 404 });
  const matches = await rankPerson(person, all);
  return NextResponse.json({ personId: person.id, matches });
}
