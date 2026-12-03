import { NextResponse } from "next/server";
import { getAllPeople, resetDemo } from "@/lib/store";

/**
 * The demo is pre-run: every one of the 25 seed people already has a stored
 * agent analysis in src/lib/demoData.json. Resetting simply reloads that
 * snapshot, so the demo is instant and never times out on serverless.
 */
export async function POST() {
  resetDemo();
  const people = getAllPeople();
  return NextResponse.json({ people });
}
