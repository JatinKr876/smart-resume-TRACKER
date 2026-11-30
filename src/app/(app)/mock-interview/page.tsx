"use client";

import * as React from "react";
import {
  Mic,
  Play,
  Send,
  CheckCircle2,
  AlertCircle,
  Trash2,
  ArrowRight,
  PlusCircle,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageLoader } from "@/components/ui/spinner";
import { formatRelativeDate, getScoreTone, cn } from "@/lib/utils";
import type { DifficultyLevel, MockInterviewSession } from "@/types/domain";

const FOCUS_AREAS = [
  "Mixed (Technical, Projects & HR)",
  "Technical & DSA",
  "Project Deep-Dive & Architecture",
  "CS Fundamentals (OOPs, DBMS, OS)",
  "HR & Behavioral",
];

const DIFFICULTIES: DifficultyLevel[] = ["Beginner", "Intermediate", "Advanced"];

export default function MockInterviewPage() {
  const [sessions, setSessions] = React.useState<MockInterviewSession[]>([]);
  const [activeSessionId, setActiveSessionId] = React.useState<string | null>(null);
  const [activeTurnIdx, setActiveTurnIdx] = React.useState<number>(0);

  const [loading, setLoading] = React.useState(true);
  const [starting, setStarting] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [addingFollowUp, setAddingFollowUp] = React.useState(false);
  const [completing, setCompleting] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const [jobRole, setJobRole] = React.useState("Software Engineer");
  const [difficulty, setDifficulty] = React.useState<DifficultyLevel>("Intermediate");
  const [focusArea, setFocusArea] = React.useState(FOCUS_AREAS[0]);
  const [questionCount, setQuestionCount] = React.useState(5);
  const [answerDraft, setAnswerDraft] = React.useState("");

  function selectSession(session: MockInterviewSession) {
    setActiveSessionId(session.id);
    const firstUnanswered = (session.turns ?? []).findIndex(
      (t) => !t.user_answer
    );
    setActiveTurnIdx(firstUnanswered >= 0 ? firstUnanswered : 0);
    setAnswerDraft("");
  }

  React.useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [sessionsRes, profileRes] = await Promise.all([
          fetch("/api/mock-interviews", { cache: "no-store" }),
          fetch("/api/profile", { cache: "no-store" }),
        ]);
        const sessionsJson = await sessionsRes.json();
        if (!sessionsRes.ok) {
          throw new Error(sessionsJson.error || "Failed to load mock interviews.");
        }
        if (!active) return;

        const list = (sessionsJson.sessions ?? []) as MockInterviewSession[];
        setSessions(list);
        if (list.length > 0) {
          const first = list[0];
          setActiveSessionId(first.id);
          const firstUnanswered = (first.turns ?? []).findIndex(
            (t) => !t.user_answer
          );
          setActiveTurnIdx(firstUnanswered >= 0 ? firstUnanswered : 0);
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
            err instanceof Error ? err.message : "Failed to load mock interviews."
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

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) ?? null;
  const turns = activeSession?.turns ?? [];
  const currentTurn = turns[activeTurnIdx] ?? turns[0] ?? null;

  async function handleStartSession(e: React.FormEvent) {
    e.preventDefault();
    setStarting(true);
    setError(null);
    try {
      const res = await fetch("/api/mock-interviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_role: jobRole.trim() || "Software Engineer",
          difficulty,
          focus_area: focusArea,
          question_count: questionCount,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to start mock interview.");

      const created = json.session as MockInterviewSession;
      setSessions((prev) => [created, ...prev]);
      setActiveSessionId(created.id);
      setActiveTurnIdx(0);
      setAnswerDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start mock interview.");
    } finally {
      setStarting(false);
    }
  }

  async function handleSubmitAnswer(e: React.FormEvent) {
    e.preventDefault();
    if (!activeSession || !currentTurn) return;
    if (!answerDraft.trim()) {
      setError("Write your answer before submitting for evaluation.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/mock-interviews/${activeSession.id}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          turn_id: currentTurn.id,
          user_answer: answerDraft.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to evaluate answer.");

      const updatedSession = json.session as MockInterviewSession;
      setSessions((prev) =>
        prev.map((s) => (s.id === updatedSession.id ? updatedSession : s))
      );
      setAnswerDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to evaluate answer.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddFollowUp() {
    if (!activeSession || !currentTurn?.follow_up_question) return;
    setAddingFollowUp(true);
    setError(null);
    try {
      const res = await fetch(`/api/mock-interviews/${activeSession.id}/followup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question_text: currentTurn.follow_up_question,
          category: currentTurn.category,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to add follow-up question.");

      const newTurn = json.turn;
      setSessions((prev) =>
        prev.map((s) => {
          if (s.id !== activeSession.id) return s;
          const nextTurns = [...(s.turns ?? []), newTurn];
          return { ...s, status: "in_progress", turns: nextTurns };
        })
      );
      setActiveTurnIdx(turns.length);
      setAnswerDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add follow-up.");
    } finally {
      setAddingFollowUp(false);
    }
  }

  async function handleFinishSession() {
    if (!activeSession) return;
    setCompleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/mock-interviews/${activeSession.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "complete" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to complete session.");

      const updated = json.session as MockInterviewSession;
      setSessions((prev) =>
        prev.map((s) =>
          s.id === updated.id ? { ...updated, turns: s.turns } : s
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to finish session.");
    } finally {
      setCompleting(false);
    }
  }

  async function handleDeleteSession(id: string) {
    setDeletingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/mock-interviews/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete session.");

      setSessions((prev) => {
        const next = prev.filter((s) => s.id !== id);
        if (activeSessionId === id) {
          setActiveSessionId(next[0]?.id ?? null);
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete session.");
    } finally {
      setDeletingId(null);
    }
  }

  if (loading) {
    return <PageLoader label="Loading mock interview studio..." />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-950">
          AI Mock Interview
        </h1>
        <p className="mt-0.5 text-sm text-zinc-500">
          Practice realistic interview questions, get scored feedback on missing technical points, and drill contextual follow-ups.
        </p>
      </div>

      {/* Start New Interview Card */}
      <Card>
        <CardHeader>
          <CardTitle>Start a New Mock Interview</CardTitle>
          <CardDescription>
            Questions adapt to your uploaded resume, projects, role, and difficulty
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleStartSession} className="grid gap-4 sm:grid-cols-4 items-end">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                Target role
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
                Difficulty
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
                Focus area
              </label>
              <Select
                value={focusArea}
                onChange={(e) => setFocusArea(e.target.value)}
              >
                {FOCUS_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex gap-2">
              <Select
                value={String(questionCount)}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="w-24"
                aria-label="Number of questions"
              >
                <option value="3">3 Qs</option>
                <option value="5">5 Qs</option>
                <option value="7">7 Qs</option>
              </Select>
              <Button type="submit" loading={starting} className="flex-1">
                <Play className="h-3.5 w-3.5" />
                {starting ? "Starting..." : "Start"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {sessions.length === 0 ? (
        <EmptyState
          icon={<Mic className="h-5 w-5" />}
          title="No mock interview sessions yet"
          description="Configure a role and focus area above to start your first AI-evaluated mock interview."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* History Sidebar */}
          <div className="lg:col-span-4 space-y-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Interview History
            </h2>
            {sessions.map((s) => {
              const isSelected = s.id === activeSession?.id;
              const answeredCount = (s.turns ?? []).filter((t) => t.user_answer).length;
              const totalCount = (s.turns ?? []).length;
              return (
                <div
                  key={s.id}
                  onClick={() => selectSession(s)}
                  className={cn(
                    "rounded-lg border p-3.5 transition-colors cursor-pointer",
                    isSelected
                      ? "border-zinc-900 bg-white ring-1 ring-zinc-900"
                      : "border-zinc-200 bg-white hover:border-zinc-300"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-zinc-950">
                        {s.job_role}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-zinc-500">
                        {s.difficulty} · {s.focus_area}
                      </p>
                    </div>
                    {typeof s.overall_score === "number" ? (
                      <Badge className={getScoreTone(s.overall_score).badge}>
                        {s.overall_score}/100
                      </Badge>
                    ) : (
                      <Badge variant="neutral">In Progress</Badge>
                    )}
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-zinc-500">
                    <span>
                      {answeredCount}/{totalCount} answered · {formatRelativeDate(s.created_at)}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteSession(s.id);
                      }}
                      disabled={deletingId === s.id}
                      className="rounded p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      aria-label="Delete interview session"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Active Interview Workspace */}
          <div className="lg:col-span-8 space-y-4">
            {activeSession && (
              <>
                <Card>
                  <CardHeader>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <CardTitle>
                          {activeSession.job_role} ({activeSession.difficulty})
                        </CardTitle>
                        <CardDescription>{activeSession.focus_area}</CardDescription>
                      </div>
                      <div className="flex items-center gap-2">
                        {typeof activeSession.overall_score === "number" && (
                          <Badge className={getScoreTone(activeSession.overall_score).badge}>
                            Session Avg: {activeSession.overall_score}/100
                          </Badge>
                        )}
                        {activeSession.status !== "completed" && (
                          <Button
                            variant="secondary"
                            size="sm"
                            loading={completing}
                            onClick={handleFinishSession}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Finish Session
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Question Stepper */}
                    <div className="flex flex-wrap gap-1.5">
                      {turns.map((turn, idx) => {
                        const isActive = idx === activeTurnIdx;
                        const answered = Boolean(turn.user_answer);
                        return (
                          <button
                            key={turn.id}
                            type="button"
                            onClick={() => {
                              setActiveTurnIdx(idx);
                              setAnswerDraft("");
                            }}
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                              isActive
                                ? "border-zinc-900 bg-zinc-900 text-white"
                                : answered
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                            )}
                          >
                            <span>Q{idx + 1}</span>
                            {typeof turn.score === "number" && (
                              <span className="tabular-nums">({turn.score})</span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {currentTurn && (
                      <div className="space-y-4 border-t border-zinc-100 pt-4">
                        <div className="space-y-1.5">
                          <Badge variant="neutral">{currentTurn.category}</Badge>
                          <h3 className="text-base font-medium leading-snug text-zinc-950">
                            {currentTurn.question_text}
                          </h3>
                        </div>

                        {!currentTurn.user_answer ? (
                          <form onSubmit={handleSubmitAnswer} className="space-y-3">
                            <Textarea
                              value={answerDraft}
                              onChange={(e) => setAnswerDraft(e.target.value)}
                              placeholder="Type your interview answer clearly (explain your reasoning, trade-offs, complexity, or STAR example)..."
                              rows={6}
                              required
                            />
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-zinc-400">
                                AI evaluates accuracy, clarity, and missing technical points.
                              </span>
                              <Button type="submit" loading={submitting}>
                                <Send className="h-3.5 w-3.5" />
                                {submitting ? "Evaluating..." : "Submit Answer"}
                              </Button>
                            </div>
                          </form>
                        ) : (
                          <div className="space-y-4">
                            <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3.5 text-xs">
                              <p className="font-semibold text-zinc-700">Your Answer</p>
                              <p className="mt-1 whitespace-pre-line leading-relaxed text-zinc-800">
                                {currentTurn.user_answer}
                              </p>
                            </div>

                            {/* Evaluation */}
                            <div className="rounded-md border border-zinc-200 bg-white p-4 space-y-3 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-zinc-950">
                                  AI Evaluation &amp; Feedback
                                </span>
                                {typeof currentTurn.score === "number" && (
                                  <Badge className={getScoreTone(currentTurn.score).badge}>
                                    Score: {currentTurn.score}/100
                                  </Badge>
                                )}
                              </div>

                              <p className="leading-relaxed text-zinc-700">
                                {currentTurn.feedback}
                              </p>

                              {(currentTurn.missing_points ?? []).length > 0 && (
                                <div className="border-t border-zinc-100 pt-3">
                                  <p className="font-semibold text-zinc-950">
                                    Missing Technical Points
                                  </p>
                                  <ul className="mt-1.5 list-disc pl-4 space-y-1 text-zinc-700">
                                    {currentTurn.missing_points.map((pt, i) => (
                                      <li key={i}>{pt}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              {currentTurn.better_answer && (
                                <div className="border-t border-zinc-100 pt-3">
                                  <p className="font-semibold text-zinc-950">
                                    Suggested Stronger Answer
                                  </p>
                                  <p className="mt-1 whitespace-pre-line leading-relaxed text-zinc-700">
                                    {currentTurn.better_answer}
                                  </p>
                                </div>
                              )}

                              {currentTurn.follow_up_question && (
                                <div className="border-t border-zinc-100 pt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                  <div>
                                    <p className="font-semibold text-zinc-950">
                                      Follow-up Question
                                    </p>
                                    <p className="mt-0.5 text-zinc-700">
                                      {currentTurn.follow_up_question}
                                    </p>
                                  </div>
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    loading={addingFollowUp}
                                    onClick={handleAddFollowUp}
                                    className="shrink-0"
                                  >
                                    <PlusCircle className="h-3.5 w-3.5" />
                                    Practice Follow-up
                                  </Button>
                                </div>
                              )}
                            </div>

                            {activeTurnIdx < turns.length - 1 && (
                              <div className="flex justify-end">
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => setActiveTurnIdx(activeTurnIdx + 1)}
                                >
                                  Next Question
                                  <ArrowRight className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
