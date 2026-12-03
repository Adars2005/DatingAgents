import Link from "next/link";
import { getAllPeople, getPerson } from "@/lib/store";
import { rankPerson } from "@/lib/llm";
import Avatar from "@/components/Avatar";

export default async function RankingsPage() {
  const people = getAllPeople();
  const analyzed = people.filter((p) => p.analyzed && p.analysis);

  const entries = await Promise.all(
    analyzed.map(async (p) => ({ person: p, matches: await rankPerson(p, people) }))
  );

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">Rankings</h1>
      <p className="mt-2 text-sm text-zinc-400">
        For every person, the agents ranked who fits them best.
      </p>

      <div className="mt-8 grid gap-4">
        {entries.map(({ person, matches }) => (
          <div key={person.id} className="rounded-3xl border border-white/10 bg-white/[0.04] p-6">
            <div className="flex items-center gap-4">
              <Avatar name={person.name} hue={person.hue} size={56} />
              <div>
                <div className="text-lg font-semibold">{person.name}</div>
                <div className="text-xs text-zinc-500">Their ranking, best fit first</div>
              </div>
            </div>
            <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {matches.slice(0, 5).map((m, i) => (
                <div key={m.personId} className="rounded-2xl border border-white/10 bg-black/30 p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-fuchsia-300">#{i + 1}</span>
                      <span className="text-sm font-medium">{m.personName}</span>
                    </div>
                    <span className="text-xs font-semibold text-zinc-200">{(m.score / 10).toFixed(1)}/10</span>
                  </div>
                  <p className="mt-2 text-xs text-zinc-400">{m.reason}</p>
                  <Link
                    href={`/date/${person.id}?with=${m.personId}`}
                    className="mt-3 inline-block text-xs font-semibold text-fuchsia-300 hover:text-fuchsia-200"
                  >
                    See their date →
                  </Link>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
