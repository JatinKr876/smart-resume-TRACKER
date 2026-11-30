import type { NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/auth-guard";

export async function DELETE(
  _req: NextRequest,
  ctx: RouteContext<"/api/interview-prep/[id]">
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("interview_prep_sets")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  return Response.json({ success: true });
}
