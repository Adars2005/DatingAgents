const BASE = "http://localhost:3000";

const cookiePerson = {
  id: "cookie-test-123",
  name: "Cookie Tester",
  headline: "Marine biologist",
  location: "Lisbon, Portugal",
  hue: 200,
  linkedinUrl: "https://www.linkedin.com/in/cookie-tester/",
  instagramUrl: "https://www.instagram.com/cookie-tester/",
  analyzed: true,
  createdAt: new Date().toISOString(),
  analysis: {
    summary:
      "A Lisbon-based marine biologist who splits her time between fieldwork and ocean conservation, with a calm, curious energy and a love of travel, diving and good food.",
    needs: ["A partner comfortable with travel and fieldwork", "Shared curiosity about nature", "Warmth and patience", "Independence"],
    hobbies: ["Scuba diving", "Hiking", "Photography", "Cooking"],
    interests: ["Ocean conservation", "Marine biology", "Travel", "Nature", "Food"],
    qualities: ["Curious", "Calm", "Adventurous", "Kind", "Independent"],
    dealbreakers: ["Dishonesty", "Closed-mindedness", "Neediness"],
  },
};

const cookieHeader = `da_added_profiles=${encodeURIComponent(JSON.stringify([cookiePerson]))}`;

async function check(label, url, opts = {}) {
  const t0 = Date.now();
  const res = await fetch(url, opts);
  const text = await res.text();
  const ms = Date.now() - t0;
  console.log(
    `${label.padEnd(46)} ${res.status}  ${String(ms).padStart(5)}ms  ${text.includes("Cookie Tester") ? "[has person]" : ""}`
  );
  return { res, text };
}

const results = {};

console.log("--- basic ---");
results.home = await check("GET /", `${BASE}/`);
results.rankings = await check("GET /rankings", `${BASE}/rankings`);
results.rankApi = await check("GET /api/rankings?personId=elon-musk", `${BASE}/api/rankings?personId=elon-musk`);
results.person = await check("GET /person/elon-musk", `${BASE}/person/elon-musk`);

console.log("\n--- cookie-only person (simulates Vercel) ---");
const noCookie = await check("GET /person/cookie-test-123 (no cookie)", `${BASE}/person/cookie-test-123`);
console.log("  friendly not-found?", noCookie.text.includes("couldn") || noCookie.text.includes("find that profile"));
const withCookie = await check("GET /person/cookie-test-123 (cookie)", `${BASE}/person/cookie-test-123`, {
  headers: { Cookie: cookieHeader },
});
const withCookieRank = await check("GET /rankings (cookie)", `${BASE}/rankings`, {
  headers: { Cookie: cookieHeader },
});
const withCookieDate = await check(
  "GET /date/cookie-test-123?with=taylor-swift (cookie)",
  `${BASE}/date/cookie-test-123?with=taylor-swift`,
  { headers: { Cookie: cookieHeader } }
);

console.log("\n--- add person (analyze sets cookie) ---");
const analyze = await fetch(`${BASE}/api/analyze`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    name: "Vercel Fix Check",
    headline: "Product designer",
    location: "Berlin",
    linkedinText: "Product designer focused on accessible interfaces and design systems.",
    instagramText: "Typography, coffee, cycling, museums.",
  }),
});
const analyzeData = await analyze.json();
console.log(`POST /api/analyze                              ${analyze.status}  set-cookie: ${analyze.headers.get("set-cookie") ? "yes" : "NO"}`);
const setCookie = (analyze.headers.get("set-cookie") || "").split(";")[0];
const newId = analyzeData.person?.id;
console.log(`  new id: ${newId}`);
results.personNew = await check("GET /person/<new> (analyze cookie)", `${BASE}/person/${newId}`, {
  headers: { Cookie: setCookie },
});

console.log("\n--- demo ---");
const demo = await fetch(`${BASE}/api/demo`, { method: "POST" });
const demoData = await demo.json();
console.log(`POST /api/demo                                ${demo.status}  people: ${demoData.people?.length}`);

console.log("\n--- rankings sanity ---");
const rank = await fetch(`${BASE}/api/rankings?personId=elon-musk`).then((r) => r.json());
console.log("elon top 3:", rank.matches?.slice(0, 3).map((m) => `${m.personName} ${m.score}`).join(" | "));
const page = await (await fetch(`${BASE}/rankings`)).text();
console.log("rankings page has scores:", /\/10/.test(page), "| page chars:", page.length);
