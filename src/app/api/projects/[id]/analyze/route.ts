import type { NextRequest } from "next/server";
import { logUserActivity, requireApiAuth } from "@/lib/auth-guard";
import { analyzeProjectWithGemini } from "@/lib/gemini";
import type { ProjectRecord } from "@/types/domain";

export async function POST(
  _req: NextRequest,
  ctx: RouteContext<"/api/projects/[id]/analyze">
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const { supabase, user } = auth;

  const [{ data: project, error: fetchError }, { data: profile }] =
    await Promise.all([
      supabase
        .from("projects")
        .select("*")
        .eq("id", id)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("profiles")
        .select("target_role")
        .eq("id", user.id)
        .maybeSingle(),
    ]);

  if (fetchError) {
    return Response.json({ error: fetchError.message }, { status: 500 });
  }
  if (!project) {
    return Response.json({ error: "Project not found." }, { status: 404 });
  }

  try {
    const insights = await analyzeProjectWithGemini(
      project as ProjectRecord,
      profile?.target_role || "Software Engineer"
    );

    const { data: updated, error: updateError } = await supabase
      .from("projects")
      .update({ ai_insights: insights })
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (updateError) {
      return Response.json({ error: updateError.message }, { status: 500 });
    }

    await logUserActivity(
      supabase,
      user.id,
      "project_analyzed",
      `Generated AI breakdown for "${project.title}"`,
      { project_id: project.id }
    );

    return Response.json({ project: updated });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to analyze project.";
    return Response.json({ error: message }, { status: 500 });
  }
}
