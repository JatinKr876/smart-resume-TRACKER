export type ExperienceLevel = "Student / Intern" | "Fresher / Entry-Level" | "Junior (1-2 yrs)" | "Mid-Level";
export type DifficultyLevel = "Beginner" | "Intermediate" | "Advanced";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  target_role: string | null;
  experience_level: ExperienceLevel | string | null;
  college_or_company: string | null;
  graduation_year: string | null;
  created_at: string;
  updated_at: string;
}

export interface ParsedResumeData {
  candidate_name: string | null;
  headline: string | null;
  summary: string | null;
  skills: string[];
  education: Array<{
    institution: string;
    degree: string;
    period: string;
    details: string[];
  }>;
  experience: Array<{
    role: string;
    organization: string;
    period: string;
    highlights: string[];
  }>;
  projects: Array<{
    name: string;
    technologies: string[];
    highlights: string[];
  }>;
  achievements: string[];
}

export interface ResumeSectionScore {
  section: string;
  score: number;
  status: "Strong" | "Needs Work" | "Missing";
  notes: string;
}

export interface ResumeAnalysis {
  overall_score: number;
  ats_score: number;
  executive_verdict: string;
  section_scores: ResumeSectionScore[];
  mistakes: string[];
  missing_information: string[];
  weak_sections: Array<{
    section: string;
    issue: string;
    fix: string;
  }>;
  summary_suggestions: string[];
  skill_suggestions: {
    present_core_skills: string[];
    grouping_recommendations: string[];
    missing_role_keywords: string[];
  };
  project_suggestions: Array<{
    project_name: string;
    current_issue: string;
    improved_bullets: string[];
  }>;
  ats_suggestions: string[];
}

export interface ResumeRecord {
  id: string;
  user_id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  raw_text: string;
  overall_score: number;
  ats_score: number;
  parsed_data: ParsedResumeData;
  analysis: ResumeAnalysis;
  created_at: string;
  updated_at: string;
}

export interface ProjectInterviewQuestion {
  question: string;
  intent: string;
  suggested_approach: string;
}

export interface ProjectAIInsights {
  resume_bullets: string[];
  architecture_explanation: string;
  technologies_breakdown: Array<{
    technology: string;
    role_in_project: string;
  }>;
  features_and_working: string[];
  how_to_explain_in_interview: string;
  interview_questions: ProjectInterviewQuestion[];
}

export interface ProjectRecord {
  id: string;
  user_id: string;
  title: string;
  description: string;
  technologies: string[];
  github_url: string | null;
  live_url: string | null;
  ai_insights: ProjectAIInsights | null;
  created_at: string;
  updated_at: string;
}

export type PrepCategory =
  | "Technical"
  | "HR"
  | "Project-Based"
  | "Programming & DSA"
  | "CS Fundamentals (OOPs / DBMS / OS)";

export interface PrepQuestionItem {
  id: string;
  category: PrepCategory | string;
  question: string;
  suggested_answer: string;
  explanation: string;
  key_points: string[];
  grounded_in: string;
}

export interface InterviewPrepSet {
  id: string;
  user_id: string;
  job_role: string;
  difficulty: DifficultyLevel;
  categories: string[];
  questions: PrepQuestionItem[];
  created_at: string;
}

export interface MockInterviewTurn {
  id: string;
  session_id: string;
  user_id: string;
  turn_index: number;
  question_text: string;
  category: string;
  user_answer: string | null;
  score: number | null;
  feedback: string | null;
  missing_points: string[];
  better_answer: string | null;
  follow_up_question: string | null;
  created_at: string;
}

export interface MockInterviewSession {
  id: string;
  user_id: string;
  job_role: string;
  difficulty: DifficultyLevel;
  focus_area: string;
  status: "in_progress" | "completed";
  overall_score: number | null;
  created_at: string;
  completed_at: string | null;
  turns?: MockInterviewTurn[];
}

export interface ActivityLog {
  id: string;
  user_id: string;
  action_type: string;
  title: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface DashboardSummary {
  profile: UserProfile | null;
  latestResume: ResumeRecord | null;
  totalProjects: number;
  analyzedProjects: number;
  identifiedSkills: string[];
  prepSetsCount: number;
  totalPrepQuestions: number;
  completedMockInterviews: number;
  averageMockScore: number | null;
  recentActivities: ActivityLog[];
  recommendedImprovements: Array<{
    title: string;
    detail: string;
    href: string;
    priority: "High" | "Medium" | "Low";
  }>;
}
