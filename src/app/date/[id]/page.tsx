import { notFound } from "next/navigation";
import { createDateSession } from "@/lib/llm";
import { getPerson } from "@/lib/store";
import Avatar from "@/components/Avatar";
import DateChat from "./DateChat";
import type { DateSession } from "@/lib/types";

export const instant = false;

export default async function DatePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ with?: string | string[] }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const withId = Array.isArray(sp.with) ? sp.with[0] : sp.with;
  const otherId = withId ?? "";

  const a = getPerson(id);
  const b = getPerson(otherId);
  if (!a || !b) notFound();

  const session: DateSession = await createDateSession(a, b);

  const bubbles = session.messages
    .filter((m) => m.from !== "system")
    .map((m) => (
      <div
        key={m.at + m.text}
        className={`flex items-end gap-3 ${m.from === "agentB" ? "" : "justify-end"}`}
      >
        {m.from === "agentA" ? <Avatar name={a.name} hue={a.hue} size={40} /> : <Avatar name={b.name} hue={b.hue} size={40} />}
        <div
          className={`max-w-[75%] rounded-3xl px-4 py-3 text-sm ${
            m.from === "agentB"
              ? "rounded-bl-none border border-fuchsia-500/30 bg-fuchsia-500/10 text-zinc-100"
              : "rounded-br-none border border-white/10 bg-white/[0.06] text-zinc-200"
          }`}
        >
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">{m.author}</div>
          {m.text}
        </div>
      </div>
    ));

  return (
    <div className="mx-auto max-w-4xl px-4 pb-24 pt-10 sm:px-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Date night</h1>
          <p className="text-sm text-zinc-400">The agents are on a date, on behalf of the two people.</p>
        </div>
        <div className="rounded-full border border-fuchsia-500/30 bg-fuchsia-500/10 px-4 py-2 text-center">
          <div className="text-2xl font-bold text-fuchsia-300">{Math.round(session.score / 10)}</div>
          <div className="text-[10px] uppercase tracking-wider text-fuchsia-300/80">Compatibility /10</div>
        </div>
      </div>
      <p className="mt-2 text-sm text-zinc-400">{session.reason}</p>

      <div className="mt-8 space-y-4">{bubbles}</div>

      <div className="mt-8 rounded-3xl border border-white/10 bg-white/[0.04] p-6">
        <DateChat session={session} personA={a} personB={b} />
      </div>
    </div>
  );
}
