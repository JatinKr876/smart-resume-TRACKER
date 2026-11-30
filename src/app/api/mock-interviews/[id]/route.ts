import type { NextRequest } from "next/server";
import { logUserActivity, requireApiAuth } from "@/lib/auth-guard";

export async function GET(
  _req: NextRequest,
  ctx: RouteContext<"/api/mock-interviews/[id]">
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const { supabase, user } = auth;

  const { data: session, error } = await supabase
    .from("mock_interviews")
    .select("*, mock_interview_turns(*)")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
  if (!session) {
    return Response.json({ error: "Mock interview session not found." }, { status: 404 });
  }

  const turns = Array.isArray(session.mock_interview_turns)
    ? [...session.mock_interview_turns].sort((a, b) => a.turn_index - b.turn_index)
    : [];

  return Response.json({ session: { ...session, turns } });
}

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/mock-interviews/[id]">
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const { supabase, user } = auth;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (body.action === "complete") {
    const { data: turns } = await supabase
      .from("mock_interview_turns")
      .select("score")
      .eq("session_id", id)
      .eq("user_id", user.id);

    const scoredTurns = (turns ?? []).filter(
      (t) => typeof t.score === "number"
    );
    const avgScore =
      scoredTurns.length > 0
        ? Math.round(
            scoredTurns.reduce((sum, t) => sum + (t.score ?? 0), 0) /
              scoredTurns.length
          )
        : 0;

    const { data: updated, error } = await supabase
      .from("mock_interviews")
      .update({
        status: "completed",
        overall_score: avgScore,
        completed_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }

    await logUserActivity(
      supabase,
      user.id,
      "mock_interview_completed",
      `Completed mock interview (${avgScore}/100)`,
      { session_id: id, overall_score: avgScore }
    );

    return Response.json({ session: updated });
  }

  return Response.json({ error: "Unsupported action." }, { status: 400 });
}

export async function DELETE(
  _req: NextRequest,
  ctx: RouteContext<"/api/mock-interviews/[id]">
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("mock_interviews")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  return Response.json({ success: true });
}
