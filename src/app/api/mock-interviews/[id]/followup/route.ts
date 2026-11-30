import type { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/auth-guard";

export async function POST(
  request: NextRequest,
  ctx: RouteContext<"/api/mock-interviews/[id]/followup">
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { id: sessionId } = await ctx.params;
  const { supabase, user } = auth;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const questionText =
    typeof body.question_text === "string" ? body.question_text.trim() : "";
  const category =
    typeof body.category === "string" && body.category.trim()
      ? body.category.trim()
      : "Follow-up";

  if (!questionText) {
    return Response.json({ error: "Follow-up question text is required." }, { status: 400 });
  }

  const { data: existingTurns, error: fetchError } = await supabase
    .from("mock_interview_turns")
    .select("turn_index")
    .eq("session_id", sessionId)
    .eq("user_id", user.id)
    .order("turn_index", { ascending: false })
    .limit(1);

  if (fetchError) {
    return Response.json({ error: fetchError.message }, { status: 500 });
  }

  const nextIndex = (existingTurns?.[0]?.turn_index ?? 0) + 1;

  const { data: turn, error: insertError } = await supabase
    .from("mock_interview_turns")
    .insert({
      session_id: sessionId,
      user_id: user.id,
      turn_index: nextIndex,
      question_text: questionText,
      category: category.includes("Follow-up") ? category : `${category} (Follow-up)`,
    })
    .select("*")
    .single();

  if (insertError) {
    return Response.json({ error: insertError.message }, { status: 500 });
  }

  await supabase
    .from("mock_interviews")
    .update({ status: "in_progress", completed_at: null })
    .eq("id", sessionId)
    .eq("user_id", user.id);

  return Response.json({ turn }, { status: 201 });
}
