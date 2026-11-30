import { NextRequest } from "next/server";
import { logUserActivity, requireApiAuth } from "@/lib/auth-guard";

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth;
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  return Response.json({ profile });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const updates = {
    full_name:
      typeof body.full_name === "string" ? body.full_name.trim() || null : undefined,
    target_role:
      typeof body.target_role === "string"
        ? body.target_role.trim() || "Software Engineer"
        : undefined,
    experience_level:
      typeof body.experience_level === "string"
        ? body.experience_level.trim() || "Student / Intern"
        : undefined,
    college_or_company:
      typeof body.college_or_company === "string"
        ? body.college_or_company.trim() || null
        : undefined,
    graduation_year:
      typeof body.graduation_year === "string"
        ? body.graduation_year.trim() || null
        : undefined,
  };

  const { data: profile, error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", user.id)
    .select("*")
    .single();

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  await logUserActivity(supabase, user.id, "profile_updated", "Updated profile settings");

  return Response.json({ profile });
}
