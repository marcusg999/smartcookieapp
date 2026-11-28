"use client";

import { createContext, useContext, type ReactNode } from "react";

/**
 * Sign-in / sign-up wording from the CMS (auth.* content blocks), loaded once
 * by the page or layout and shared with the auth forms.
 */
const AuthCopyContext = createContext<Record<string, string>>({});

export function AuthCopyProvider({ copy, children }: { copy: Record<string, string>; children: ReactNode }) {
  return <AuthCopyContext.Provider value={copy}>{children}</AuthCopyContext.Provider>;
}

/** t("email"), t("with_google", { verb: "Continue" }). Keys are without the "auth." prefix. */
export function useAuthCopy() {
  const copy = useContext(AuthCopyContext);
  return (key: string, vars?: Record<string, string | number>) => {
    const value = copy[key] ?? "";
    return vars ? value.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? "")) : value;
  };
}
