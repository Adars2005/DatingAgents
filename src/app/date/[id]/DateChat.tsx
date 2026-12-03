"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { DateSession, Person } from "@/lib/types";

export default function DateChat({
  session,
  personA,
  personB,
}: {
  session: DateSession;
  personA: Person;
  personB: Person;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState(session.messages);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  async function send() {
    const t = text.trim();
    if (!t || sending) return;
    setSending(true);
    setText("");
    const res = await fetch("/api/date", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ aId: personA.id, bId: personB.id, message: t }),
    });
    const data = await res.json();
    if (res.ok) setMessages(data.session.messages);
    setSending(false);
    if (!res.ok) router.refresh();
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between text-xs text-zinc-500">
        <span>{personA.name}</span>
        <span className="text-zinc-600">·</span>
        <span>{personB.name}</span>
      </div>
      <div className="mb-4 max-h-80 space-y-3 overflow-y-auto rounded-2xl border border-white/10 bg-black/30 p-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.from === "agentB" ? "justify-start" : "justify-end"}`}>
            <div
              className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${
                m.from === "agentB"
                  ? "rounded-tl-none border border-fuchsia-500/30 bg-fuchsia-500/10 text-zinc-100"
                  : "rounded-tr-none border border-white/10 bg-white/[0.06] text-zinc-200"
              }`}
            >
              <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">{m.author}</div>
              {m.text}
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") send();
          }}
          placeholder="Your agent says something…"
          className="flex-1 rounded-full border border-white/10 bg-black/40 px-4 py-2.5 text-sm outline-none focus:border-fuchsia-500"
        />
        <button
          onClick={send}
          disabled={sending || !text.trim()}
          className="rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-600 to-rose-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {sending ? "…" : "Send"}
        </button>
      </div>
    </div>
  );
}
