/**
 * Helpers for deciding whether scraped public-page text is actually useful.
 * Social platforms mostly return login walls to server fetches. Those pages are
 * full of navigation words ("Log in", "Sign up", "Instagram", "followers"…),
 * which used to leak into analyses as fake interests. We now reject them.
 */

const STOP = new Set([
  "the", "and", "for", "with", "from", "that", "this", "they", "their", "have", "has",
  "had", "his", "her", "its", "you", "your", "not", "but", "all", "about", "out", "who",
  "what", "when", "where", "why", "how", "are", "was", "were", "been", "being", "will",
  "would", "can", "could", "should", "may", "might", "must", "our", "ours", "them", "then",
  "than", "into", "over", "under", "also", "more", "most", "some", "any", "each", "other",
  "such", "only", "own", "same", "too", "very", "just", "now", "new", "one", "two", "get",
  "got", "make", "made", "use", "using", "via", "per", "see", "look", "join", "follow",
  "share", "post", "posts", "profile", "account", "page", "home", "search", "explore",
  "watch", "menu", "close", "log", "login", "sign", "signup", "password", "email", "phone",
  "number", "user", "username", "privacy", "terms", "policy", "cookies", "cookie", "help",
  "blog", "jobs", "api", "language", "english", "verified", "followers", "following",
  "photos", "videos", "reels", "threads", "stories", "comments", "likes", "views", "www",
  "http", "https", "com", "html", "instagram", "insta", "ig", "linkedin", "facebook",
  "meta", "tiktok", "twitter", "youtube", "snapchat", "pinterest", "reddit", "google",
]);

const LOGIN_MARKERS =
  /(log in|log into|sign in|sign up|signup|forgot password|create an account|see photos and videos|phone number, username, or email|don'?t have an account|privacy policy|terms of service|authwall|cookie policy)/i;

export function meaningfulWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w));
}

/** True only when the text looks like a real bio, not a login wall or nav shell. */
export function isMeaningfulSource(text?: string): boolean {
  if (!text) return false;
  if (LOGIN_MARKERS.test(text)) return false;
  const words = meaningfulWords(text);
  return words.length >= 5 && new Set(words).size >= 4;
}

export function cleanSourceText(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, 2000);
}

/** True when an analysis item is empty or is just a platform name / the person's own name. */
export function isJunkItem(item: string, personName = ""): boolean {
  const words = meaningfulWords(String(item ?? ""));
  if (!words.length) return true;
  const nameWords = new Set(personName.toLowerCase().split(/\s+/).filter(Boolean));
  return words.every((w) => nameWords.has(w));
}
