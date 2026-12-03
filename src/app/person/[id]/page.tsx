import Link from "next/link";
import { allPeople, findPerson } from "@/lib/session";
import { rankPerson } from "@/lib/llm";
import Avatar from "@/components/Avatar";
import type { ProfileAnalysis } from "@/lib/types";

export const instant = false;

function Section({ title, items }: { title: string; items: string[] }) {
  if (!items || items.length === 0) {
    return <p className="text-sm text-zinc-500">Not enough signal yet.</p>;
  }
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((it, i) => (
        <li key={i} className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs text-zinc-200">
          {it}
        </li>
      ))}
    </ul>
  );
}

export default async function PersonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const person = await findPerson(id);
  if (!person) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
        <div className="text-5xl">💔</div>
        <h1 className="mt-6 text-2xl font-bold tracking-tight">We couldn&apos;t find that profile</h1>
        <p className="mt-3 text-sm text-zinc-400">
          Profiles you add live in this browser session. Add the person again on the home
          page, or explore the 25-person demo.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            href="/#add-person"
            className="rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-600 to-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
          >
            Add a person
          </Link>
          <Link
            href="/rankings"
            className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold text-zinc-200 transition hover:border-fuchsia-400/50 hover:text-white"
          >
            See the rankings
          </Link>
        </div>
      </div>
    );
  }

  const matches = rankPerson(person, await allPeople());
  const top = matches[0];

  const a: ProfileAnalysis | undefined = person.analysis;

  return (
    <div className="mx-auto max-w-5xl px-4 pb-24 pt-10 sm:px-6">
      <Link href="/rankings" className="text-sm text-zinc-400 transition hover:text-fuchsia-300">
        ← Back to rankings
      </Link>

      <div className="mt-8 flex flex-col gap-8 sm:flex-row sm:items-start">
        <Avatar name={person.name} hue={person.hue} size={140} />
        <div className="flex-1">
          <h1 className="text-4xl font-bold tracking-tight">{person.name}</h1>
          {person.headline ? <p className="mt-2 text-zinc-300">{person.headline}</p> : null}
          {person.location ? <p className="mt-1 text-sm text-zinc-500">{person.location}</p> : null}

          <div className="mt-6 flex flex-wrap gap-3">
            {person.linkedinUrl ? (
              <a
                href={person.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-200 transition hover:border-fuchsia-400/60 hover:text-white"
              >
                LinkedIn ↗
              </a>
            ) : null}
            {person.instagramUrl ? (
              <a
                href={person.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-200 transition hover:border-fuchsia-400/60 hover:text-white"
              >
                Instagram ↗
              </a>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mt-12 grid gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-6">
          <h2 className="text-lg font-semibold">Agent&apos;s read</h2>
          {a?.summary ? <p className="mt-3 text-sm leading-relaxed text-zinc-300">{a.summary}</p> : null}
          <div className="mt-6 grid gap-5">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-fuchsia-300">Needs</h3>
              <Section title="Needs" items={a?.needs ?? []} />
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-fuchsia-300">Hobbies</h3>
              <Section title="Hobbies" items={a?.hobbies ?? []} />
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-fuchsia-300">Interests</h3>
              <Section title="Interests" items={a?.interests ?? []} />
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-fuchsia-300">Qualities</h3>
              <Section title="Qualities" items={a?.qualities ?? []} />
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-300">Dealbreakers</h3>
              <Section title="Dealbreakers" items={a?.dealbreakers ?? []} />
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-6">
          <h2 className="text-lg font-semibold">Best fit</h2>
          {top ? (
            <div className="mt-4 rounded-2xl border border-fuchsia-500/30 bg-gradient-to-br from-fuchsia-950/40 to-violet-950/40 p-5">
              <div className="text-xs uppercase tracking-wider text-fuchsia-300">Top match</div>
              <div className="mt-2 text-xl font-semibold">{top.personName}</div>
              <div className="mt-2 text-sm text-zinc-300">{top.reason}</div>
              <div className="mt-4">
                <span className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3 py-1 text-xs font-semibold text-white">
                  Fit {(top.score / 10).toFixed(1)} / 10
                </span>
              </div>
              <Link
                href={`/date/${person.id}?with=${top.personId}`}
                className="mt-6 inline-flex rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-600 to-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Start a date →
              </Link>
            </div>
          ) : (
            <p className="mt-4 text-sm text-zinc-400">No matches yet — run the demo to populate rankings.</p>
          )}
        </section>
      </div>
    </div>
  );
}
