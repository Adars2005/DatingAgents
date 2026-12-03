import type { Person } from "./types";
import { seedPeople } from "./seed";

const people = new Map<string, Person>();

export function getAllPeople(): Person[] {
  if (people.size === 0) {
    for (const p of seedPeople) people.set(p.id, { ...p, analyzed: false });
  }
  return Array.from(people.values());
}

export function getPerson(id: string): Person | undefined {
  if (!people.size) {
    for (const p of seedPeople) people.set(p.id, { ...p, analyzed: false });
  }
  return people.get(id);
}

export function savePerson(p: Person): void {
  people.set(p.id, { ...p, analyzed: true });
}

export function resetDemo(): void {
  people.clear();
}
