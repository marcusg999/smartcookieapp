import { AuthCopyProvider } from "@/components/auth/auth-copy";
import { Logo } from "@/components/layout/logo";
import { getContent } from "@/lib/content/content";

export default async function AuthLayout({ children }: LayoutProps<"/">) {
  const c = await getContent();
  return (
    <div className="flex min-h-full flex-1 flex-col items-center px-4 py-10" data-shell="auth">
      <Logo className="mb-8" />
      <main id="main" className="w-full max-w-md">
        <AuthCopyProvider copy={c.group("auth.")}>{children}</AuthCopyProvider>
      </main>
    </div>
  );
}
