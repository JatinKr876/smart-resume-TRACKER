"use client";

import * as React from "react";
import {
  Upload,
  FileText,
  Trash2,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageLoader } from "@/components/ui/spinner";
import { formatBytes, formatRelativeDate, getScoreTone, cn } from "@/lib/utils";
import type { ResumeRecord } from "@/types/domain";

type DetailTab = "audit" | "suggestions" | "extracted" | "raw";

export default function ResumeAnalyzerPage() {
  const [resumes, setResumes] = React.useState<ResumeRecord[]>([]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [uploading, setUploading] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [activeTab, setActiveTab] = React.useState<DetailTab>("audit");

  const [file, setFile] = React.useState<File | null>(null);
  const [targetRole, setTargetRole] = React.useState("");
  const [dragActive, setDragActive] = React.useState(false);
  const [copiedText, setCopiedText] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [resumesRes, profileRes] = await Promise.all([
          fetch("/api/resumes", { cache: "no-store" }),
          fetch("/api/profile", { cache: "no-store" }),
        ]);
        const resumesJson = await resumesRes.json();
        if (!resumesRes.ok) {
          throw new Error(resumesJson.error || "Failed to load resumes.");
        }
        if (!active) return;

        const list = (resumesJson.resumes ?? []) as ResumeRecord[];
        setResumes(list);
        if (list.length > 0) {
          setSelectedId((prev) =>
            prev && list.some((r) => r.id === prev) ? prev : list[0].id
          );
        }

        if (profileRes.ok) {
          const profileJson = await profileRes.json();
          if (active && profileJson.profile?.target_role) {
            setTargetRole((prev) => prev || profileJson.profile.target_role);
          }
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load resumes.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  function validateAndSelectFile(candidate: File | null) {
    if (!candidate) return;
    const lower = candidate.name.toLowerCase();
    if (!lower.endsWith(".pdf") && !lower.endsWith(".docx")) {
      setError("Please select a PDF (.pdf) or Word (.docx) file.");
      return;
    }
    if (candidate.size > 5 * 1024 * 1024) {
      setError("File exceeds the 5 MB maximum size.");
      return;
    }
    setError(null);
    setFile(candidate);
  }

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Select a PDF or DOCX resume file first.");
      return;
    }

    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      if (targetRole.trim()) {
        formData.append("targetRole", targetRole.trim());
      }

      const res = await fetch("/api/resumes", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to analyze resume.");
      }

      const created = json.resume as ResumeRecord;
      setResumes((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setActiveTab("audit");
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Resume analysis failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/resumes/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete resume.");

      setResumes((prev) => {
        const next = prev.filter((r) => r.id !== id);
        if (selectedId === id) {
          setSelectedId(next[0]?.id ?? null);
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete resume.");
    } finally {
      setDeletingId(null);
    }
  }

  function handleCopy(value: string) {
    navigator.clipboard?.writeText(value);
    setCopiedText(value);
    setTimeout(() => setCopiedText(null), 1600);
  }

  const selected = resumes.find((r) => r.id === selectedId) ?? null;

  if (loading) {
    return <PageLoader label="Loading resume analyzer..." />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-950">
          Resume Analyzer
        </h1>
        <p className="mt-0.5 text-sm text-zinc-500">
          Upload a PDF or DOCX resume to audit structure, ATS readiness, skills, and project phrasing grounded strictly in your real content.
        </p>
      </div>

      {/* Upload Form */}
      <Card>
        <CardHeader>
          <CardTitle>Upload &amp; Analyze Resume</CardTitle>
          <CardDescription>
            Supports text-based PDF and DOCX files up to 5 MB. We never invent experience or metrics.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleAnalyze} className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                validateAndSelectFile(e.dataTransfer.files?.[0] ?? null);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-6 py-8 text-center transition-colors",
                dragActive
                  ? "border-zinc-900 bg-zinc-100/70"
                  : "border-zinc-300 bg-zinc-50/50 hover:border-zinc-400 hover:bg-zinc-50"
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                onChange={(e) => validateAndSelectFile(e.target.files?.[0] ?? null)}
              />
              <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-600">
                <Upload className="h-4 w-4" />
              </div>
              {file ? (
                <div className="space-y-1">
                  <p className="text-sm font-medium text-zinc-950">{file.name}</p>
                  <p className="text-xs text-zinc-500">
                    {formatBytes(file.size)} · Click to replace file
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-sm font-medium text-zinc-900">
                    Click to choose a file or drag and drop
                  </p>
                  <p className="text-xs text-zinc-500">PDF or DOCX (max 5 MB)</p>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Target role for ATS &amp; keyword audit
                </label>
                <Input
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="e.g. Software Engineer, Backend Developer, Data Analyst"
                />
              </div>
              <Button type="submit" loading={uploading} disabled={!file}>
                {uploading ? "Extracting & Analyzing..." : "Analyze Resume"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Saved Resumes Selector + Detail View */}
      {resumes.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No resumes analyzed yet"
          description="Upload your current resume above to get an ATS score, section breakdown, and specific phrasing improvements."
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {resumes.map((r) => {
                const isSelected = r.id === selected?.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedId(r.id)}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      isSelected
                        ? "border-zinc-900 bg-zinc-900 text-white"
                        : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                    )}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span className="max-w-[180px] truncate">{r.file_name}</span>
                    <span
                      className={cn(
                        "tabular-nums",
                        isSelected ? "text-zinc-300" : "text-zinc-400"
                      )}
                    >
                      {r.overall_score}/100
                    </span>
                  </button>
                );
              })}
            </div>

            {selected && (
              <Button
                variant="danger"
                size="sm"
                loading={deletingId === selected.id}
                onClick={() => handleDelete(selected.id)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </Button>
            )}
          </div>

          {selected && (
            <>
              {/* Score Overview */}
              <div className="grid gap-4 md:grid-cols-3">
                <Card>
                  <CardContent className="p-4">
                    <span className="text-xs font-medium text-zinc-500">
                      Overall Resume Score
                    </span>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="text-3xl font-semibold tabular-nums text-zinc-950">
                        {selected.overall_score}
                      </span>
                      <span className="text-xs text-zinc-400">/ 100</span>
                      <Badge className={getScoreTone(selected.overall_score).badge}>
                        {getScoreTone(selected.overall_score).label}
                      </Badge>
                    </div>
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                      <div
                        className={`h-full rounded-full ${getScoreTone(selected.overall_score).bar}`}
                        style={{ width: `${selected.overall_score}%` }}
                      />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-4">
                    <span className="text-xs font-medium text-zinc-500">
                      ATS Compatibility
                    </span>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="text-3xl font-semibold tabular-nums text-zinc-950">
                        {selected.ats_score}
                      </span>
                      <span className="text-xs text-zinc-400">/ 100</span>
                      <Badge className={getScoreTone(selected.ats_score).badge}>
                        {getScoreTone(selected.ats_score).label}
                      </Badge>
                    </div>
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                      <div
                        className={`h-full rounded-full ${getScoreTone(selected.ats_score).bar}`}
                        style={{ width: `${selected.ats_score}%` }}
                      />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-4">
                    <span className="text-xs font-medium text-zinc-500">
                      Document Info
                    </span>
                    <p className="mt-2 truncate text-sm font-medium text-zinc-950">
                      {selected.file_name}
                    </p>
                    <p className="mt-1 text-xs text-zinc-500">
                      {selected.file_type.toUpperCase()} · {formatBytes(selected.file_size)} ·{" "}
                      {formatRelativeDate(selected.created_at)}
                    </p>
                    <p className="mt-2 text-xs text-zinc-600 line-clamp-2">
                      {selected.analysis.executive_verdict}
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Detail Tabs */}
              <div className="flex flex-wrap items-center gap-1 border-b border-zinc-200 pb-2">
                {(
                  [
                    { id: "audit", label: "Audit & Gaps" },
                    { id: "suggestions", label: "Improvements & ATS" },
                    { id: "extracted", label: "Parsed Sections" },
                    { id: "raw", label: "Raw Extracted Text" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      activeTab === tab.id
                        ? "bg-zinc-900 text-white"
                        : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Tab 1: Audit & Gaps */}
              {activeTab === "audit" && (
                <div className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>Section-by-Section Breakdown</CardTitle>
                      <CardDescription>
                        Evaluation of structure, skills, education, projects, experience, and achievements
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="p-0 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
                          <tr>
                            <th className="px-5 py-2.5 font-medium">Section</th>
                            <th className="px-5 py-2.5 font-medium">Score</th>
                            <th className="px-5 py-2.5 font-medium">Status</th>
                            <th className="px-5 py-2.5 font-medium">Assessment</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {(selected.analysis.section_scores ?? []).map((row) => (
                            <tr key={row.section}>
                              <td className="px-5 py-3 font-medium text-zinc-950 whitespace-nowrap">
                                {row.section}
                              </td>
                              <td className="px-5 py-3 tabular-nums text-zinc-700 whitespace-nowrap">
                                {row.score}/100
                              </td>
                              <td className="px-5 py-3 whitespace-nowrap">
                                <Badge
                                  variant={
                                    row.status === "Strong"
                                      ? "success"
                                      : row.status === "Needs Work"
                                      ? "warning"
                                      : "danger"
                                  }
                                >
                                  {row.status}
                                </Badge>
                              </td>
                              <td className="px-5 py-3 text-zinc-600 leading-relaxed">
                                {row.notes}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </CardContent>
                  </Card>

                  <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                      <CardHeader>
                        <CardTitle>Mistakes Detected</CardTitle>
                      </CardHeader>
                      <CardContent>
                        {(selected.analysis.mistakes ?? []).length === 0 ? (
                          <p className="text-xs text-zinc-500">
                            No critical formatting or phrasing mistakes detected.
                          </p>
                        ) : (
                          <ul className="space-y-2 text-xs text-zinc-700">
                            {selected.analysis.mistakes.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-600 mt-0.5" />
                                <span className="leading-relaxed">{item}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle>Missing Information</CardTitle>
                      </CardHeader>
                      <CardContent>
                        {(selected.analysis.missing_information ?? []).length === 0 ? (
                          <p className="text-xs text-zinc-500">
                            All standard resume sections and contact elements are present.
                          </p>
                        ) : (
                          <ul className="space-y-2 text-xs text-zinc-700">
                            {selected.analysis.missing_information.map((item, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 mt-0.5" />
                                <span className="leading-relaxed">{item}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </CardContent>
                    </Card>
                  </div>

                  <Card>
                    <CardHeader>
                      <CardTitle>Weak Sections &amp; Concrete Fixes</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                      {(selected.analysis.weak_sections ?? []).length === 0 ? (
                        <p className="p-5 text-xs text-zinc-500">
                          No weak sections flagged.
                        </p>
                      ) : (
                        <div className="divide-y divide-zinc-100">
                          {selected.analysis.weak_sections.map((weak, idx) => (
                            <div key={idx} className="px-5 py-4 space-y-1">
                              <p className="text-xs font-semibold text-zinc-950">
                                {weak.section}
                              </p>
                              <p className="text-xs text-zinc-600">
                                <span className="font-medium text-zinc-800">Issue:</span>{" "}
                                {weak.issue}
                              </p>
                              <p className="text-xs text-zinc-700">
                                <span className="font-medium text-emerald-700">Fix:</span>{" "}
                                {weak.fix}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* Tab 2: Suggestions & ATS */}
              {activeTab === "suggestions" && (
                <div className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>Professional Summary Suggestions</CardTitle>
                      <CardDescription>
                        Tailored strictly from your existing resume facts
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2.5">
                      {(selected.analysis.summary_suggestions ?? []).map((s, idx) => (
                        <div
                          key={idx}
                          className="flex items-start justify-between gap-3 rounded-md border border-zinc-200 bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-800"
                        >
                          <span>{s}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(s)}
                            className="shrink-0 rounded p-1 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900 cursor-pointer"
                            title="Copy suggestion"
                          >
                            {copiedText === s ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                      <CardHeader>
                        <CardTitle>Skills Organization &amp; Role Keywords</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4 text-xs">
                        <div>
                          <p className="mb-1.5 font-medium text-zinc-700">
                            Present core skills
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {(selected.analysis.skill_suggestions?.present_core_skills ?? []).map(
                              (skill) => (
                                <Badge key={skill} variant="neutral">
                                  {skill}
                                </Badge>
                              )
                            )}
                          </div>
                        </div>

                        <div>
                          <p className="mb-1.5 font-medium text-zinc-700">
                            Grouping recommendations
                          </p>
                          <ul className="space-y-1.5 text-zinc-600">
                            {(
                              selected.analysis.skill_suggestions?.grouping_recommendations ?? []
                            ).map((g, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-zinc-500 mt-0.5" />
                                <span>{g}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <p className="mb-1.5 font-medium text-zinc-700">
                            Role keywords to consider (only add if you actually know them)
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {(
                              selected.analysis.skill_suggestions?.missing_role_keywords ?? []
                            ).map((kw) => (
                              <Badge key={kw} variant="warning">
                                {kw}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle>ATS-Friendly Improvements</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="space-y-2 text-xs text-zinc-700">
                          {(selected.analysis.ats_suggestions ?? []).map((item, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 mt-0.5" />
                              <span className="leading-relaxed">{item}</span>
                            </li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  </div>

                  <Card>
                    <CardHeader>
                      <CardTitle>Project Description Improvements</CardTitle>
                      <CardDescription>
                        Rewritten bullets for projects found in your resume (replace [X%] placeholders with your real metrics)
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {(selected.analysis.project_suggestions ?? []).length === 0 ? (
                        <p className="text-xs text-zinc-500">
                          No project-specific rewrites were returned. Add projects in the Project Assistant for detailed bullets.
                        </p>
                      ) : (
                        selected.analysis.project_suggestions.map((proj, idx) => (
                          <div
                            key={idx}
                            className="rounded-md border border-zinc-200 p-4 space-y-2"
                          >
                            <div className="flex items-center justify-between">
                              <h4 className="text-xs font-semibold text-zinc-950">
                                {proj.project_name}
                              </h4>
                            </div>
                            <p className="text-xs text-zinc-500">
                              Issue: {proj.current_issue}
                            </p>
                            <ul className="space-y-1.5 pt-1">
                              {proj.improved_bullets.map((bullet, bIdx) => (
                                <li
                                  key={bIdx}
                                  className="flex items-start justify-between gap-2 rounded bg-zinc-50 px-2.5 py-2 text-xs text-zinc-800"
                                >
                                  <span>• {bullet}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(bullet)}
                                    className="shrink-0 text-zinc-400 hover:text-zinc-900 cursor-pointer"
                                  >
                                    {copiedText === bullet ? (
                                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                                    ) : (
                                      <Copy className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* Tab 3: Parsed Structured Data */}
              {activeTab === "extracted" && (
                <div className="grid gap-4 lg:grid-cols-2">
                  <Card>
                    <CardHeader>
                      <CardTitle>Profile, Skills &amp; Achievements</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4 text-xs">
                      <div>
                        <p className="font-medium text-zinc-500">Candidate</p>
                        <p className="mt-0.5 text-sm font-semibold text-zinc-950">
                          {selected.parsed_data.candidate_name || "Not detected"}
                        </p>
                        {selected.parsed_data.headline && (
                          <p className="text-zinc-600">{selected.parsed_data.headline}</p>
                        )}
                      </div>

                      {selected.parsed_data.summary && (
                        <div>
                          <p className="font-medium text-zinc-500">Summary</p>
                          <p className="mt-1 leading-relaxed text-zinc-700">
                            {selected.parsed_data.summary}
                          </p>
                        </div>
                      )}

                      <div>
                        <p className="mb-1.5 font-medium text-zinc-500">Extracted Skills</p>
                        <div className="flex flex-wrap gap-1.5">
                          {(selected.parsed_data.skills ?? []).map((skill) => (
                            <Badge key={skill}>{skill}</Badge>
                          ))}
                        </div>
                      </div>

                      <div>
                        <p className="mb-1.5 font-medium text-zinc-500">Achievements</p>
                        {(selected.parsed_data.achievements ?? []).length === 0 ? (
                          <p className="text-zinc-400">None listed</p>
                        ) : (
                          <ul className="list-disc pl-4 space-y-1 text-zinc-700">
                            {selected.parsed_data.achievements.map((a, idx) => (
                              <li key={idx}>{a}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Education, Experience &amp; Projects</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4 text-xs">
                      <div>
                        <p className="mb-1.5 font-medium text-zinc-500">Education</p>
                        {(selected.parsed_data.education ?? []).length === 0 ? (
                          <p className="text-zinc-400">None detected</p>
                        ) : (
                          <div className="space-y-2">
                            {selected.parsed_data.education.map((ed, idx) => (
                              <div key={idx} className="rounded border border-zinc-200 p-2.5">
                                <p className="font-medium text-zinc-950">{ed.degree}</p>
                                <p className="text-zinc-600">
                                  {ed.institution} · {ed.period}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div>
                        <p className="mb-1.5 font-medium text-zinc-500">Experience</p>
                        {(selected.parsed_data.experience ?? []).length === 0 ? (
                          <p className="text-zinc-400">None detected</p>
                        ) : (
                          <div className="space-y-2">
                            {selected.parsed_data.experience.map((exp, idx) => (
                              <div key={idx} className="rounded border border-zinc-200 p-2.5">
                                <p className="font-medium text-zinc-950">
                                  {exp.role} — {exp.organization}
                                </p>
                                <p className="text-zinc-500">{exp.period}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div>
                        <p className="mb-1.5 font-medium text-zinc-500">Projects</p>
                        {(selected.parsed_data.projects ?? []).length === 0 ? (
                          <p className="text-zinc-400">None detected</p>
                        ) : (
                          <div className="space-y-2">
                            {selected.parsed_data.projects.map((p, idx) => (
                              <div key={idx} className="rounded border border-zinc-200 p-2.5">
                                <p className="font-medium text-zinc-950">{p.name}</p>
                                <p className="text-zinc-500">
                                  {p.technologies.join(", ")}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* Tab 4: Raw Text */}
              {activeTab === "raw" && (
                <Card>
                  <CardHeader>
                    <CardTitle>Extracted Resume Text</CardTitle>
                    <CardDescription>
                      Exact text parsed from {selected.file_name} before AI analysis
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <pre className="max-h-[460px] overflow-auto whitespace-pre-wrap rounded-md border border-zinc-200 bg-zinc-50 p-4 font-mono text-xs leading-relaxed text-zinc-800">
                      {selected.raw_text}
                    </pre>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
