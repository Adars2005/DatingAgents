import { NextResponse } from "next/server";
import { analyzePerson } from "@/lib/llm";
import { savePerson, resetDemo } from "@/lib/store";
import { seedPeople } from "@/lib/seed";
import type { Person } from "@/lib/types";

export async function POST() {
  resetDemo();
  const created: Person[] = [];
  for (const seed of seedPeople) {
    const person: Person = {
      ...seed,
      analyzed: false,
      createdAt: new Date().toISOString(),
    };
    const analysis = await analyzePerson(person);
    person.analysis = analysis;
    person.analyzed = true;
    savePerson(person);
    created.push(person);
  }
  return NextResponse.json({ people: created });
}
