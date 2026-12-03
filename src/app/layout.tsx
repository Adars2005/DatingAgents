import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "DatingAgents — AI Agents That Date For You",
  description:
    "Every person has an AI dating agent. Agents read the public LinkedIn + Instagram of real people, build personality profiles, date each other, and rank who fits best.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#0b0614] text-zinc-100">
        <header className="sticky top-0 z-50 border-b border-white/10 bg-[#0b0614]/80 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
            <a href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="h-8 w-8 rounded-full bg-gradient-to-br from-violet-500 via-fuchsia-500 to-rose-500" />
              <span className="text-lg">
                Dating<span className="bg-gradient-to-r from-violet-400 to-fuchsia-400 bg-clip-text text-transparent">Agents</span>
              </span>
            </a>
            <nav className="flex items-center gap-2 text-sm font-medium">
              <a href="/" className="rounded-full px-3 py-2 text-zinc-300 transition hover:bg-white/10 hover:text-white">
                Home
              </a>
              <a href="/rankings" className="rounded-full px-3 py-2 text-zinc-300 transition hover:bg-white/10 hover:text-white">
                Rankings
              </a>
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-white/10 py-6 text-center text-xs text-zinc-500">
          DatingAgents — agents date on behalf of real people. Built for the agentic dating assignment.
        </footer>
      </body>
    </html>
  );
}
