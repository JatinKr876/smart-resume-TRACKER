"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, AlertCircle } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/spinner";
import type { UserProfile } from "@/types/domain";

const EXPERIENCE_LEVELS = [
  "Student / Intern",
  "Fresher / Entry-Level",
  "Junior (1-2 yrs)",
  "Mid-Level",
];

export default function SettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [savedMsg, setSavedMsg] = React.useState<string | null>(null);

  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [targetRole, setTargetRole] = React.useState("Software Engineer");
  const [experienceLevel, setExperienceLevel] = React.useState("Student / Intern");
  const [collegeOrCompany, setCollegeOrCompany] = React.useState("");
  const [graduationYear, setGraduationYear] = React.useState("");

  React.useEffect(() => {
    async function fetchProfile() {
      setLoading(true);
      try {
        const res = await fetch("/api/profile", { cache: "no-store" });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load profile.");
        const p = json.profile as UserProfile | null;
        if (p) {
          setFullName(p.full_name || "");
          setEmail(p.email || "");
          setTargetRole(p.target_role || "Software Engineer");
          setExperienceLevel(p.experience_level || "Student / Intern");
          setCollegeOrCompany(p.college_or_company || "");
          setGraduationYear(p.graduation_year || "");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load profile.");
      } finally {
        setLoading(false);
      }
    }
    fetchProfile();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          target_role: targetRole,
          experience_level: experienceLevel,
          college_or_company: collegeOrCompany,
          graduation_year: graduationYear,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save settings.");
      setSavedMsg("Profile updated. AI recommendations will reflect your target role.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update settings.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <PageLoader label="Loading profile settings..." />;
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-950">
          Profile &amp; Settings
        </h1>
        <p className="mt-0.5 text-sm text-zinc-500">
          Configure your target job role and academic details used across resume audits and interviews.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Candidate Profile</CardTitle>
          <CardDescription>
            Saved securely to your Supabase profile
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {savedMsg && (
            <div className="mb-4 flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{savedMsg}</span>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Full name
                </label>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Johnson"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Email address
                </label>
                <Input value={email} disabled />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Target job role
                </label>
                <Input
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="e.g. Full-Stack Developer, Backend Engineer, Data Analyst"
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Experience level
                </label>
                <Select
                  value={experienceLevel}
                  onChange={(e) => setExperienceLevel(e.target.value)}
                >
                  {EXPERIENCE_LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {level}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  University / College / Company
                </label>
                <Input
                  value={collegeOrCompany}
                  onChange={(e) => setCollegeOrCompany(e.target.value)}
                  placeholder="e.g. State University"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Graduation year
                </label>
                <Input
                  value={graduationYear}
                  onChange={(e) => setGraduationYear(e.target.value)}
                  placeholder="e.g. 2026"
                />
              </div>
            </div>

            <div className="pt-2">
              <Button type="submit" loading={saving}>
                Save changes
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
