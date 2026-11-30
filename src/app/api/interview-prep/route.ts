import { NextRequest } from "next/server";
import { logUserActivity, requireApiAuth } from "@/lib/auth-guard";
import { generateInterviewPrepWithGemini } from "@/lib/gemini";
import type {
  DifficultyLevel,
  ParsedResumeData,
  ProjectRecord,
} from "@/types/domain";

const DEFAULT_CATEGORIES = [
  "Technical",
  "HR",
  "Project-Based",
  "Programming & DSA",
  "CS Fundamentals (OOPs / DBMS / OS)",
];

const VALID_DIFFICULTIES: DifficultyLevel[] = [
  "Beginner",
  "Intermediate",
  "Advanced",
];

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth;
  const { data, error } = await supabase
    .from("interview_prep_sets")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  return Response.json({ prepSets: data ?? [] });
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

  const categories =
    Array.isArray(body.categories) && body.categories.length > 0
      ? body.categories.filter((c): c is string => typeof c === "string" && c.trim().length > 0)
      : DEFAULT_CATEGORIES;

  const questionCount =
    typeof body.question_count === "number" &&
    body.question_count >= 5 &&
    body.question_count <= 20
      ? Math.round(body.question_count)
      : 10;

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
    const questions = await generateInterviewPrepWithGemini({
      jobRole,
      difficulty,
      categories,
      questionCount,
      resumeData,
      projects,
    });

    const { data: prepSet, error: insertError } = await supabase
      .from("interview_prep_sets")
      .insert({
        user_id: user.id,
        job_role: jobRole,
        difficulty,
        categories,
        questions,
      })
      .select("*")
      .single();

    if (insertError) {
      return Response.json({ error: insertError.message }, { status: 500 });
    }

    await logUserActivity(
      supabase,
      user.id,
      "interview_prep_generated",
      `Generated ${questions.length} ${difficulty} prep questions for ${jobRole}`,
      { prep_set_id: prepSet.id }
    );

    return Response.json({ prepSet }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate interview prep set.";
    return Response.json({ error: message }, { status: 500 });
  }
}
