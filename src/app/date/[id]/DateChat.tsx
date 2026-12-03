"use client";

import { useState } from "react";
import type { DateMessage, DateSession, Person } from "@/lib/types";

export default function DateChat({
  session,
  personA,
  personB,
}: {
  session: DateSession;
  personA: Person;
  personB: Person;
}) {
  const [messages, setMessages] = useState<DateMessage[]>(session.messages);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  async function send() {
    const t = text.trim();
    if (!t || sending) return;
    const mine: DateMessage = {
      from: "agentA",
      author: personA.name,
      text: t,
      at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, mine]);
    setText("");
    setSending(true);
    try {
      const res = await fetch("/api/date", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          aId: personA.id,
          bId: personB.id,
          message: t,
          personA,
          personB,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessages(data.session.messages);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            from: "system",
            author: "System",
            text: "The agents couldn't reply just now. Try sending again.",
            at: new Date().toISOString(),
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          from: "system",
          author: "System",
          text: "Connection issue — please try again.",
          at: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between text-xs text-zinc-500">
        <span>{personA.name}</span>
        <span className="text-zinc-600">·</span>
        <span>{personB.name}</span>
      </div>
      <div className="mb-4 max-h-80 space-y-3 overflow-y-auto rounded-2xl border border-white/10 bg-black/30 p-4">
        {messages.map((m, i) =>
          m.from === "system" ? (
            <div key={i} className="text-center text-[11px] text-zinc-500">
              {m.text}
            </div>
          ) : (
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
          )
        )}
        {sending ? (
          <div className="flex justify-start">
            <div className="rounded-2xl rounded-tl-none border border-fuchsia-500/20 bg-fuchsia-500/5 px-4 py-2 text-xs text-fuchsia-300/80">
              {personB.name} is typing…
            </div>
          </div>
        ) : null}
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
