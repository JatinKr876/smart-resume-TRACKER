import type { NextRequest } from "next/server";
import { logUserActivity, requireApiAuth } from "@/lib/auth-guard";
import { evaluateMockAnswerWithGemini } from "@/lib/gemini";
import type {
  DifficultyLevel,
  ParsedResumeData,
  ProjectRecord,
} from "@/types/domain";

export async function POST(
  request: NextRequest,
  ctx: RouteContext<"/api/mock-interviews/[id]/answer">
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

  const turnId = typeof body.turn_id === "string" ? body.turn_id.trim() : "";
  const userAnswer =
    typeof body.user_answer === "string" ? body.user_answer.trim() : "";
  const appendFollowUp = body.append_follow_up === true;

  if (!turnId || !userAnswer) {
    return Response.json(
      { error: "Turn ID and answer text are required." },
      { status: 400 }
    );
  }

  const [sessionRes, turnRes, resumeRes, projectsRes] = await Promise.all([
    supabase
      .from("mock_interviews")
      .select("*")
      .eq("id", sessionId)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("mock_interview_turns")
      .select("*")
      .eq("id", turnId)
      .eq("session_id", sessionId)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("resumes")
      .select("parsed_data")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("projects")
      .select("*")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false }),
  ]);

  if (sessionRes.error || turnRes.error) {
    return Response.json(
      { error: sessionRes.error?.message || turnRes.error?.message },
      { status: 500 }
    );
  }

  const session = sessionRes.data;
  const turn = turnRes.data;

  if (!session || !turn) {
    return Response.json(
      { error: "Interview session or question turn not found." },
      { status: 404 }
    );
  }

  try {
    const evaluation = await evaluateMockAnswerWithGemini({
      jobRole: session.job_role,
      difficulty: session.difficulty as DifficultyLevel,
      question: turn.question_text,
      category: turn.category,
      userAnswer,
      resumeData: (resumeRes.data?.parsed_data as ParsedResumeData | null) ?? null,
      projects: (projectsRes.data as ProjectRecord[] | null) ?? [],
    });

    const normalizedScore = Math.max(
      0,
      Math.min(100, Math.round(evaluation.score))
    );

    const { data: updatedTurn, error: updateTurnError } = await supabase
      .from("mock_interview_turns")
      .update({
        user_answer: userAnswer,
        score: normalizedScore,
        feedback: evaluation.feedback,
        missing_points: evaluation.missing_points,
        better_answer: evaluation.better_answer,
        follow_up_question: evaluation.follow_up_question,
      })
      .eq("id", turnId)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (updateTurnError) {
      return Response.json({ error: updateTurnError.message }, { status: 500 });
    }

    let createdFollowUpTurn = null;
    if (appendFollowUp && evaluation.follow_up_question) {
      const { data: existingTurns } = await supabase
        .from("mock_interview_turns")
        .select("turn_index")
        .eq("session_id", sessionId)
        .order("turn_index", { ascending: false })
        .limit(1);

      const nextIndex = (existingTurns?.[0]?.turn_index ?? turn.turn_index) + 1;
      const { data: insertedTurn } = await supabase
        .from("mock_interview_turns")
        .insert({
          session_id: sessionId,
          user_id: user.id,
          turn_index: nextIndex,
          question_text: evaluation.follow_up_question,
          category: `${turn.category} (Follow-up)`,
        })
        .select("*")
        .single();
      createdFollowUpTurn = insertedTurn;
    }

    const { data: allTurns } = await supabase
      .from("mock_interview_turns")
      .select("*")
      .eq("session_id", sessionId)
      .order("turn_index", { ascending: true });

    const turnsList = allTurns ?? [];
    const answeredTurns = turnsList.filter((t) => typeof t.score === "number");
    const avgScore =
      answeredTurns.length > 0
        ? Math.round(
            answeredTurns.reduce((sum, t) => sum + (t.score ?? 0), 0) /
              answeredTurns.length
          )
        : null;

    const allAnswered =
      turnsList.length > 0 && answeredTurns.length === turnsList.length;

    const { data: updatedSession } = await supabase
      .from("mock_interviews")
      .update({
        overall_score: avgScore,
        status: allAnswered ? "completed" : "in_progress",
        completed_at: allAnswered ? new Date().toISOString() : null,
      })
      .eq("id", sessionId)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (allAnswered) {
      await logUserActivity(
        supabase,
        user.id,
        "mock_interview_completed",
        `Completed ${session.job_role} mock interview (${avgScore ?? 0}/100)`,
        { session_id: sessionId, overall_score: avgScore }
      );
    }

    return Response.json({
      turn: updatedTurn,
      followUpTurn: createdFollowUpTurn,
      session: {
        ...(updatedSession ?? session),
        turns: turnsList,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to evaluate answer.";
    return Response.json({ error: message }, { status: 500 });
  }
}
