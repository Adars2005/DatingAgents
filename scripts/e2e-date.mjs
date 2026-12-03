const BASE = "http://localhost:3000";
const person = {
  id: "cookie-test-123",
  name: "Cookie Tester",
  headline: "Marine biologist",
  location: "Lisbon, Portugal",
  hue: 200,
  analyzed: true,
  createdAt: new Date().toISOString(),
  analysis: {
    summary: "A Lisbon-based marine biologist who loves diving, travel and good food.",
    needs: ["Adventure", "Curiosity", "Independence"],
    hobbies: ["Scuba diving", "Hiking", "Cooking"],
    interests: ["Ocean conservation", "Travel", "Nature"],
    qualities: ["Curious", "Calm", "Kind"],
    dealbreakers: ["Dishonesty"],
  },
};
const cookie = `da_added_profiles=${encodeURIComponent(JSON.stringify([person]))}`;

const res = await fetch(`${BASE}/api/date`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Cookie: cookie },
  body: JSON.stringify({ aId: "cookie-test-123", bId: "taylor-swift", message: "I love the ocean too!" }),
});
const data = await res.json();
console.log("POST /api/date (cookie-only person):", res.status, "messages:", data.session?.messages?.length);
console.log("last reply:", data.session?.messages?.at(-1)?.text?.slice(0, 90));
