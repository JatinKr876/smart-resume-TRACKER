"use client";

import * as React from "react";
import {
  BookOpenCheck,
  Sparkles,
  Trash2,
  ChevronDown,
  ChevronUp,
  AlertCircle,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageLoader } from "@/components/ui/spinner";
import { formatRelativeDate, cn } from "@/lib/utils";
import type { DifficultyLevel, InterviewPrepSet } from "@/types/domain";

const ALL_CATEGORIES = [
  "Technical",
  "HR",
  "Project-Based",
  "Programming & DSA",
  "CS Fundamentals (OOPs / DBMS / OS)",
];

const DIFFICULTIES: DifficultyLevel[] = ["Beginner", "Intermediate", "Advanced"];

export default function InterviewPrepPage() {
  const [prepSets, setPrepSets] = React.useState<InterviewPrepSet[]>([]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [generating, setGenerating] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const [jobRole, setJobRole] = React.useState("Software Engineer");
  const [difficulty, setDifficulty] = React.useState<DifficultyLevel>("Intermediate");
  const [selectedCategories, setSelectedCategories] =
    React.useState<string[]>(ALL_CATEGORIES);
  const [questionCount, setQuestionCount] = React.useState(10);

  const [categoryFilter, setCategoryFilter] = React.useState<string>("All");
  const [openQuestions, setOpenQuestions] = React.useState<Record<string, boolean>>({});

  React.useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [prepRes, profileRes] = await Promise.all([
          fetch("/api/interview-prep", { cache: "no-store" }),
          fetch("/api/profile", { cache: "no-store" }),
        ]);
        const prepJson = await prepRes.json();
        if (!prepRes.ok) {
          throw new Error(prepJson.error || "Failed to load prep sets.");
        }
        if (!active) return;

        const list = (prepJson.prepSets ?? []) as InterviewPrepSet[];
        setPrepSets(list);
        if (list.length > 0) {
          setSelectedId((prev) =>
            prev && list.some((s) => s.id === prev) ? prev : list[0].id
          );
        }

        if (profileRes.ok) {
          const profileJson = await profileRes.json();
          if (active && profileJson.profile?.target_role) {
            setJobRole(profileJson.profile.target_role);
          }
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load interview prep."
          );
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

  function toggleCategory(cat: string) {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (selectedCategories.length === 0) {
      setError("Select at least one question category.");
      return;
    }

    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/interview-prep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_role: jobRole.trim() || "Software Engineer",
          difficulty,
          categories: selectedCategories,
          question_count: questionCount,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to generate prep set.");

      const created = json.prepSet as InterviewPrepSet;
      setPrepSets((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setCategoryFilter("All");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate interview questions."
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/interview-prep/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete prep set.");
      setPrepSets((prev) => {
        const next = prev.filter((s) => s.id !== id);
        if (selectedId === id) {
          setSelectedId(next[0]?.id ?? null);
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete prep set.");
    } finally {
      setDeletingId(null);
    }
  }

  const selected = prepSets.find((s) => s.id === selectedId) ?? null;
  const visibleQuestions = selected
    ? selected.questions.filter(
        (q) => categoryFilter === "All" || q.category === categoryFilter
      )
    : [];

  if (loading) {
    return <PageLoader label="Loading interview preparation..." />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-950">
          AI Interview Preparation
        </h1>
        <p className="mt-0.5 text-sm text-zinc-500">
          Generate personalized questions grounded in your uploaded resume, saved projects, target role, and difficulty level.
        </p>
      </div>

      {/* Generator Card */}
      <Card>
        <CardHeader>
          <CardTitle>Generate Personalized Question Bank</CardTitle>
          <CardDescription>
            Questions automatically pull context from your latest resume and saved projects.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleGenerate} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Target job role
                </label>
                <Input
                  value={jobRole}
                  onChange={(e) => setJobRole(e.target.value)}
                  placeholder="Software Engineer"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Difficulty level
                </label>
                <Select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                >
                  {DIFFICULTIES.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Question count
                </label>
                <Select
                  value={String(questionCount)}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                >
                  <option value="5">5 questions</option>
                  <option value="10">10 questions</option>
                  <option value="15">15 questions</option>
                </Select>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-zinc-700">
                Include topics
              </p>
              <div className="flex flex-wrap gap-2">
                {ALL_CATEGORIES.map((cat) => {
                  const active = selectedCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className={cn(
                        "rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                        active
                          ? "border-zinc-900 bg-zinc-900 text-white"
                          : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                      )}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <Button type="submit" loading={generating}>
              <Sparkles className="h-3.5 w-3.5" />
              {generating ? "Generating Questions..." : "Generate Prep Set"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {prepSets.length === 0 ? (
        <EmptyState
          icon={<BookOpenCheck className="h-5 w-5" />}
          title="No interview prep sets yet"
          description="Select a role, difficulty level, and topics above to generate personalized interview questions with model answers and explanations."
        />
      ) : (
        <div className="space-y-4">
          {/* Saved Sets Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {prepSets.map((set) => {
                const isSelected = set.id === selected?.id;
                return (
                  <button
                    key={set.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(set.id);
                      setCategoryFilter("All");
                    }}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      isSelected
                        ? "border-zinc-900 bg-zinc-900 text-white"
                        : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                    )}
                  >
                    <span>{set.job_role}</span>
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 text-[10px]",
                        isSelected ? "bg-zinc-800 text-zinc-200" : "bg-zinc-100 text-zinc-600"
                      )}
                    >
                      {set.difficulty}
                    </span>
                    <span className={isSelected ? "text-zinc-300" : "text-zinc-400"}>
                      {set.questions.length}Q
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
                Delete Set
              </Button>
            )}
          </div>

          {selected && (
            <Card>
              <CardHeader>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle>
                      {selected.job_role} · {selected.difficulty}
                    </CardTitle>
                    <CardDescription>
                      Generated {formatRelativeDate(selected.created_at)} ·{" "}
                      {selected.questions.length} questions
                    </CardDescription>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {["All", ...Array.from(new Set(selected.questions.map((q) => q.category)))].map(
                      (cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCategoryFilter(cat)}
                          className={cn(
                            "rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                            categoryFilter === cat
                              ? "bg-zinc-900 text-white"
                              : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                          )}
                        >
                          {cat}
                        </button>
                      )
                    )}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="divide-y divide-zinc-100 p-0">
                {visibleQuestions.map((item, idx) => {
                  const key = `${selected.id}-${item.id || idx}`;
                  const isOpen = Boolean(openQuestions[key]);
                  return (
                    <div key={key} className="px-5 py-4">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenQuestions((prev) => ({
                            ...prev,
                            [key]: !prev[key],
                          }))
                        }
                        className="flex w-full items-start justify-between gap-4 text-left cursor-pointer"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="neutral">{item.category}</Badge>
                            <span className="text-[11px] text-zinc-500">
                              Grounded in: {item.grounded_in}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-zinc-950">
                            {idx + 1}. {item.question}
                          </p>
                        </div>
                        <span className="mt-1 shrink-0 text-zinc-400">
                          {isOpen ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </span>
                      </button>

                      {isOpen && (
                        <div className="mt-4 space-y-3 rounded-md border border-zinc-200 bg-zinc-50 p-4 text-xs">
                          <div>
                            <p className="font-semibold text-zinc-950">
                              Suggested Answer
                            </p>
                            <p className="mt-1 leading-relaxed text-zinc-700 whitespace-pre-line">
                              {item.suggested_answer}
                            </p>
                          </div>

                          <div className="border-t border-zinc-200 pt-3">
                            <p className="font-semibold text-zinc-950">
                              Concept Explanation
                            </p>
                            <p className="mt-1 leading-relaxed text-zinc-600">
                              {item.explanation}
                            </p>
                          </div>

                          <div className="border-t border-zinc-200 pt-3">
                            <p className="font-semibold text-zinc-950">
                              Key Points Interviewers Look For
                            </p>
                            <ul className="mt-1.5 list-disc pl-4 space-y-1 text-zinc-700">
                              {(item.key_points ?? []).map((kp, kpIdx) => (
                                <li key={kpIdx}>{kp}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
