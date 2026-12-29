"use client";

import { Share, Smartphone, SquarePlus, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";

// Chrome/Edge/Samsung Internet fire this before showing their own install UI.
// Not in the DOM typings yet.
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "sc-install-dismissed-at";
const DISMISS_DAYS = 30;
const noSubscribe = () => () => {};

function isInstalled() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

// iPhone and iPad (iPadOS reports itself as a Mac with a touch screen).
function isIos() {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

function dismissedRecently() {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY));
    return at > 0 && Date.now() - at < DISMISS_DAYS * 86_400_000;
  } catch {
    return false;
  }
}

/**
 * "Add Smart Cookie to your home screen". Android and desktop Chrome get the
 * browser's one-tap install; iPhone (no install event) gets the Share → Add
 * to Home Screen steps. Hidden once installed, and for 30 days after "Not
 * now". Copy comes from the CMS (install.*).
 */
export function InstallPrompt({ copy }: { copy: Record<string, string> }) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [hidden, setHidden] = useState(false);
  // Read from the browser only (false while server rendering).
  const iosEligible = useSyncExternalStore(
    noSubscribe,
    () => isIos() && !isInstalled() && !dismissedRecently(),
    () => false,
  );

  useEffect(() => {
    const onPrompt = (e: Event) => {
      if (isInstalled() || dismissedRecently()) return;
      e.preventDefault(); // show our card instead of the browser's mini bar
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setHidden(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const mode = hidden ? "hidden" : deferred ? "prompt" : iosEligible ? "ios" : "hidden";
  if (mode === "hidden") return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Private mode: just hide it for this visit.
    }
    setHidden(true);
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setDeferred(null);
    if (outcome === "accepted") setHidden(true);
    else dismiss();
  };

  return (
    <section
      aria-labelledby="install-title"
      data-testid="install-prompt"
      className="mx-auto mb-6 flex w-full max-w-5xl items-start gap-3 rounded-2xl border-2 border-ink bg-orange-tint p-4 shadow-ink-sm"
    >
      <Smartphone aria-hidden="true" className="mt-0.5 size-6 shrink-0" />
      <div className="min-w-0 flex-1 space-y-2">
        <h2 id="install-title" className="font-display text-lg leading-tight font-bold">
          {copy.title}
        </h2>
        <p className="text-sm">{copy.body}</p>
        {mode === "ios" ? (
          <ol className="space-y-1 text-sm font-semibold">
            <li className="flex items-center gap-2">
              <Share aria-hidden="true" className="size-4 shrink-0" />
              {copy.ios_step1}
            </li>
            <li className="flex items-center gap-2">
              <SquarePlus aria-hidden="true" className="size-4 shrink-0" />
              {copy.ios_step2}
            </li>
          </ol>
        ) : (
          <Button onClick={install} className="border-2 border-ink shadow-ink-sm">
            {copy.button}
          </Button>
        )}
      </div>
      <Button variant="ghost" size="icon" onClick={dismiss} aria-label={copy.dismiss} className="shrink-0">
        <X aria-hidden="true" />
      </Button>
    </section>
  );
}
