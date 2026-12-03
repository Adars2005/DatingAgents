import { NextResponse } from "next/server";
import { cleanSourceText, isMeaningfulSource } from "@/lib/text";

function stripTags(html: string): string {
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/gi, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
  return text.slice(0, 3000);
}

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

async function readPublic(url: string, key: "linkedinText" | "instagramText") {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": UA,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return {};
    const text = stripTags(await res.text());
    // Most social URLs return a login wall to servers. Ignore those pages
    // instead of feeding "Instagram / Log in / Sign up" into the analysis.
    if (!isMeaningfulSource(text)) return {};
    return { [key]: cleanSourceText(text) };
  } catch {
    // blocked or unreachable -> caller supplies manual text
    return {};
  }
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const linkedinUrl = String(body.linkedinUrl ?? "");
  const instagramUrl = String(body.instagramUrl ?? "");
  const manual = Boolean(body.manual);

  const out: { linkedinText?: string; instagramText?: string; linkedinUrl?: string; instagramUrl?: string } = {
    linkedinUrl: linkedinUrl || undefined,
    instagramUrl: instagramUrl || undefined,
  };

  if (body.linkedinText) out.linkedinText = String(body.linkedinText);
  if (body.instagramText) out.instagramText = String(body.instagramText);

  if (!manual && (linkedinUrl || instagramUrl)) {
    const jobs: Promise<Partial<typeof out>>[] = [];
    if (linkedinUrl && !out.linkedinText) jobs.push(readPublic(linkedinUrl, "linkedinText"));
    if (instagramUrl && !out.instagramText) jobs.push(readPublic(instagramUrl, "instagramText"));

    for (const chunk of await Promise.all(jobs)) {
      if (chunk.linkedinText && !out.linkedinText) out.linkedinText = chunk.linkedinText;
      if (chunk.instagramText && !out.instagramText) out.instagramText = chunk.instagramText;
    }
  }

  const missing: string[] = [];
  if (!out.linkedinText) missing.push("linkedinText");
  if (!out.instagramText) missing.push("instagramText");

  return NextResponse.json({
    ...out,
    missing,
    message:
      missing.length && !manual
        ? "Could not read one or both public pages directly (often blocked). Paste the public bio text manually for a sharper read."
        : undefined,
  });
}
