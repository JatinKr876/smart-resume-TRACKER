"use client";

import * as React from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Sparkles,
  ExternalLink,
  FolderGit2,
  AlertCircle,
  Copy,
  Check,
  X,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageLoader } from "@/components/ui/spinner";
import { formatRelativeDate, cn } from "@/lib/utils";
import type { ProjectRecord } from "@/types/domain";

export default function ProjectsPage() {
  const [projects, setProjects] = React.useState<ProjectRecord[]>([]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [analyzingId, setAnalyzingId] = React.useState<string | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState<string | null>(null);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [technologies, setTechnologies] = React.useState("");
  const [githubUrl, setGithubUrl] = React.useState("");
  const [liveUrl, setLiveUrl] = React.useState("");

  React.useEffect(() => {
    let active = true;
    async function init() {
      try {
        const res = await fetch("/api/projects", { cache: "no-store" });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load projects.");
        if (!active) return;

        const list = (json.projects ?? []) as ProjectRecord[];
        setProjects(list);
        if (list.length > 0) {
          setSelectedId((prev) =>
            prev && list.some((p) => p.id === prev) ? prev : list[0].id
          );
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load projects.");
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

  function openNewForm() {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setTechnologies("");
    setGithubUrl("");
    setLiveUrl("");
    setError(null);
    setFormOpen(true);
  }

  function openEditForm(project: ProjectRecord) {
    setEditingId(project.id);
    setTitle(project.title);
    setDescription(project.description);
    setTechnologies((project.technologies ?? []).join(", "));
    setGithubUrl(project.github_url || "");
    setLiveUrl(project.live_url || "");
    setError(null);
    setFormOpen(true);
  }

  async function handleSaveProject(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      setError("Project title and description are required.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        technologies,
        github_url: githubUrl.trim() || null,
        live_url: liveUrl.trim() || null,
      };

      const res = await fetch(
        editingId ? `/api/projects/${editingId}` : "/api/projects",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save project.");

      const saved = json.project as ProjectRecord;
      if (editingId) {
        setProjects((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
      } else {
        setProjects((prev) => [saved, ...prev]);
      }
      setSelectedId(saved.id);
      setFormOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save project.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProject(id: string) {
    setDeletingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete project.");
      setProjects((prev) => {
        const next = prev.filter((p) => p.id !== id);
        if (selectedId === id) {
          setSelectedId(next[0]?.id ?? null);
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete project.");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleAnalyzeProject(id: string) {
    setAnalyzingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${id}/analyze`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to analyze project.");
      const updated = json.project as ProjectRecord;
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze project.");
    } finally {
      setAnalyzingId(null);
    }
  }

  function handleCopy(text: string) {
    navigator.clipboard?.writeText(text);
    setCopied(text);
    setTimeout(() => setCopied(null), 1600);
  }

  const selected = projects.find((p) => p.id === selectedId) ?? null;

  if (loading) {
    return <PageLoader label="Loading projects..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-950">
            Project Assistant
          </h1>
          <p className="mt-0.5 text-sm text-zinc-500">
            Document your projects, generate ATS resume bullets, understand architecture, and prepare project interview answers.
          </p>
        </div>
        <Button onClick={openNewForm} size="sm">
          <Plus className="h-3.5 w-3.5" />
          Add Project
        </Button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Add / Edit Modal Card */}
      {formOpen && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>
                {editingId ? "Edit Project" : "Add New Project"}
              </CardTitle>
              <CardDescription>
                Include accurate technologies and links so AI insights match your actual build.
              </CardDescription>
            </div>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 cursor-pointer"
              aria-label="Close form"
            >
              <X className="h-4 w-4" />
            </button>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProject} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                    Project title *
                  </label>
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Real-Time Collaborative Code Editor"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                    Technologies (comma-separated)
                  </label>
                  <Input
                    value={technologies}
                    onChange={(e) => setTechnologies(e.target.value)}
                    placeholder="Next.js, TypeScript, WebSockets, PostgreSQL, Redis"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Project description *
                </label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the problem you solved, core features, data flow, and any measurable outcomes."
                  rows={4}
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                    GitHub URL (optional)
                  </label>
                  <Input
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/username/repo"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                    Live project URL (optional)
                  </label>
                  <Input
                    value={liveUrl}
                    onChange={(e) => setLiveUrl(e.target.value)}
                    placeholder="https://your-project.vercel.app"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Button type="submit" loading={saving}>
                  {editingId ? "Save Changes" : "Create Project"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setFormOpen(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {projects.length === 0 ? (
        <EmptyState
          icon={<FolderGit2 className="h-5 w-5" />}
          title="No projects added yet"
          description="Add your academic, hackathon, or personal projects to generate resume bullet points, architecture notes, and interview questions."
          action={
            <Button onClick={openNewForm} size="sm">
              <Plus className="h-3.5 w-3.5" />
              Add your first project
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Project List */}
          <div className="space-y-2 lg:col-span-4">
            {projects.map((p) => {
              const isSelected = p.id === selected?.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedId(p.id)}
                  className={cn(
                    "w-full rounded-lg border p-4 text-left transition-colors cursor-pointer",
                    isSelected
                      ? "border-zinc-900 bg-white ring-1 ring-zinc-900"
                      : "border-zinc-200 bg-white hover:border-zinc-300"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-zinc-950 line-clamp-1">
                      {p.title}
                    </h3>
                    {p.ai_insights ? (
                      <Badge variant="success">Analyzed</Badge>
                    ) : (
                      <Badge variant="neutral">Draft</Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-zinc-500 line-clamp-2">
                    {p.description}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {(p.technologies ?? []).slice(0, 4).map((tech) => (
                      <span
                        key={tech}
                        className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Selected Project Detail & AI Insights */}
          <div className="lg:col-span-8 space-y-4">
            {selected && (
              <>
                <Card>
                  <CardHeader>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <CardTitle className="text-base">{selected.title}</CardTitle>
                        <CardDescription>
                          Updated {formatRelativeDate(selected.updated_at)}
                        </CardDescription>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          loading={analyzingId === selected.id}
                          onClick={() => handleAnalyzeProject(selected.id)}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {selected.ai_insights ? "Re-analyze with AI" : "Analyze with AI"}
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openEditForm(selected)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          loading={deletingId === selected.id}
                          onClick={() => handleDeleteProject(selected.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-sm leading-relaxed text-zinc-700">
                      {selected.description}
                    </p>

                    <div className="flex flex-wrap gap-1.5">
                      {(selected.technologies ?? []).map((tech) => (
                        <Badge key={tech}>{tech}</Badge>
                      ))}
                    </div>

                    {(selected.github_url || selected.live_url) && (
                      <div className="flex flex-wrap gap-3 pt-1 text-xs">
                        {selected.github_url && (
                          <a
                            href={selected.github_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-zinc-700 hover:text-zinc-950 underline"
                          >
                            GitHub Repository
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        {selected.live_url && (
                          <a
                            href={selected.live_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-zinc-700 hover:text-zinc-950 underline"
                          >
                            Live Deployment
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {!selected.ai_insights ? (
                  <Card>
                    <CardContent className="py-10 text-center">
                      <Sparkles className="mx-auto h-5 w-5 text-zinc-400" />
                      <p className="mt-2 text-sm font-medium text-zinc-950">
                        AI insights not generated yet
                      </p>
                      <p className="mt-1 text-xs text-zinc-500">
                        Click &ldquo;Analyze with AI&rdquo; above to generate resume bullets, architecture explanation, interview pitch, and project questions.
                      </p>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-4">
                    {/* Resume Bullets */}
                    <Card>
                      <CardHeader>
                        <CardTitle>Resume Bullet Points</CardTitle>
                        <CardDescription>
                          ATS-ready bullets tailored from your project description
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        {selected.ai_insights.resume_bullets.map((bullet, idx) => (
                          <div
                            key={idx}
                            className="flex items-start justify-between gap-3 rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-xs leading-relaxed text-zinc-800"
                          >
                            <span>• {bullet}</span>
                            <button
                              type="button"
                              onClick={() => handleCopy(bullet)}
                              className="shrink-0 text-zinc-400 hover:text-zinc-900 cursor-pointer"
                              title="Copy bullet"
                            >
                              {copied === bullet ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        ))}
                      </CardContent>
                    </Card>

                    {/* How to explain in interview */}
                    <Card>
                      <CardHeader>
                        <CardTitle>How to Explain This Project in Interviews</CardTitle>
                        <CardDescription>
                          Structured 60-90 second walkthrough (Problem → Architecture → Challenge → Result)
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <p className="text-xs leading-relaxed text-zinc-700 whitespace-pre-line">
                          {selected.ai_insights.how_to_explain_in_interview}
                        </p>
                      </CardContent>
                    </Card>

                    {/* Architecture & Features */}
                    <div className="grid gap-4 md:grid-cols-2">
                      <Card>
                        <CardHeader>
                          <CardTitle>Architecture &amp; Working</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3 text-xs text-zinc-700 leading-relaxed">
                          <p>{selected.ai_insights.architecture_explanation}</p>
                          <div className="border-t border-zinc-100 pt-3">
                            <p className="mb-1.5 font-semibold text-zinc-950">
                              Key Features &amp; Flow
                            </p>
                            <ul className="list-disc pl-4 space-y-1">
                              {selected.ai_insights.features_and_working.map((f, i) => (
                                <li key={i}>{f}</li>
                              ))}
                            </ul>
                          </div>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader>
                          <CardTitle>Technology Breakdown</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2.5 text-xs">
                          {selected.ai_insights.technologies_breakdown.map((tb, i) => (
                            <div
                              key={i}
                              className="rounded-md border border-zinc-200 p-2.5"
                            >
                              <p className="font-semibold text-zinc-950">
                                {tb.technology}
                              </p>
                              <p className="mt-0.5 text-zinc-600 leading-relaxed">
                                {tb.role_in_project}
                              </p>
                            </div>
                          ))}
                        </CardContent>
                      </Card>
                    </div>

                    {/* Technical Interview Questions */}
                    <Card>
                      <CardHeader>
                        <CardTitle>Project-Based Technical Interview Questions</CardTitle>
                        <CardDescription>
                          Questions interviewers are likely to ask about this project
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="divide-y divide-zinc-100 p-0">
                        {selected.ai_insights.interview_questions.map((iq, idx) => (
                          <div key={idx} className="px-5 py-4 space-y-1.5 text-xs">
                            <p className="font-semibold text-zinc-950">
                              {idx + 1}. {iq.question}
                            </p>
                            <p className="text-zinc-500">
                              <span className="font-medium text-zinc-700">
                                What it tests:
                              </span>{" "}
                              {iq.intent}
                            </p>
                            <p className="text-zinc-700 leading-relaxed">
                              <span className="font-medium text-zinc-900">
                                How to answer:
                              </span>{" "}
                              {iq.suggested_approach}
                            </p>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
