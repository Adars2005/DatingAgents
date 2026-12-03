import type { Person } from "./types";
import demoData from "./demoData.json";

const people = new Map<string, Person>();

export function getAllPeople(): Person[] {
  if (people.size === 0) {
    for (const p of demoData as unknown as Person[]) people.set(p.id, p);
  }
  return Array.from(people.values());
}

export function getPerson(id: string): Person | undefined {
  if (!people.size) {
    for (const p of demoData as unknown as Person[]) people.set(p.id, p);
  }
  return people.get(id);
}

export function savePerson(p: Person): void {
  people.set(p.id, { ...p, analyzed: true });
}

export function resetDemo(): void {
  people.clear();
}
