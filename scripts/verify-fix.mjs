const BASE = "http://localhost:3000";

async function analyze(payload) {
  const t0 = Date.now();
  const res = await fetch(`${BASE}/api/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  const a = data.person?.analysis;
  const flat = JSON.stringify(a ?? {});
  console.log(`\n${payload.name} -> ${res.status} ${Date.now() - t0}ms`);
  console.log("  summary:", a?.summary?.slice(0, 140));
  console.log("  needs:", (a?.needs ?? []).join(" | "));
  console.log("  hobbies:", (a?.hobbies ?? []).join(" | "));
  console.log("  interests:", (a?.interests ?? []).join(" | "));
  console.log("  qualities:", (a?.qualities ?? []).join(" | "));
  console.log("  contains 'instagram' as signal:", /instagram/i.test(flat) && /"instagram"/i.test(flat));
  return data.person;
}

const junkLoginWall =
  "Instagram Log in Sign up See photos and videos from instagram followers following posts explore reels";

const p1 = await analyze({
  name: "Junk Source Test",
  headline: "Product designer",
  location: "Mumbai, India",
  linkedinUrl: "https://www.linkedin.com/in/junk-test/",
  instagramUrl: "https://www.instagram.com/junk-test/",
  linkedinText: junkLoginWall,
  instagramText: junkLoginWall,
});

const p2 = await analyze({
  name: "Second Junk Test",
  headline: "Marine biologist",
  location: "Lisbon, Portugal",
  linkedinUrl: "https://www.linkedin.com/in/second-junk/",
  instagramUrl: "https://www.instagram.com/second-junk/",
  linkedinText: junkLoginWall,
  instagramText: junkLoginWall,
});

async function top(id, label) {
  const res = await fetch(`${BASE}/api/rankings?personId=${encodeURIComponent(id)}`);
  const data = await res.json();
  console.log(
    `\n${label} top 4:`,
    data.matches?.slice(0, 4).map((m) => `${m.personName} ${m.score}`).join(" | ")
  );
  return data.matches?.[0]?.personName;
}

const t1 = await top(p1.id, p1.name);
const t2 = await top(p2.id, p2.name);
console.log("\nTop matches differ:", t1 !== t2, `(${t1} vs ${t2})`);

// Simulate the user's existing cookie profile, which stored junk analysis.
const junkCookiePerson = {
  id: "junk-cookie-person",
  name: "Adarsh J",
  headline: "",
  location: "",
  hue: 120,
  analyzed: true,
  createdAt: new Date().toISOString(),
  analysis: {
    summary: "Based on LinkedIn and Instagram public signals, Adarsh J appears interested in instagram.",
    needs: ["instagram"],
    hobbies: ["instagram"],
    interests: ["instagram"],
    qualities: ["instagram"],
    dealbreakers: ["poor communication", "dishonesty"],
  },
};
const cookie = `da_added_profiles=${encodeURIComponent(JSON.stringify([junkCookiePerson]))}`;
const page = await fetch(`${BASE}/person/junk-cookie-person`, { headers: { Cookie: cookie } }).then((r) => r.text());
const junkChip = />\s*instagram\s*</i.test(page);
console.log("\nCookie junk profile repaired (no instagram chip):", !junkChip);
const rank = await fetch(`${BASE}/api/rankings?personId=junk-cookie-person`, { headers: { Cookie: cookie } }).then((r) => r.json());
console.log("Cookie junk profile top 4:", rank.matches?.slice(0, 4).map((m) => `${m.personName} ${m.score}`).join(" | "));
