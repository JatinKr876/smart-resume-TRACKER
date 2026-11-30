import { requireApiAuth } from "@/lib/auth-guard";
import type {
  DashboardSummary,
  ProjectRecord,
  ResumeRecord,
  UserProfile,
} from "@/types/domain";

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth;

  const [
    profileRes,
    resumeRes,
    projectsRes,
    prepSetsRes,
    mockSessionsRes,
    activitiesRes,
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("resumes")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("projects")
      .select("*")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false }),
    supabase
      .from("interview_prep_sets")
      .select("id, questions")
      .eq("user_id", user.id),
    supabase
      .from("mock_interviews")
      .select("id, status, overall_score")
      .eq("user_id", user.id),
    supabase
      .from("activity_logs")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const profile = (profileRes.data as UserProfile | null) ?? null;
  const latestResume = (resumeRes.data as ResumeRecord | null) ?? null;
  const projects = (projectsRes.data as ProjectRecord[] | null) ?? [];
  const prepSets = prepSetsRes.data ?? [];
  const mockSessions = mockSessionsRes.data ?? [];

  const skillSet = new Set<string>();
  for (const skill of latestResume?.parsed_data?.skills ?? []) {
    if (skill.trim()) skillSet.add(skill.trim());
  }
  for (const project of projects) {
    for (const tech of project.technologies ?? []) {
      if (tech.trim()) skillSet.add(tech.trim());
    }
  }

  const totalPrepQuestions = prepSets.reduce((acc, set) => {
    const q = Array.isArray(set.questions) ? set.questions.length : 0;
    return acc + q;
  }, 0);

  const completedMocks = mockSessions.filter(
    (s) => s.status === "completed" && typeof s.overall_score === "number"
  );
  const averageMockScore =
    completedMocks.length > 0
      ? Math.round(
          completedMocks.reduce((sum, s) => sum + (s.overall_score ?? 0), 0) /
            completedMocks.length
        )
      : null;

  const recommendedImprovements: DashboardSummary["recommendedImprovements"] = [];

  if (!latestResume) {
    recommendedImprovements.push({
      title: "Upload your resume for ATS & content audit",
      detail:
        "Upload a PDF or DOCX resume to unlock section-by-section scoring and personalized interview questions.",
      href: "/resume",
      priority: "High",
    });
  } else {
    if (latestResume.overall_score < 75) {
      recommendedImprovements.push({
        title: `Raise your resume score (currently ${latestResume.overall_score}/100)`,
        detail:
          latestResume.analysis?.mistakes?.[0] ||
          latestResume.analysis?.ats_suggestions?.[0] ||
          "Review weak sections and ATS keyword gaps in the Resume Analyzer.",
        href: "/resume",
        priority: "High",
      });
    }
    for (const missing of (latestResume.analysis?.missing_information ?? []).slice(0, 2)) {
      recommendedImprovements.push({
        title: "Missing resume information",
        detail: missing,
        href: "/resume",
        priority: "Medium",
      });
    }
    for (const weak of (latestResume.analysis?.weak_sections ?? []).slice(0, 1)) {
      recommendedImprovements.push({
        title: `Improve ${weak.section} section`,
        detail: weak.fix,
        href: "/resume",
        priority: "Medium",
      });
    }
  }

  if (projects.length === 0) {
    recommendedImprovements.push({
      title: "Add your technical projects",
      detail:
        "Add at least 2 projects to generate ATS-ready resume bullets and project interview drills.",
      href: "/projects",
      priority: "High",
    });
  } else {
    const unanalyzedCount = projects.filter((p) => !p.ai_insights).length;
    if (unanalyzedCount > 0) {
      recommendedImprovements.push({
        title: `Analyze ${unanalyzedCount} project${unanalyzedCount > 1 ? "s" : ""} with AI`,
        detail:
          "Generate architecture explanations, interview pitches, and technical follow-up questions.",
        href: "/projects",
        priority: "Medium",
      });
    }
  }

  if (completedMocks.length === 0) {
    recommendedImprovements.push({
      title: "Complete your first AI mock interview",
      detail:
        "Practice answering role-specific questions and receive structured feedback on missing technical points.",
      href: "/mock-interview",
      priority: "Medium",
    });
  }

  const summary: DashboardSummary = {
    profile,
    latestResume,
    totalProjects: projects.length,
    analyzedProjects: projects.filter((p) => Boolean(p.ai_insights)).length,
    identifiedSkills: Array.from(skillSet).slice(0, 24),
    prepSetsCount: prepSets.length,
    totalPrepQuestions,
    completedMockInterviews: completedMocks.length,
    averageMockScore,
    recentActivities: activitiesRes.data ?? [],
    recommendedImprovements: recommendedImprovements.slice(0, 6),
  };

  return Response.json(summary);
}
