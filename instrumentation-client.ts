// Sentry for the browser, loaded after the page is interactive (Group 3e).
// The SDK is ~120 KB of JavaScript; importing it here eagerly put it on the
// critical path of every first page view. It's fetched only when Sentry is
// actually configured (never with the placeholder DSN), once the browser is
// idle, or straight away if an error boundary needs to report something.
// Trade-off: an uncaught error in the first moments of a visit isn't reported.
import { sentryEnabled, sentryOptions } from "@/lib/observability/sentry-options";

type SentryModule = typeof import("@sentry/nextjs");
let sentry: SentryModule | null = null;
let loading: Promise<SentryModule | null> | null = null;

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

function loadSentry(): Promise<SentryModule | null> {
  if (!sentryEnabled(dsn) || typeof window === "undefined") return Promise.resolve(null);
  loading ??= import("@sentry/nextjs").then((S) => {
    S.init(sentryOptions(dsn, process.env.NEXT_PUBLIC_APP_ENV));
    sentry = S;
    return S;
  });
  return loading;
}

if (typeof window !== "undefined" && sentryEnabled(dsn)) {
  const load = () => void loadSentry();
  if ("requestIdleCallback" in window) window.requestIdleCallback(load, { timeout: 4000 });
  else setTimeout(load, 2000);
}

/** Navigation spans once Sentry has loaded; a no-op before then. */
export function onRouterTransitionStart(...args: Parameters<SentryModule["captureRouterTransitionStart"]>) {
  sentry?.captureRouterTransitionStart(...args);
}

/** For error boundaries: loads Sentry if needed, then reports. */
export function reportError(error: unknown) {
  void loadSentry().then((S) => S?.captureException(error));
}
