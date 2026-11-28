import { BookOpen, Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Link to the colorful how-to guide (a PDF in /public/guides). Words come from the CMS. */
export function GuideCard({
  title,
  body,
  cta,
  href,
  className,
}: {
  title: string;
  body: string;
  cta: string;
  href: string | null;
  className?: string;
}) {
  if (!href || !cta) return null;
  return (
    <aside
      className={cn(
        "flex flex-col gap-4 rounded-2xl border-2 border-ink bg-[#fff4cf] p-6 shadow-ink-lg sm:flex-row sm:items-center",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-14 shrink-0 -rotate-6 items-center justify-center rounded-full border-2 border-ink bg-orange"
      >
        <BookOpen className="size-7" />
      </span>
      <div className="flex-1">
        <h2 className="text-2xl leading-tight font-bold">{title}</h2>
        <p className="mt-1 leading-relaxed">{body}</p>
      </div>
      <Button asChild>
        <a href={href} target="_blank" rel="noopener" download>
          <Download aria-hidden="true" /> {cta}
        </a>
      </Button>
    </aside>
  );
}
