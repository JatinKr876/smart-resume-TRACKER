import type { NextRequest } from "next/server";
import { logUserActivity, requireApiAuth } from "@/lib/auth-guard";

export async function GET(
  _req: NextRequest,
  ctx: RouteContext<"/api/resumes/[id]">
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const { supabase, user } = auth;

  const { data: resume, error } = await supabase
    .from("resumes")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
  if (!resume) {
    return Response.json({ error: "Resume not found." }, { status: 404 });
  }

  return Response.json({ resume });
}

export async function DELETE(
  _req: NextRequest,
  ctx: RouteContext<"/api/resumes/[id]">
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("resumes")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  await logUserActivity(supabase, user.id, "resume_deleted", "Deleted a resume analysis");

  return Response.json({ success: true });
}
