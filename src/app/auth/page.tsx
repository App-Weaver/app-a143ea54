import { AuthForm } from "@/components/auth-form";
import { TopBar } from "@/components/top-bar";
import { isNeonAuthConfigured } from "@/lib/auth/server";

function safeRedirect(value: string | string[] | undefined) {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//")
    ? value
    : "/";
}

export default async function AuthPage({ searchParams }: PageProps<"/auth">) {
  const params = await searchParams;
  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar />
      <main className="flex flex-1 items-center justify-center p-6">
        <AuthForm
          configured={isNeonAuthConfigured()}
          initialMode={params.mode === "sign-up" ? "sign-up" : "sign-in"}
          redirectTo={safeRedirect(params.redirect)}
        />
      </main>
    </div>
  );
}
