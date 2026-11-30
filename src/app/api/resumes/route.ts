import { NextRequest } from "next/server";
import { logUserActivity, requireApiAuth } from "@/lib/auth-guard";
import { analyzeResumeWithGemini } from "@/lib/gemini";
import { extractResumeTextFromFile } from "@/lib/resume-parser";

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth;
  const { data, error } = await supabase
    .from("resumes")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  return Response.json({ resumes: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { supabase, user } = auth;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json(
      { error: "Expected multipart/form-data with a resume file." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "Please select a PDF or DOCX file." }, { status: 400 });
  }

  const targetRoleInput = formData.get("targetRole");
  let targetRole =
    typeof targetRoleInput === "string" ? targetRoleInput.trim() : "";

  if (!targetRole) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("target_role")
      .eq("id", user.id)
      .maybeSingle();
    targetRole = profile?.target_role || "Software Engineer";
  }

  try {
    const extracted = await extractResumeTextFromFile(file);
    const aiResult = await analyzeResumeWithGemini(extracted.rawText, targetRole);

    const overallScore = Math.max(
      0,
      Math.min(100, Math.round(aiResult.analysis.overall_score))
    );
    const atsScore = Math.max(
      0,
      Math.min(100, Math.round(aiResult.analysis.ats_score))
    );

    const { data: resume, error: insertError } = await supabase
      .from("resumes")
      .insert({
        user_id: user.id,
        file_name: extracted.fileName,
        file_type: extracted.fileType,
        file_size: extracted.fileSize,
        raw_text: extracted.rawText,
        overall_score: overallScore,
        ats_score: atsScore,
        parsed_data: aiResult.parsed_data,
        analysis: {
          ...aiResult.analysis,
          overall_score: overallScore,
          ats_score: atsScore,
        },
      })
      .select("*")
      .single();

    if (insertError) {
      return Response.json({ error: insertError.message }, { status: 500 });
    }

    await logUserActivity(
      supabase,
      user.id,
      "resume_analyzed",
      `Analyzed resume "${extracted.fileName}" (${overallScore}/100)`,
      { resume_id: resume.id, overall_score: overallScore, ats_score: atsScore }
    );

    return Response.json({ resume }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to parse and analyze resume.";
    return Response.json({ error: message }, { status: 400 });
  }
}
