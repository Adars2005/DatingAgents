import { NextResponse } from "next/server";
import { getAllPeople } from "@/lib/store";

export async function GET() {
  return NextResponse.json({ people: getAllPeople() });
}
