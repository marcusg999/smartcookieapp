import Link from "next/link";

import { SignUpForm } from "@/components/auth/sign-up-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getContent } from "@/lib/content/content";
import { getPublicSettings } from "@/lib/content/settings";

export async function generateMetadata() {
  return { title: (await getContent()).text("auth.signup_title") };
}

export default async function SignUpPage({ searchParams }: PageProps<"/sign-up">) {
  const [sp, settings, c] = await Promise.all([searchParams, getPublicSettings().catch(() => null), getContent()]);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1 className="text-2xl font-semibold">{c.text("auth.signup_title")}</h1>
        </CardTitle>
        <CardDescription>{c.text("auth.signup_subtitle")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <SignUpForm
          pilotMode={Boolean(settings?.pilot_mode)}
          initialType={sp.type === "school" ? "school" : "parent"}
          initialCode={typeof sp.code === "string" && /^[A-Za-z0-9-]{6,40}$/.test(sp.code) ? sp.code.toUpperCase() : ""}
        />
        <p className="text-center text-sm text-muted-foreground">
          {c.text("auth.have_account")}{" "}
          <Link
            href="/sign-in"
            className="font-medium text-ink underline decoration-orange decoration-[3px] underline-offset-4 hover:decoration-ink"
          >
            {c.text("auth.signin_link")}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
