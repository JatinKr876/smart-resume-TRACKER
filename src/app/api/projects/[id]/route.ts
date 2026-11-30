import type { NextRequest } from "next/server";
import { logUserActivity, requireApiAuth } from "@/lib/auth-guard";

function parseTechnologies(input: unknown): string[] | undefined {
  if (input === undefined) return undefined;
  if (Array.isArray(input)) {
    return input
      .map((item) => (typeof item === "string" ? item.trim() : ""))
      .filter(Boolean);
  }
  if (typeof input === "string") {
    return input
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeOptionalUrl(input: unknown): string | null | undefined {
  if (input === undefined) return undefined;
  if (typeof input !== "string") return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
    return url.toString();
  } catch {
    return trimmed;
  }
}

export async function PATCH(
  request: NextRequest,
  ctx: RouteContext<"/api/projects/[id]">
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

  const title = typeof body.title === "string" ? body.title.trim() : undefined;
  const description =
    typeof body.description === "string" ? body.description.trim() : undefined;
  const technologies = parseTechnologies(body.technologies);
  const github_url = normalizeOptionalUrl(body.github_url);
  const live_url = normalizeOptionalUrl(body.live_url);

  if (title !== undefined && !title) {
    return Response.json({ error: "Title cannot be empty." }, { status: 400 });
  }
  if (description !== undefined && !description) {
    return Response.json({ error: "Description cannot be empty." }, { status: 400 });
  }

  const { data: project, error } = await supabase
    .from("projects")
    .update({
      title,
      description,
      technologies,
      github_url,
      live_url,
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .maybeSingle();

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
  if (!project) {
    return Response.json({ error: "Project not found." }, { status: 404 });
  }

  await logUserActivity(
    supabase,
    user.id,
    "project_updated",
    `Updated project "${project.title}"`,
    { project_id: project.id }
  );

  return Response.json({ project });
}

export async function DELETE(
  _req: NextRequest,
  ctx: RouteContext<"/api/projects/[id]">
) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("projects")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  await logUserActivity(supabase, user.id, "project_deleted", "Deleted a project");

  return Response.json({ success: true });
}
