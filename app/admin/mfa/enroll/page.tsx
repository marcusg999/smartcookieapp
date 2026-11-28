import { redirect } from "next/navigation";

import { TotpEnroll } from "@/components/mfa/totp-enroll";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getContent } from "@/lib/content/content";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getContent()).text("auth.mfa_enroll_title") };
}

export default async function AdminMfaEnrollPage() {
  const [supabase, c] = await Promise.all([createClient(), getContent()]);
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  // Already has a verified factor: verify it instead of enrolling another.
  if (data?.nextLevel === "aal2" && data.currentLevel !== "aal2") redirect("/admin/mfa/challenge");

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1 className="text-2xl font-semibold">{c.text("auth.mfa_enroll_title")}</h1>
        </CardTitle>
        <CardDescription>{c.text("auth.mfa_enroll_body")}</CardDescription>
      </CardHeader>
      <CardContent>
        <TotpEnroll doneHref="/admin" />
      </CardContent>
    </Card>
  );
}
