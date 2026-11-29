import { WifiOff } from "lucide-react";

import { getContent } from "@/lib/content/content";

export async function generateMetadata() {
  return { title: (await getContent()).text("offline.title"), robots: { index: false } };
}

/**
 * Shown by the service worker when there's no connection and no saved copy
 * of the page (Group 4g). Plain HTML: it works without JavaScript.
 */
export default async function OfflinePage() {
  const c = await getContent();
  return (
    <main
      id="main"
      className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center"
    >
      <span
        className="flex size-16 items-center justify-center rounded-full border-2 border-ink bg-orange shadow-ink-sm"
        aria-hidden="true"
      >
        <WifiOff className="size-8" />
      </span>
      <h1 className="text-4xl font-black">{c.text("offline.title")}</h1>
      <p className="text-lg">{c.text("offline.body")}</p>
      {/* A full page load on purpose (not <Link>): it makes the service worker
          try the network again; a client-side fetch would just fail offline. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="rounded-md border-2 border-ink bg-primary px-5 py-3 font-bold shadow-ink-sm">
        {c.text("offline.retry")}
      </a>
    </main>
  );
}
