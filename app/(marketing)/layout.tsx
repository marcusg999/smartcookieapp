import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";

import { HalftoneDefs } from "@/components/art/cartoons";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { getContent } from "@/lib/content/content";
import { legalVars } from "@/lib/content/legal";
import { safeHref } from "@/lib/validation/rich-text";
import { getPublishedPageSlugs } from "@/lib/content/public-data";
import { getPublicSettings } from "@/lib/content/settings";
import { getUser, homeFor } from "@/lib/auth/guards";

// Marketing shell. All words come from the CMS (CLAUDE.md §1, guiding principle).
export default async function MarketingLayout({ children }: LayoutProps<"/">) {
  const [c, settings, user, pages] = await Promise.all([
    getContent(),
    getPublicSettings().catch(() => null),
    getUser(),
    getPublishedPageSlugs().catch(() => []),
  ]);
  const nav = [
    { href: "/menu", label: c.text("nav.menu") },
    { href: "/#how-it-works", label: c.text("nav.how_it_works") },
    { href: "/plans", label: c.text("nav.plans") },
    { href: "/schools", label: c.text("nav.schools") },
    { href: "/faq", label: c.text("nav.faq") },
  ];
  const legal = legalVars((k) => c.text(k), settings, null);
  const guideHref = safeHref(c.text("guide.file"));
  const columns = [
    {
      id: "explore",
      heading: c.text("footer.explore_heading"),
      links: [...nav, ...(guideHref ? [{ href: guideHref, label: c.text("footer.guide_link") }] : [])],
    },
    {
      id: "company",
      heading: c.text("footer.company_heading"),
      links: pages.filter((p) => p.footer_group === "company").map((p) => ({ href: `/${p.slug}`, label: p.title })),
    },
    {
      id: "legal",
      heading: c.text("footer.legal_heading"),
      links: pages.filter((p) => p.footer_group === "legal").map((p) => ({ href: `/${p.slug}`, label: p.title })),
    },
  ];
  const social = Object.entries(settings?.social_links ?? {}).filter(
    ([, url]) => typeof url === "string" && url.startsWith("https://"),
  );
  return (
    <div className="flex min-h-full flex-1 flex-col" data-shell="marketing">
      <HalftoneDefs />
      <header className="sticky top-0 z-40 h-(--header-h) border-b-2 border-ink bg-paper">
        <div className="mx-auto flex h-[3.9rem] w-full max-w-6xl items-center justify-between gap-3 px-4">
          <Logo />
          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-md px-3 py-2 font-semibold underline-offset-[6px] hover:underline hover:decoration-orange hover:decoration-[3px]"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {user ? (
              <Button asChild size="sm">
                <Link href={homeFor(user.roles)}>{c.text("nav.my_account")}</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
                  <Link href="/sign-in">{c.text("nav.sign_in")}</Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/sign-up">{c.text("nav.get_started")}</Link>
                </Button>
              </>
            )}
          </div>
        </div>
        <nav
          aria-label="Main (mobile)"
          className="flex h-[2.4rem] items-center gap-4 overflow-x-auto border-t-2 border-ink px-4 text-sm font-semibold md:hidden"
        >
          {nav.map((item) => (
            <Link key={item.href} href={item.href} className="shrink-0 rounded-sm">
              {item.label}
            </Link>
          ))}
          {user ? null : (
            <Link href="/sign-in" className="shrink-0 rounded-sm sm:hidden">
              {c.text("nav.sign_in")}
            </Link>
          )}
        </nav>
      </header>
      <ViewTransition enter="page-in" exit="page-out" default="none">
        <main id="main" className="flex-1">
          {children}
        </main>
      </ViewTransition>
      <footer className="border-t-2 border-ink bg-ink text-paper">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:grid-cols-12">
          <div className="space-y-4 sm:col-span-5">
            <div className="flex items-center gap-4">
              <Image
                src="/brand/logo-192.webp"
                alt=""
                width={192}
                height={192}
                className="wobble-hover size-24 rotate-[-6deg] drop-shadow-[4px_4px_0_var(--orange)]"
              />
              <p className="font-display text-3xl leading-tight italic">{settings?.business_name ?? "Smart Cookie"}</p>
            </div>
            <div className="space-y-2 text-sm text-paper/85">
              <p>{c.text("footer.tagline")}</p>
              <p>{c.text("footer.allergen_note")}</p>
              {settings?.contact_email || settings?.contact_phone ? (
                <p className="flex flex-wrap gap-x-4">
                  {settings.contact_email ? (
                    <a className="underline" href={`mailto:${settings.contact_email}`}>
                      {settings.contact_email}
                    </a>
                  ) : null}
                  {settings.contact_phone ? <span>{settings.contact_phone}</span> : null}
                </p>
              ) : null}
              {social.length ? (
                <ul className="flex flex-wrap gap-x-4">
                  {social.map(([name, url]) => (
                    <li key={name}>
                      <a className="capitalize underline" href={url} rel="noopener noreferrer" target="_blank">
                        {name}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
          {columns.map((col) =>
            col.links.length ? (
              <nav key={col.id} aria-label={col.heading} className="text-sm sm:col-span-2 lg:col-span-2">
                <h2 className="mb-2 font-display text-lg text-orange">{col.heading}</h2>
                <ul className="space-y-1.5">
                  {col.links.map((item) => (
                    <li key={item.href}>
                      <Link
                        className="text-paper/90 underline decoration-orange underline-offset-4 hover:text-paper"
                        href={item.href}
                        {...(item.href.endsWith(".pdf") ? { target: "_blank", rel: "noopener" } : {})}
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ) : null,
          )}
        </div>
        <div className="border-t border-paper/20">
          <div className="mx-auto w-full max-w-6xl space-y-1 px-4 py-4 text-xs text-paper/70">
            <p>
              {c.text("footer.copyright", {
                year: String(new Date().getFullYear()),
                legal_name: legal.legal_name,
              })}
            </p>
            <p>{c.text("footer.not_medical")}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
