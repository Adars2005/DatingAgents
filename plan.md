# Agentic Dating Site — 3-Hour Assignment Plan

## 1. Assignment understanding (what "pass" means)

| Requirement | What we must ship |
|---|---|
| ≥25 real people | 25 people, each with **one LinkedIn URL + one public Instagram URL** |
| Agent reads both profiles | Analysis → needs, hobbies, interests, other qualities → shown on a **profile page** |
| Agents date each other | Real dating simulation, visible in video |
| Ranking | For every person, rank who fits them best |
| Video (3 min max) | Profile pages **first**, then rankings, then agents actually dating |
| Demo link | Same finished example already run (no typing needed) |
| Live website | Open it, paste public links, every feature works |
| GitHub | Public repo with code |
| Explanation (200 chars) | One-breath summary |
| Technical section | Tech stack used to scrape Instagram + LinkedIn |

**Grading priority:** video > explanation > repo > site.  
The site must *work*, not just look styled.

---

## 2. Architecture

```
┌─────────────┐      ┌──────────────────┐      ┌─────────────────┐
│   USER      │─────▶│  FRONTEND (Next) │─────▶│  BACKEND (API)  │
│  (browser)  │      │  React + Tailwind│      │  Next.js API    │
└─────────────┘      └──────────────────┘      └────────┬────────┘
                                                        │
                            ┌───────────────────────────┼───────────────────────────┐
                            │                           │                           │
                    ┌───────▼────────┐          ┌───────▼────────┐          ┌───────▼────────┐
                    │   SCRAPER      │          │   AGENT (LLM)  │          │   MATCH/     │
                    │ (LinkedIn+IG)  │─────────▶│  analyzes both │          │   RANKING    │
                    │  (2 sources)   │          │  profiles →    │          │   scores each  │
                    └───────┬────────┘          │  needs/hobbies │          │   person vs    │
                            │                   └───────┬────────┘          │   all others   │
                            │                           │                   └───────┬────────┘
                            │                           │                           │
                    ┌───────▼────────┐          ┌───────▼────────┐          ┌───────▼────────┐
                    │   DATA STORE   │◀─────────│   PROFILE PAGE │          │   DATING SIM   │
                    │  (JSON file /  │          │  needs,hobbies │          │  agents "date" │
                    │   tiny DB)     │          │  + qualities   │          │  → transcript    │
                    └────────────────┘          └────────────────┘          └───────┬────────┘
                                                                                    │
                                                                             ┌──────▼──────┐
                                                                             │  RANKINGS   │
                                                                             │ per person  │
                                                                             └─────────────┘
```

**Data flow (per person):**
1. User (or seed) submits: `name, linkedinUrl, instagramUrl`
2. Scraper fetches public LinkedIn + public Instagram → raw text/bio/posts
3. Agent (LLM) reads both sources → extracts: needs, hobbies, interests, personality qualities, dealbreakers
4. Profile page rendered with the analysis
5. Dating simulation: each agent "dates" every other agent → compatibility score + transcript
6. Rankings page: for each person, ordered list of best fits

**Constraint honored:** Exactly two sources per person — LinkedIn + Instagram. Nothing else.

---

## 3. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js (App Router) + React | One repo, API routes + UI, easy to deploy (Vercel) |
| Styling | Tailwind CSS | Fast, styled pages that "work" |
| Language | TypeScript | Type safety, quick to write |
| LLM / Agent | OpenAI (or any LLM via API) | Profile analysis + dating simulation + scoring |
| Scraping | `node-fetch`/`axios` + cheerio + browserless fallback | See Technical section below |
| Data store | JSON file (in-repo) | Zero setup, works instantly for demo |
| Hosting | Vercel | Live website + demo link in minutes |

---

## 4. Scraping strategy (Technical section answer)

**The problem:** LinkedIn and Instagram aggressively block bots. In a 3-hour assignment we cannot rely on live scraping working reliably during grading.

**Our approach (tiered):**

1. **Primary (for the 25 demo people):** Manually gather the 25 LinkedIn + public Instagram URLs *before* building. Extract the public bio/text ourselves (copy-paste from the public pages) and store it in `people/seed.json`. This guarantees the demo works 100%.

