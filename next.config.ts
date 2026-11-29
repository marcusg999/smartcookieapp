import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

import { validateEnv } from "./lib/env.schema";
import { securityHeaders } from "./lib/security/headers";

// Fail `next dev` / `next build` immediately if any required env var is
// missing or malformed (CLAUDE.md §5.12). Prints variable names, never values.
validateEnv(process.env);

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // pdfkit reads its font metrics from disk at runtime: keep it out of the bundle.
  serverExternalPackages: ["pdfkit"],
  // The staff how-to guide is read from disk by app/admin/guide/route.ts.
  outputFileTracingIncludes: { "/admin/guide": ["./docs/guides/smart-cookie-owner-guide.pdf"] },
  images: {
    // Menu photos and media come only from this project's Supabase Storage.
    remotePatterns: process.env.NEXT_PUBLIC_SUPABASE_URL
      ? [new URL(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/**`)]
      : [],
    dangerouslyAllowLocalIP: process.env.NEXT_PUBLIC_APP_ENV === "development",
  },
  // Cache Components (and its Partial Prerendering) is deliberately OFF: a
  // nonce-based CSP needs every page rendered per request, and the Next.js
  // docs state PPR is incompatible with nonces. See docs/phase-1.md.
  cacheComponents: false,
  // forbidden() → 403 for staff who open an admin page their role can't use
  // (Phase 4). Experimental in Next 16; non-staff still get a 404.
  experimental: {
    authInterrupts: true,
    // Image uploads go through Server Actions (default limit 1 MB). 4 MB fits
    // under Vercel's 4.5 MB and Netlify's 6 MB request caps; the browser
    // shrinks bigger photos first (lib/images/shrink.ts).
    serverActions: { bodySizeLimit: "4mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // The offline service worker (Group 4g), per the Next.js PWA guide:
      // never cached by the browser, and its own strict CSP.
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  // Only print source-map upload logs in CI.
  silent: !process.env.CI,
  widenClientFileUpload: true,
  telemetry: false,
  // No tunnelRoute: the browser reports straight to the DSN's ingest host,
  // which the CSP allows explicitly (lib/security/csp.ts).
});
