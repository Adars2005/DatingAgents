"use client";

import { useState } from "react";

interface Props {
  // demo handled internally
}

export default function AddPersonForm(_props: Props) {
  const [name, setName] = useState("");
  const [headline, setHeadline] = useState("");
  const [location, setLocation] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");
  const [linkedinText, setLinkedinText] = useState("");
  const [instagramText, setInstagramText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      let liText = linkedinText;
      let igText = instagramText;

      // If links were given but no text pasted, try to read the public pages first.
      if ((linkedinUrl || instagramUrl) && (!liText.trim() || !igText.trim())) {
        try {
          const s = await fetch("/api/scrape", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ linkedinUrl, instagramUrl, manual: false }),
          });
          const sd = await s.json();
          if (!liText.trim() && sd.linkedinText) liText = sd.linkedinText;
          if (!igText.trim() && sd.instagramText) igText = sd.instagramText;
        } catch {
          // scraping may be blocked; fall back to whatever was pasted
        }
      }

      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          headline,
          location,
          linkedinUrl,
          instagramUrl,
          linkedinText: liText,
          instagramText: igText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Analysis failed");
      // Full navigation so the freshly-set profile cookie is always read.
      window.location.assign(`/person/${data.person.id}`);
    } catch (err: any) {
      setError(err?.message ?? "Something went wrong");
      setBusy(false);
    }
  }

  async function runDemo() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/demo", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Demo failed");
      const first = data.people?.[0];
      window.location.assign(first ? `/person/${first.id}` : "/rankings");
    } catch (err: any) {
      setError(err?.message ?? "Demo failed");
      setBusy(false);
    }
  }

  return (
    <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl backdrop-blur">
      <form onSubmit={submit} className="grid gap-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-zinc-300">Full name *</label>
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Alex Morgan" className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm outline-none focus:border-fuchsia-500" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-300">Headline</label>
            <input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="Product designer" className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm outline-none focus:border-fuchsia-500" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-300">Location</label>
            <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="City, Country" className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm outline-none focus:border-fuchsia-500" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-300">LinkedIn URL</label>
            <input value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} placeholder="https://www.linkedin.com/in/…" className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm outline-none focus:border-fuchsia-500" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-300">Instagram URL</label>
            <input value={instagramUrl} onChange={(e) => setInstagramUrl(e.target.value)} placeholder="https://www.instagram.com/…" className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm outline-none focus:border-fuchsia-500" />
          </div>
        </div>
        <p className="rounded-xl border border-fuchsia-500/20 bg-fuchsia-500/[0.06] px-3 py-2 text-xs leading-relaxed text-fuchsia-200/80">
          LinkedIn and Instagram usually block server-side reads with a login wall. Pasting a few lines from the bio
          below gives the agent real signal and a much sharper read — the agent will never treat “Instagram” itself as
          an interest.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-300">LinkedIn bio / experience</label>
            <textarea value={linkedinText} onChange={(e) => setLinkedinText(e.target.value)} rows={3} className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm outline-none focus:border-fuchsia-500" placeholder="Paste headline, about, or experience (recommended)" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-300">Instagram bio / captions</label>
            <textarea value={instagramText} onChange={(e) => setInstagramText(e.target.value)} rows={3} className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm outline-none focus:border-fuchsia-500" placeholder="Paste bio or a few captions (recommended)" />
          </div>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-600 to-rose-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-fuchsia-950 transition hover:opacity-90 disabled:opacity-60"
        >
          {busy ? "Agent is reading profiles…" : "Generate my dating agent"}
        </button>
        {error ? <p className="text-sm text-rose-400">{error}</p> : null}
      </form>
      <div className="mt-6 border-t border-white/10 pt-4 text-center">
        <button
          type="button"
          onClick={runDemo}
          disabled={busy}
          className="text-sm font-medium text-fuchsia-300 underline-offset-4 hover:underline disabled:opacity-60"
        >
          No links handy? Load the 25-person demo instead →
        </button>
      </div>
    </div>
  );
}
