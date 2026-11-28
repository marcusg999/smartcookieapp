import { NewPasswordForm } from "@/components/auth/new-password-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/guards";
import { getContent } from "@/lib/content/content";

export async function generateMetadata() {
  return { title: (await getContent()).text("auth.reset_title") };
}

export default async function ResetPasswordPage() {
  // Reached from a recovery link, which signs the user in.
  await requireUser("/forgot-password");
  const c = await getContent();
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1 className="text-2xl font-semibold">{c.text("auth.reset_title")}</h1>
        </CardTitle>
        <CardDescription>{c.text("auth.reset_subtitle")}</CardDescription>
      </CardHeader>
      <CardContent>
        <NewPasswordForm />
      </CardContent>
    </Card>
  );
}
