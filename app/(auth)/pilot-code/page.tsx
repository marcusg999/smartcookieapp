import { redirect } from "next/navigation";

import { signOut } from "@/app/(auth)/actions";
import { PilotCodeForm } from "@/components/auth/pilot-code-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getUser, homeFor, isPilotPending } from "@/lib/auth/guards";
import { getContent } from "@/lib/content/content";

export async function generateMetadata() {
  return { title: (await getContent()).text("auth.pilot_title") };
}

export default async function PilotCodePage() {
  const user = await getUser();
  if (!user) redirect("/sign-in?next=/pilot-code");
  if (!(await isPilotPending(user))) redirect(homeFor(user.roles));
  const c = await getContent();
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1 className="text-2xl font-semibold">{c.text("auth.pilot_title")}</h1>
        </CardTitle>
        <CardDescription>{c.text("auth.pilot_body")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <PilotCodeForm />
        <form action={signOut}>
          <Button type="submit" variant="ghost" className="w-full">
            {c.text("auth.sign_out")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
