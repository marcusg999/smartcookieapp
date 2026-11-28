import "server-only";

import { getContent } from "@/lib/content/content";
import { AUTH_CONTENT_GROUPS } from "@/lib/content/auth-registry";

const DEFAULTS: Record<string, string> = Object.fromEntries(
  AUTH_CONTENT_GROUPS.flatMap((g) => g.items).map((d) => [d.key.slice("auth.".length), String(d.default)]),
);

/**
 * Sign-in / sign-up messages for server actions, from the CMS (auth.*), with
 * the launch wording as a fallback so an empty or missing block never shows
 * a blank error. `m("msg_signin")`, `m("hint_length", { count: 12 })`.
 */
export async function authMessages() {
  const copy = await getContent()
    .then((c) => c.group("auth."))
    .catch(() => ({}) as Record<string, string>);
  return (key: string, vars?: Record<string, string | number>) => {
    const value = copy[key]?.trim() ? copy[key]! : (DEFAULTS[key] ?? key);
    return vars ? value.replace(/\{(\w+)\}/g, (_, n: string) => String(vars[n] ?? "")) : value;
  };
}
