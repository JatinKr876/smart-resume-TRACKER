import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AppShell } from "@/components/layout/app-shell";
import { PageLoader } from "@/components/ui/spinner";
import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

async function AuthenticatedAppShell({ children }: { children: React.ReactNode }) {
  // Opt out of prerendering — this layout is always user-specific request-time content
  await connection();

  if (!isSupabaseServerConfigured()) {
    redirect("/auth");
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, target_role")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <AppShell
      userEmail={user.email ?? null}
      userName={profile?.full_name || (user.user_metadata?.full_name as string | undefined) || null}
      targetRole={profile?.target_role ?? null}
    >
      {children}
    </AppShell>
  );
}

export default function ProtectedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-zinc-50 flex items-center justify-center">
          <PageLoader label="Loading your workspace..." />
        </div>
      }
    >
      <AuthenticatedAppShell>{children}</AuthenticatedAppShell>
    </Suspense>
  );
}
