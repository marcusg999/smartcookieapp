import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getContent } from "@/lib/content/content";

export async function generateMetadata() {
  return { title: (await getContent()).text("auth.forgot_title") };
}

export default async function ForgotPasswordPage() {
  const c = await getContent();
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1 className="text-2xl font-semibold">{c.text("auth.forgot_title")}</h1>
        </CardTitle>
        <CardDescription>{c.text("auth.forgot_subtitle")}</CardDescription>
      </CardHeader>
      <CardContent>
        <ForgotPasswordForm />
      </CardContent>
    </Card>
  );
}
