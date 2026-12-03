import type { Person } from "./types";
import demoData from "./demoData.json";

const people = new Map<string, Person>();

/**
 * Always make sure the persisted 25-person demo is in memory before any read
 * or write. Without this, adding a person first would create a non-empty map
 * and the demo data would never be seeded, so rankings would only compare the
 * added people against each other.
 */
function ensureSeed(): void {
  if (people.size === 0) {
    for (const p of demoData as unknown as Person[]) people.set(p.id, p);
  }
}

export function getAllPeople(): Person[] {
  ensureSeed();
  return Array.from(people.values());
}

export function getPerson(id: string): Person | undefined {
  ensureSeed();
  return people.get(id);
}

export function savePerson(p: Person): void {
  ensureSeed();
  people.set(p.id, { ...p, analyzed: true });
}

export function resetDemo(): void {
  people.clear();
}