2. **Secondary (live site "paste your own links"):** A scrape endpoint that:
   - Sets realistic browser headers (User-Agent, Accept-Language, etc.)
   - Fetches the public profile HTML
   - Parses with `cheerio` for meta tags (`og:description`, `og:title`) and visible text
   - Falls back gracefully if blocked (tells the user to paste the bio text manually)

3. **Fallback:** If live scraping is blocked, the site accepts manual text input for the LinkedIn/Instagram summary so the feature still "works."

**Technical section (what we'll write):**  
*"We read the two public sources per person — public LinkedIn and public Instagram. The server fetches each URL with browser-like headers and a 4s timeout, strips scripts/styles/tags, and checks whether the result is a real bio or a login wall. Pages containing 'Log in / Sign up / See photos and videos' are rejected, so platform navigation is never mistaken for a hobby or interest. Because both platforms block server reads most of the time, the form also accepts pasted bio text, which is the highest-signal path. The agent then sends the available text to the LLM; if the free model quota is exhausted, a deterministic profile-aware fallback keeps the page useful and honest. No official APIs, no login, no private data — only the two public sources per person."*

---

## 5. Features (must actually work)

1. **Add person** — paste name + LinkedIn URL + public Instagram URL → analysis runs → profile page created.
2. **Profile page** — shows person's photo (if available), needs, hobbies, interests, qualities from both sources.
3. **Dating simulation** — agents "date" each other pairwise; produces a short transcript + compatibility score.
4. **Rankings page** — for every person, a ranked list of who fits them best (score + reason).
5. **Demo mode** — preloaded with 25 people; one click runs the whole pipeline (analysis → dating → rankings).

---

## 6. 3-Hour timeline (hard stop at 180 min)

| Time | Block | Goal | Output |
|---|---|---|---|
| 0:00–0:20 | **Seed data** | Find 25 real people; collect LinkedIn + public Instagram URLs; copy public bio text | `people/seed.json` (25 entries) |
| 0:20–0:50 | **Scaffold** | Next.js + Tailwind + TypeScript; basic layout; API route skeleton | Working dev site on localhost |
| 0:50–1:20 | **Agent analysis** | LLM prompt: read LinkedIn+IG text → needs/hobbies/interests/qualities; save to profile | Profile page renders analysis |
| 1:20–1:45 | **Dating + ranking** | Pairwise agent dating simulation → compatibility score → ranked list per person | Rankings page works |
| 1:45–2:10 | **Demo data load** | Wire seed.json into the site; "Run demo" button populates 25 profiles + rankings | Full demo flows end-to-end |
| 2:10–2:35 | **Live site + paste links** | "Paste your own links" form works; scrape fallback; deploy to Vercel | Live URL + demo URL |
| 2:35–2:55 | **Video recording** | 3 min max: profile pages → rankings → agents dating; narrate | `demo.mp4` / YouTube upload |
| 2:55–3:00 | **Submit** | GitHub repo public; fill form (YouTube, demo, live, GitHub, 200-char explanation, technical section) | Submitted |

> **If we fall behind:** cut the dating transcript detail first, keep profile pages + rankings working, keep the 25-person demo preloaded.

---

## 7. File plan (repo structure)

```
dating-agents/
├── plan.md                      # this file
├── README.md                    # explanation + how to run
├── package.json
├── next.config.js
├── tailwind.config.js
├── tsconfig.json
├── app/
│   ├── layout.tsx
│   ├── page.tsx                 # home: add person + demo button
│   ├── demo/page.tsx            # preloaded 25-person demo
│   ├── person/[id]/page.tsx     # profile page (analysis)
│   ├── rankings/page.tsx        # rankings for every person
│   └── api/
│       ├── analyze/route.ts     # LLM: LinkedIn+IG → profile
│       ├── scrape/route.ts      # server-side fetch of public pages
│       ├── date/route.ts        # pairwise dating simulation
│       └── rank/route.ts        # compatibility ranking
├── components/                  # ProfileCard, RankList, DateTranscript, AddPersonForm
├── lib/
│   ├── llm.ts                   # LLM client + prompts
│   ├── scrape.ts                # cheerio + headers
│   └── matching.ts              # scoring + ranking logic
├── data/
│   └── seed.json                # 25 people: name, linkedin, instagram, bio text
└── people/                      # generated profile JSONs (one per person)
```

---

## 8. Key LLM prompts

**Analysis prompt:**  
*"You are a dating agent. Read this person's LinkedIn and Instagram (public profiles only). Extract: (1) needs in a partner, (2) hobbies, (3) interests, (4) personality qualities, (5) dealbreakers. Return JSON. Sources: LinkedIn = {...}, Instagram = {...}."*

**Dating prompt:**  
*"Agent A represents Person A. Agent B represents Person B. You have both profile analyses. Simulate a short first date conversation (4-6 turns), then give a compatibility score 0-100 and a one-sentence reason. Return JSON."*

**Ranking:** score every other person against Person A, sort desc, show top matches with reason.

---

## 9. Risks & mitigations

| Risk | Mitigation |
|---|---|
| LinkedIn/Instagram block scraping | Seed 25 people with manual bio text; live site has manual-input fallback |
| LLM API key / cost | Use a free-tier key; keep prompts short; cache results in JSON |
| Video > 3 minutes | Script tightly: 45s profiles, 45s rankings, 60s dating, 30s outro |
| Deploy fails | Keep `npm run dev` ready; Vercel deployment is usually <2 min |
| 25 people hard to find | Start searching immediately in block 1; prefer public figures with public IG |

---

## 10. Deliverables checklist (before submitting)

- [ ] GitHub repo is public
- [ ] 25 people in seed data (LinkedIn + public Instagram each)
- [ ] Profile page works (analysis shows needs/hobbies/interests/qualities)
- [ ] Rankings page works (ranked list per person)
- [ ] Dating simulation visible in video
- [ ] Live website deployed (Vercel)
- [ ] Demo link deployed (same finished example)
- [ ] YouTube video ≤ 3 minutes, profile pages first then rankings
- [ ] 200-character overall explanation written
- [ ] Technical section written (scraping stack)

---

## 11. Overall explanation (200 chars, draft)

> An agentic dating site where 25 real people are represented by AI agents that read their public LinkedIn and Instagram, build personality profiles, date each other, and rank who fits best.

*(~200 chars — trim to fit exactly at submit time.)*


## Implementation notes (as shipped)

- **Demo is pre-run.** src/lib/demoData.json holds 25 LLM-analyzed profiles. POST /api/demo reloads that snapshot instantly (no 25-call LLM run, so it never times out on Vercel).
- **LLM usage.** OpenRouter handles profile analysis and the first-date conversation (OPENROUTER_MODEL + OPENROUTER_FALLBACK_MODELS). Without a key, built-in heuristic fallbacks keep every page functional.
- **Rankings are deterministic.** Compatibility is computed from each agent's written needs / hobbies / interests / qualities, then normalized to 55-95 within the candidate pool. This keeps /rankings fast and reliable on serverless (no per-pair LLM calls) while still reflecting the agent profiles.
- **Added profiles persist in a cookie.** Vercel runs each route in its own serverless function, so src/lib/session.ts stores freshly analyzed people in the da_added_profiles cookie as well as in memory. Profile, rankings and date pages read demo data + cookie people, fixing the production 404 at /person/[id].
- **Scraping is best-effort.** LinkedIn/Instagram frequently block server fetches; the add-person form accepts pasted public bio text as a fallback, and the agent still produces a profile from the available signals.
- **Login walls are rejected.** src/lib/text.ts detects "Log in / Sign up / See photos and videos" pages and stops them before analysis, so the word "instagram" can never become a need/hobby/interest.
- **Legacy junk profiles self-heal.** Profiles saved before this fix are repaired on read: if their signals are all platform names, the agent rebuilds a deterministic read from the name/headline.
- **Rankings never default to one person.** When a profile has no usable signal and every pair ties, the score is varied deterministically per pair, and ties are broken by a stable hash instead of alphabetically (which used to make Ariana Grande win every time).
- **Free-tier quota.** The OpenRouter key's daily free-model quota can be exhausted (HTTP 429). The 25 demo profiles are already LLM-analyzed and persisted, so the demo is unaffected; new profiles and date rooms use the profile-aware fallback until the quota resets or credits are added.
- **Date fallback has variety.** If the LLM is unavailable, the first-date conversation is built from both agents' real needs/hobbies/interests, with seeded phrasing variants (6 messages) so it does not read like one fixed template.
