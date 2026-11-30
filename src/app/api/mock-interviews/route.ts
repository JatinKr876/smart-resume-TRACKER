import { NextRequest } from "next/server";
import { logUserActivity, requireApiAuth } from "@/lib/auth-guard";
import { generateMockInterviewQuestionsWithGemini } from "@/lib/gemini";
import type {
  DifficultyLevel,
  ParsedResumeData,
  ProjectRecord,
} from "@/types/domain";

const VALID_DIFFICULTIES: DifficultyLevel[] = [
  "Beginner",
  "Intermediate",
  "Advanced",
];

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth;
  const { data: sessions, error } = await supabase
    .from("mock_interviews")
    .select("*, mock_interview_turns(*)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  const normalized = (sessions ?? []).map((s) => ({
    ...s,
    turns: Array.isArray(s.mock_interview_turns)
      ? [...s.mock_interview_turns].sort((a, b) => a.turn_index - b.turn_index)
      : [],
  }));

  return Response.json({ sessions: normalized });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const jobRoleInput =
    typeof body.job_role === "string" ? body.job_role.trim() : "";
  const difficultyInput =
    typeof body.difficulty === "string" ? body.difficulty.trim() : "Intermediate";
  const difficulty: DifficultyLevel = VALID_DIFFICULTIES.includes(
    difficultyInput as DifficultyLevel
  )
    ? (difficultyInput as DifficultyLevel)
    : "Intermediate";
  const focusArea =
    typeof body.focus_area === "string" && body.focus_area.trim()
      ? body.focus_area.trim()
      : "Mixed (Technical, Projects & HR)";
  const questionCount =
    typeof body.question_count === "number" &&
    body.question_count >= 3 &&
    body.question_count <= 8
      ? Math.round(body.question_count)
      : 5;

  const [profileRes, resumeRes, projectsRes] = await Promise.all([
    supabase.from("profiles").select("target_role").eq("id", user.id).maybeSingle(),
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

  const jobRole = jobRoleInput || profileRes.data?.target_role || "Software Engineer";
  const resumeData = (resumeRes.data?.parsed_data as ParsedResumeData | null) ?? null;
  const projects = (projectsRes.data as ProjectRecord[] | null) ?? [];

  try {
    const generatedQuestions = await generateMockInterviewQuestionsWithGemini({
      jobRole,
      difficulty,
      focusArea,
      questionCount,
      resumeData,
      projects,
    });

    if (generatedQuestions.length === 0) {
      return Response.json(
        { error: "Failed to generate mock interview questions." },
        { status: 500 }
      );
    }

    const { data: session, error: sessionError } = await supabase
      .from("mock_interviews")
      .insert({
        user_id: user.id,
        job_role: jobRole,
        difficulty,
        focus_area: focusArea,
        status: "in_progress",
      })
      .select("*")
      .single();

    if (sessionError) {
      return Response.json({ error: sessionError.message }, { status: 500 });
    }

    const turnsToInsert = generatedQuestions.map((q, idx) => ({
      session_id: session.id,
      user_id: user.id,
      turn_index: idx,
      question_text: q.question_text,
      category: q.category,
    }));

    const { data: turns, error: turnsError } = await supabase
      .from("mock_interview_turns")
      .insert(turnsToInsert)
      .select("*")
      .order("turn_index", { ascending: true });

    if (turnsError) {
      return Response.json({ error: turnsError.message }, { status: 500 });
    }

    await logUserActivity(
      supabase,
      user.id,
      "mock_interview_started",
      `Started ${difficulty} mock interview for ${jobRole}`,
      { session_id: session.id }
    );

    return Response.json(
      { session: { ...session, turns: turns ?? [] } },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to start mock interview.";
    return Response.json({ error: message }, { status: 500 });
  }
}
