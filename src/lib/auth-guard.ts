import {
  createSupabaseServerClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";

export type AuthSuccess = {
  ok: true;
  supabase: SupabaseClient;
  user: User;
};

export type AuthFailure = {
  ok: false;
  response: Response;
};

export async function requireApiAuth(): Promise<AuthSuccess | AuthFailure> {
  if (!isSupabaseServerConfigured()) {
    return {
      ok: false,
      response: Response.json(
        {
          error:
            "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
        },
        { status: 500 }
      ),
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      ok: false,
      response: Response.json({ error: "Unauthorized. Please sign in." }, { status: 401 }),
    };
  }

  // Ensure profile row exists even if user signed up before trigger was added
  await supabase.from("profiles").upsert(
    {
      id: user.id,
      email: user.email ?? "",
      full_name: (user.user_metadata?.full_name as string | undefined) ?? null,
    },
    { onConflict: "id", ignoreDuplicates: true }
  );

  return { ok: true, supabase, user };
}

export async function logUserActivity(
  supabase: SupabaseClient,
  userId: string,
  actionType: string,
  title: string,
  metadata?: Record<string, unknown>
) {
  try {
    await supabase.from("activity_logs").insert({
      user_id: userId,
      action_type: actionType,
      title,
      metadata: metadata ?? null,
    });
  } catch {
    // Non-fatal: activity log failure should never break primary user action
  }
}
