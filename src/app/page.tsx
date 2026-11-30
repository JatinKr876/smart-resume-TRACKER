import Link from "next/link";
import {
  ArrowRight,
  FileSearch,
  FolderGit2,
  MessageSquareCheck,
  Sparkles,
  CheckCircle2,
} from "lucide-react";

const features = [
  {
    icon: FileSearch,
    title: "Resume Analyzer",
    description:
      "Upload PDF or DOCX resumes to extract real content, audit ATS readiness, score sections, and fix weak phrasing without fabricated claims.",
  },
  {
    icon: FolderGit2,
    title: "Project Assistant",
    description:
      "Document your builds with GitHub and live links. Generate crisp resume bullets, architecture breakdowns, and project-specific interview questions.",
  },
  {
    icon: Sparkles,
    title: "AI Interview Preparation",
    description:
      "Get personalized Technical, HR, Project, DSA, and CS fundamentals question banks tailored to your resume, target role, and difficulty level.",
  },
  {
    icon: MessageSquareCheck,
    title: "AI Mock Interview",
    description:
      "Answer interview questions in realistic practice sessions, receive instant scoring, identify missing technical points, and drill follow-ups.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950 flex flex-col">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 text-xs font-semibold text-white">
              SR
            </span>
            <span className="text-sm font-semibold tracking-tight text-zinc-950">
              Smart Resume
            </span>
          </Link>
          <div className="flex items-center gap-2.5">
            <Link
              href="/auth"
              className="inline-flex h-8 items-center rounded-md px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-zinc-900 px-3.5 text-xs font-medium text-white hover:bg-zinc-800 transition-colors"
            >
              Open workspace
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              Student Career &amp; Interview Workspace
            </div>
            <h1 className="mt-5 text-3xl font-semibold tracking-tight text-zinc-950 sm:text-5xl sm:leading-[1.12]">
              Smart Resume &amp; Interview Preparation Assistant
            </h1>
            <p className="mt-4 text-base leading-relaxed text-zinc-600 sm:text-lg">
              Audit your real resume for ATS clarity, turn technical projects into sharp
              engineering stories, and practice role-specific mock interviews with structured AI feedback.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/auth?mode=signup"
                className="inline-flex h-10 items-center gap-2 rounded-md bg-zinc-900 px-5 text-sm font-medium text-white hover:bg-zinc-800 transition-colors"
              >
                Get started free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/auth"
                className="inline-flex h-10 items-center rounded-md border border-zinc-200 bg-white px-5 text-sm font-medium text-zinc-800 hover:bg-zinc-100 transition-colors"
              >
                Sign in to account
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-zinc-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-zinc-700" />
                PDF &amp; DOCX text extraction
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-zinc-700" />
                Zero fabricated resume facts
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-zinc-700" />
                Saved project &amp; interview history
              </span>
            </div>
          </div>

          <div className="mt-16 grid gap-4 sm:grid-cols-2">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="rounded-lg border border-zinc-200 bg-white p-6 transition-colors hover:border-zinc-300"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-md border border-zinc-200 bg-zinc-50 text-zinc-800">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h2 className="mt-4 text-sm font-semibold text-zinc-950">
                    {feature.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200 bg-white py-5">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-4 text-xs text-zinc-500 sm:flex-row sm:items-center sm:px-6">
          <span>Smart Resume &amp; Interview Preparation Assistant</span>
          <span>Built with Next.js, Supabase &amp; Google Gemini</span>
        </div>
      </footer>
    </div>
  );
}
