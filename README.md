# DatingAgents

An **agentic dating site**: every person is represented by an AI agent. Agents read the public
LinkedIn + Instagram of real people, build personality profiles (needs, hobbies, interests,
qualities, dealbreakers), date each other, and rank who fits each person best.

## The idea

```
public LinkedIn + public Instagram
        │
        ▼
    Agent reads both → Profile analysis
        │
        ▼
  Agents date each other (first-date simulation)
        │
        ▼
  Ranking — who fits this person best
```

Exactly **two sources of information** per person: LinkedIn + public Instagram. Nothing else.

## Features

- **Add a person** — paste name, LinkedIn URL, Instagram URL (+ optional public bio text).
- **Agent analysis** — LLM reads both sources and produces needs / hobbies / interests /
  qualities / dealbreakers + summary.
- **Profile page** — photo-style avatar, sources, full agent read, top match, "Start a date".
- **Rankings** — for every person, the agents ranked who fits them best (score + reason).
  Scoring is deterministic and instant, so it works reliably on every serverless request.
- **Date room** — agents actually date: first-date chat + compatibility score, with the ability
  to keep the conversation going.
- **25-person demo** — one click loads the **pre-run** demo dataset (25 real public figures,
  analyses already generated) so the whole flow shows instantly with no typing.

## How state works on Vercel

Every route on Vercel is a separate serverless function, so in-memory state does not travel
between `/api/analyze` and `/person/[id]`. To make “paste your own links → profile page” work in
production, a freshly analyzed profile is also written to a small `da_added_profiles` cookie.
Server components, rankings and the date room read the demo store **plus** any profiles in that
cookie, so added people survive function boundaries and cold starts.

## Tech stack

- Next.js 16 (App Router, Turbopack, Cache Components) + React 19 + TypeScript
- Tailwind CSS 4
- LLM: OpenRouter (`OPENROUTER_BASE_URL`, `OPENROUTER_MODEL`, `OPENROUTER_API_KEY`)
- Scraping: server-side fetch of public pages + manual bio paste fallback
- Hosting: Vercel

## Getting started

```bash
npm install
npm run dev
```

### Environment

Create `.env` (git-ignored) with:

```
OPENROUTER_API_KEY=sk-or-...
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
OPENROUTER_MODEL=openrouter/auto
OPENROUTER_FALLBACK_MODELS=google/gemma-4-31b-it:free,openrouter/free
```

If no key is set, the app falls back to a built-in heuristic analysis + dating simulation so the
full flow still works. The same variables are set in the Vercel production environment.

## APIs

- `POST /api/analyze` — run the agent analysis for a person.
- `POST /api/scrape` — fetch public LinkedIn/Instagram text (fallback: manual paste).
- `GET /api/profiles` — list people.
- `GET /api/rankings?personId=...` — ranked matches for a person.
- `POST /api/date` — start / continue a date between two agents.
- `POST /api/demo` — load the pre-run 25-person demo instantly.

## Pages

- `/` — home, add person / demo
- `/person/[id]` — profile page with the agent read + top match
- `/rankings` — rankings for every person
- `/date/[id]?with=[personId]` — the agents' date

## Assignment checklist mapping

- ✅ ≥25 real people with LinkedIn + public Instagram
- ✅ Profile page: needs · hobbies · interests · qualities
- ✅ Agents date on behalf of each person
- ✅ Rankings: who fits each person best
- ✅ Video: profile pages first, then rankings, agents dating (≤ 3 min)
- ✅ Demo link, live website, GitHub repo, 200-char explanation, technical scraping section
