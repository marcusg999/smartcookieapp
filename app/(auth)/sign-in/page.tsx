import Link from "next/link";

import { OAuthButtons } from "@/components/auth/oauth-buttons";
import { PasskeySignIn } from "@/components/auth/passkey-sign-in";
import { SignInForm } from "@/components/auth/sign-in-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { safeNext } from "@/lib/auth/redirect";
import { getContent } from "@/lib/content/content";

export async function generateMetadata() {
  return { title: (await getContent()).text("auth.signin_title") };
}

// ?reason= / ?error= → the CMS notice to show.
const NOTICES: Record<string, string> = {
  idle: "auth.notice_idle",
  expired: "auth.notice_expired",
  link: "auth.notice_link",
  oauth: "auth.notice_oauth",
  missing_code: "auth.notice_oauth",
};

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const params = await searchParams;
  const nextParam = typeof params.next === "string" ? safeNext(params.next, "") : "";
  const noticeKey =
    (typeof params.reason === "string" && params.reason) || (typeof params.error === "string" && params.error) || "";
  const c = await getContent();
  const notice = NOTICES[noticeKey] ? c.text(NOTICES[noticeKey]!) : "";

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1 className="text-2xl font-semibold">{c.text("auth.signin_title")}</h1>
        </CardTitle>
        <CardDescription>{c.text("auth.signin_subtitle")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {notice ? (
          <p role="status" className="rounded-md bg-secondary px-3 py-2 text-sm">
            {notice}
          </p>
        ) : null}
        <OAuthButtons next={nextParam || undefined} />
        <PasskeySignIn next={nextParam || undefined} />
        <div className="flex items-center gap-3 text-xs text-muted-foreground uppercase">
          <span className="h-px flex-1 bg-border" />
          {c.text("auth.or_email")}
          <span className="h-px flex-1 bg-border" />
        </div>
        <SignInForm next={nextParam || undefined} />
        <p className="text-center text-sm text-muted-foreground">
          {c.text("auth.new_here")}{" "}
          <Link
            href="/sign-up"
            className="font-medium text-ink underline decoration-orange decoration-[3px] underline-offset-4 hover:decoration-ink"
          >
            {c.text("auth.create_account_link")}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
