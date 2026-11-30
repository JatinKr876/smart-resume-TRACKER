"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  FileText,
  FolderGit2,
  Mic,
  BookOpenCheck,
  AlertCircle,
  CheckCircle2,
  Clock,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageLoader } from "@/components/ui/spinner";
import { formatRelativeDate, getScoreTone } from "@/lib/utils";
import type { DashboardSummary } from "@/types/domain";

export default function DashboardPage() {
  const [data, setData] = React.useState<DashboardSummary | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadDashboard = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to load dashboard.");
      }
      setData(json as DashboardSummary);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    async function init() {
      try {
        const res = await fetch("/api/dashboard", { cache: "no-store" });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || "Failed to load dashboard.");
        }
        if (active) {
          setData(json as DashboardSummary);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Unable to load dashboard.");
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

  if (loading) {
    return <PageLoader label="Loading dashboard overview..." />;
  }

  if (error || !data) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <AlertCircle className="h-6 w-6 text-rose-600 mb-2" />
          <p className="text-sm font-medium text-zinc-950">
            Could not load dashboard
          </p>
          <p className="mt-1 text-xs text-zinc-500">{error}</p>
          <Button onClick={loadDashboard} variant="secondary" size="sm" className="mt-4">
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const resumeScore = data.latestResume?.overall_score ?? null;
  const atsScore = data.latestResume?.ats_score ?? null;
  const resumeTone = resumeScore !== null ? getScoreTone(resumeScore) : null;

  // Compute interview prep readiness heuristic from real saved milestones
  const prepMilestones = [
    Boolean(data.latestResume),
    data.totalProjects > 0,
    data.analyzedProjects > 0,
    data.prepSetsCount > 0,
    data.completedMockInterviews > 0,
  ];
  const prepProgressPercent = Math.round(
    (prepMilestones.filter(Boolean).length / prepMilestones.length) * 100
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-950">
            Overview
          </h1>
          <p className="mt-0.5 text-sm text-zinc-500">
            {data.profile?.target_role
              ? `Preparing for ${data.profile.target_role} (${data.profile.experience_level || "Student"})`
              : "Track your resume quality, projects, and interview readiness."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/resume">
            <Button variant="secondary" size="sm">
              <FileText className="h-3.5 w-3.5" />
              Analyze Resume
            </Button>
          </Link>
          <Link href="/mock-interview">
            <Button size="sm">
              <Mic className="h-3.5 w-3.5" />
              Start Mock Interview
            </Button>
          </Link>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-500">
                Resume Score
              </span>
              <FileText className="h-4 w-4 text-zinc-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tabular-nums text-zinc-950">
                {resumeScore !== null ? `${resumeScore}` : "—"}
              </span>
              {resumeScore !== null && (
                <span className="text-xs text-zinc-400">/ 100</span>
              )}
              {resumeTone && (
                <Badge className={resumeTone.badge}>{resumeTone.label}</Badge>
              )}
            </div>
            <p className="mt-2 text-xs text-zinc-500">
              {atsScore !== null
                ? `ATS compatibility: ${atsScore}/100`
                : "Upload a PDF or DOCX resume"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-500">
                Total Projects
              </span>
              <FolderGit2 className="h-4 w-4 text-zinc-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tabular-nums text-zinc-950">
                {data.totalProjects}
              </span>
              <span className="text-xs text-zinc-500">
                ({data.analyzedProjects} AI analyzed)
              </span>
            </div>
            <p className="mt-2 text-xs text-zinc-500">
              <Link href="/projects" className="hover:underline text-zinc-700">
                Manage projects &amp; pitches →
              </Link>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-500">
                Interview Prep
              </span>
              <BookOpenCheck className="h-4 w-4 text-zinc-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tabular-nums text-zinc-950">
                {data.totalPrepQuestions}
              </span>
              <span className="text-xs text-zinc-500">questions generated</span>
            </div>
            <p className="mt-2 text-xs text-zinc-500">
              Across {data.prepSetsCount} saved prep set
              {data.prepSetsCount === 1 ? "" : "s"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-500">
                Mock Interviews
              </span>
              <Mic className="h-4 w-4 text-zinc-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tabular-nums text-zinc-950">
                {data.completedMockInterviews}
              </span>
              <span className="text-xs text-zinc-500">completed</span>
            </div>
            <p className="mt-2 text-xs text-zinc-500">
              {data.averageMockScore !== null
                ? `Average score: ${data.averageMockScore}/100`
                : "No completed sessions yet"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Preparation Progress + Identified Skills */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Preparation Progress</CardTitle>
            <CardDescription>
              Core milestones across your workspace
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-zinc-700">
                  Workspace readiness
                </span>
                <span className="font-semibold tabular-nums text-zinc-950">
                  {prepProgressPercent}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                <div
                  className="h-full rounded-full bg-zinc-900 transition-all"
                  style={{ width: `${prepProgressPercent}%` }}
                />
              </div>
            </div>

            <ul className="space-y-2.5 text-xs">
              {[
                {
                  done: Boolean(data.latestResume),
                  label: "Resume uploaded & audited",
                  href: "/resume",
                },
                {
                  done: data.totalProjects > 0,
                  label: "Projects documented",
                  href: "/projects",
                },
                {
                  done: data.analyzedProjects > 0,
                  label: "Project architecture & pitch generated",
                  href: "/projects",
                },
                {
                  done: data.prepSetsCount > 0,
                  label: "Personalized question bank created",
                  href: "/interview-prep",
                },
                {
                  done: data.completedMockInterviews > 0,
                  label: "Mock interview completed",
                  href: "/mock-interview",
                },
              ].map((step) => (
                <li key={step.label}>
                  <Link
                    href={step.href}
                    className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-zinc-50 transition-colors"
                  >
                    <span className="flex items-center gap-2 text-zinc-700">
                      <CheckCircle2
                        className={`h-3.5 w-3.5 ${
                          step.done ? "text-emerald-600" : "text-zinc-300"
                        }`}
                      />
                      <span className={step.done ? "text-zinc-950" : "text-zinc-500"}>
                        {step.label}
                      </span>
                    </span>
                    <ArrowRight className="h-3 w-3 text-zinc-400" />
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Identified Skills</CardTitle>
            <CardDescription>
              Extracted from your latest uploaded resume and saved projects
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.identifiedSkills.length === 0 ? (
              <div className="py-6 text-center text-xs text-zinc-500">
                No skills identified yet.{" "}
                <Link href="/resume" className="font-medium text-zinc-900 underline">
                  Upload a resume
                </Link>{" "}
                or{" "}
                <Link href="/projects" className="font-medium text-zinc-900 underline">
                  add a project
                </Link>{" "}
                to populate your skill profile.
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {data.identifiedSkills.map((skill) => (
                  <Badge key={skill} variant="neutral">
                    {skill}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recommended Improvements & Recent Activities */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recommended Improvements</CardTitle>
            <CardDescription>
              Next highest-impact actions based on your actual profile
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {data.recommendedImprovements.length === 0 ? (
              <p className="p-5 text-xs text-zinc-500">
                Your resume, projects, and mock interview practice look strong. Keep drilling!
              </p>
            ) : (
              <div className="divide-y divide-zinc-100">
                {data.recommendedImprovements.map((item, idx) => (
                  <Link
                    key={`${item.title}-${idx}`}
                    href={item.href}
                    className="flex items-start justify-between gap-3 px-5 py-3.5 hover:bg-zinc-50 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-zinc-950">
                          {item.title}
                        </span>
                        <Badge
                          variant={
                            item.priority === "High"
                              ? "danger"
                              : item.priority === "Medium"
                              ? "warning"
                              : "neutral"
                          }
                        >
                          {item.priority}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                        {item.detail}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-zinc-400 mt-0.5" />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>
              Latest updates across your workspace
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {data.recentActivities.length === 0 ? (
              <p className="p-5 text-xs text-zinc-500">
                No recent activity recorded yet. Start by uploading a resume or adding a project.
              </p>
            ) : (
              <div className="divide-y divide-zinc-100">
                {data.recentActivities.map((activity) => (
                  <div
                    key={activity.id}
                    className="flex items-center justify-between gap-3 px-5 py-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Clock className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      <span className="truncate text-xs text-zinc-800">
                        {activity.title}
                      </span>
                    </div>
                    <span className="shrink-0 text-[11px] text-zinc-400 tabular-nums">
                      {formatRelativeDate(activity.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
