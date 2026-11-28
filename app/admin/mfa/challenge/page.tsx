import { redirect } from "next/navigation";

import { TotpChallenge } from "@/components/mfa/totp-challenge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getContent } from "@/lib/content/content";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getContent()).text("auth.mfa_challenge_title") };
}

export default async function AdminMfaChallengePage() {
  const [supabase, c] = await Promise.all([createClient(), getContent()]);
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const factor = factors?.totp.find((f) => f.status === "verified");
  if (!factor) redirect("/admin/mfa/enroll");

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1 className="text-2xl font-semibold">{c.text("auth.mfa_challenge_title")}</h1>
        </CardTitle>
        <CardDescription>{c.text("auth.mfa_challenge_body")}</CardDescription>
      </CardHeader>
      <CardContent>
        <TotpChallenge factorId={factor.id} doneHref="/admin" />
      </CardContent>
    </Card>
  );
}
