import { NextResponse } from "next/server";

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
    const urls = [linkedinUrl, instagramUrl].filter(Boolean) as string[];
    for (const u of urls) {
      try {
        const res = await fetch(u, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
            Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9",
          },
          redirect: "follow",
          signal: AbortSignal.timeout(8000),
        });
        const html = await res.text();
        const text = stripTags(html);
        const key = u.includes("linkedin") ? "linkedinText" : "instagramText";
        if (!out[key]) out[key] = text;
      } catch {
        // blocked or unreachable -> caller supplies manual text
      }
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
        ? "Could not read the public page directly (may be blocked). Paste the public bio text manually."
        : undefined,
  });
}
