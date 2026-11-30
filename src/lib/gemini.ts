import { GoogleGenAI, Type, type Schema } from "@google/genai";
import type {
  DifficultyLevel,
  ParsedResumeData,
  PrepQuestionItem,
  ProjectAIInsights,
  ProjectRecord,
  ResumeAnalysis,
} from "@/types/domain";

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Add GEMINI_API_KEY to your server environment variables."
    );
  }
  return new GoogleGenAI({ apiKey });
}

function getModelName(): string {
  return process.env.GEMINI_MODEL || "gemini-2.5-flash";
}

function parseJsonResponse<T>(text: string | undefined, context: string): T {
  if (!text || !text.trim()) {
    throw new Error(`Gemini returned an empty response while ${context}.`);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    const cleaned = text
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
    return JSON.parse(cleaned) as T;
  }
}

const resumeSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    parsed_data: {
      type: Type.OBJECT,
      properties: {
        candidate_name: { type: Type.STRING, nullable: true },
        headline: { type: Type.STRING, nullable: true },
        summary: { type: Type.STRING, nullable: true },
        skills: { type: Type.ARRAY, items: { type: Type.STRING } },
        education: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              institution: { type: Type.STRING },
              degree: { type: Type.STRING },
              period: { type: Type.STRING },
              details: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ["institution", "degree", "period", "details"],
          },
        },
        experience: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              role: { type: Type.STRING },
              organization: { type: Type.STRING },
              period: { type: Type.STRING },
              highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ["role", "organization", "period", "highlights"],
          },
        },
        projects: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              technologies: { type: Type.ARRAY, items: { type: Type.STRING } },
              highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ["name", "technologies", "highlights"],
          },
        },
        achievements: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: [
        "skills",
        "education",
        "experience",
        "projects",
        "achievements",
      ],
    },
    analysis: {
      type: Type.OBJECT,
      properties: {
        overall_score: { type: Type.INTEGER },
        ats_score: { type: Type.INTEGER },
        executive_verdict: { type: Type.STRING },
        section_scores: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              section: { type: Type.STRING },
              score: { type: Type.INTEGER },
              status: {
                type: Type.STRING,
                enum: ["Strong", "Needs Work", "Missing"],
              },
              notes: { type: Type.STRING },
            },
            required: ["section", "score", "status", "notes"],
          },
        },
        mistakes: { type: Type.ARRAY, items: { type: Type.STRING } },
        missing_information: { type: Type.ARRAY, items: { type: Type.STRING } },
        weak_sections: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              section: { type: Type.STRING },
              issue: { type: Type.STRING },
              fix: { type: Type.STRING },
            },
            required: ["section", "issue", "fix"],
          },
        },
        summary_suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
        skill_suggestions: {
          type: Type.OBJECT,
          properties: {
            present_core_skills: { type: Type.ARRAY, items: { type: Type.STRING } },
            grouping_recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
            missing_role_keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            "present_core_skills",
            "grouping_recommendations",
            "missing_role_keywords",
          ],
        },
        project_suggestions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              project_name: { type: Type.STRING },
              current_issue: { type: Type.STRING },
              improved_bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ["project_name", "current_issue", "improved_bullets"],
          },
        },
        ats_suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: [
        "overall_score",
        "ats_score",
        "executive_verdict",
        "section_scores",
        "mistakes",
        "missing_information",
        "weak_sections",
        "summary_suggestions",
        "skill_suggestions",
        "project_suggestions",
        "ats_suggestions",
      ],
    },
  },
  required: ["parsed_data", "analysis"],
};

export async function analyzeResumeWithGemini(
  rawText: string,
  targetRole: string
): Promise<{ parsed_data: ParsedResumeData; analysis: ResumeAnalysis }> {
  const ai = getGeminiClient();

  const response = await ai.models.generateContent({
    model: getModelName(),
    contents: [
      `Target Role: ${targetRole || "Software Engineer"}`,
      "",
      "Extracted Resume Text:",
      rawText.slice(0, 28000),
    ].join("\n"),
    config: {
      temperature: 0.2,
      responseMimeType: "application/json",
      responseSchema: resumeSchema,
      systemInstruction: `You are an expert technical recruiter and ATS resume auditor helping a student or early-career candidate.

CRITICAL GROUNDING RULES:
1. Analyze ONLY what is genuinely present in the Extracted Resume Text.
2. NEVER fabricate, invent, or hallucinate companies, internships, degrees, metrics, numbers, awards, or skills in parsed_data or improved bullet points.
3. If an improved bullet would benefit from quantification that is not in the resume, use an explicit placeholder like [X%] or [N users] so the candidate fills in their real metric.
4. Evaluate structure, skills, education, projects, experience, and achievements thoroughly.
5. Score overall_score (0-100) and ats_score (0-100) realistically and consistently.
6. Provide actionable, concrete mistakes, missing_information (e.g., missing GitHub link, missing GPA/dates if absent), weak_sections, summary_suggestions (rewritten strictly from actual resume facts), skill_suggestions, project_suggestions (for projects actually found in the resume), and ats_suggestions.`,
    },
  });

  const parsed = parseJsonResponse<{
    parsed_data: ParsedResumeData;
    analysis: ResumeAnalysis;
  }>(response.text, "analyzing resume");

  return parsed;
}

const projectInsightsSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    resume_bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
    architecture_explanation: { type: Type.STRING },
    technologies_breakdown: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          technology: { type: Type.STRING },
          role_in_project: { type: Type.STRING },
        },
        required: ["technology", "role_in_project"],
      },
    },
    features_and_working: { type: Type.ARRAY, items: { type: Type.STRING } },
    how_to_explain_in_interview: { type: Type.STRING },
    interview_questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          intent: { type: Type.STRING },
          suggested_approach: { type: Type.STRING },
        },
        required: ["question", "intent", "suggested_approach"],
      },
    },
  },
  required: [
    "resume_bullets",
    "architecture_explanation",
    "technologies_breakdown",
    "features_and_working",
    "how_to_explain_in_interview",
    "interview_questions",
  ],
};

export async function analyzeProjectWithGemini(
  project: Pick<ProjectRecord, "title" | "description" | "technologies" | "github_url" | "live_url">,
  targetRole: string
): Promise<ProjectAIInsights> {
  const ai = getGeminiClient();

  const response = await ai.models.generateContent({
    model: getModelName(),
    contents: [
      `Target Job Role: ${targetRole || "Software Engineer"}`,
      `Project Title: ${project.title}`,
      `Description: ${project.description}`,
      `Technologies: ${project.technologies.join(", ") || "Not specified"}`,
      `GitHub URL: ${project.github_url || "None provided"}`,
      `Live URL: ${project.live_url || "None provided"}`,
    ].join("\n"),
    config: {
      temperature: 0.3,
      responseMimeType: "application/json",
      responseSchema: projectInsightsSchema,
      systemInstruction: `You are a senior software engineering mentor helping a student present their project clearly on a resume and in technical interviews.

RULES:
1. Stay strictly faithful to the project's actual title, description, and listed technologies. Do not invent fake user counts, revenue, or features not implied by the description (use [X%] / [N] placeholders if suggesting metric slots).
2. Generate 3-4 crisp, ATS-ready resume_bullets using strong action verbs.
3. Provide a clear architecture_explanation describing how components likely interact given the stated stack and description.
4. Break down each listed technology in technologies_breakdown.
5. List 4-5 clear features_and_working points explaining end-to-end flow.
6. Provide a structured 60-90 second pitch in how_to_explain_in_interview (Problem -> Architecture/Stack -> Key Technical Challenge -> Result).
7. Generate 5 realistic technical interview_questions tailored specifically to this project, with what the interviewer is testing (intent) and a strong suggested_approach.`,
    },
  });

  return parseJsonResponse<ProjectAIInsights>(response.text, "analyzing project");
}

const prepSetSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          category: { type: Type.STRING },
          question: { type: Type.STRING },
          suggested_answer: { type: Type.STRING },
          explanation: { type: Type.STRING },
          key_points: { type: Type.ARRAY, items: { type: Type.STRING } },
          grounded_in: { type: Type.STRING },
        },
        required: [
          "id",
          "category",
          "question",
          "suggested_answer",
          "explanation",
          "key_points",
          "grounded_in",
        ],
      },
    },
  },
  required: ["questions"],
};

function buildCandidateContext(
  resumeData: ParsedResumeData | null,
  projects: ProjectRecord[]
): string {
  const parts: string[] = [];

  if (resumeData) {
    parts.push("CANDIDATE RESUME SUMMARY:");
    if (resumeData.headline) parts.push(`Headline: ${resumeData.headline}`);
    if (resumeData.summary) parts.push(`Summary: ${resumeData.summary}`);
    if (resumeData.skills?.length) {
      parts.push(`Skills: ${resumeData.skills.join(", ")}`);
    }
    if (resumeData.experience?.length) {
      parts.push(
        "Experience:\n" +
          resumeData.experience
            .map(
              (exp) =>
                `- ${exp.role} at ${exp.organization} (${exp.period}): ${exp.highlights.join(" | ")}`
            )
            .join("\n")
      );
    }
    if (resumeData.education?.length) {
      parts.push(
        "Education:\n" +
          resumeData.education
            .map((ed) => `- ${ed.degree} at ${ed.institution} (${ed.period})`)
            .join("\n")
      );
    }
    if (resumeData.projects?.length) {
      parts.push(
        "Resume Projects:\n" +
          resumeData.projects
            .map(
              (p) =>
                `- ${p.name} [${p.technologies.join(", ")}]: ${p.highlights.join(" | ")}`
            )
            .join("\n")
      );
    }
  } else {
    parts.push("CANDIDATE RESUME: No resume uploaded yet.");
  }

  if (projects.length > 0) {
    parts.push(
      "\nSAVED PORTFOLIO PROJECTS:\n" +
        projects
          .map(
            (p) =>
              `- ${p.title} (${p.technologies.join(", ")}): ${p.description}`
          )
          .join("\n")
    );
  }

  return parts.join("\n");
}

export async function generateInterviewPrepWithGemini(params: {
  jobRole: string;
  difficulty: DifficultyLevel;
  categories: string[];
  questionCount: number;
  resumeData: ParsedResumeData | null;
  projects: ProjectRecord[];
}): Promise<PrepQuestionItem[]> {
  const ai = getGeminiClient();
  const context = buildCandidateContext(params.resumeData, params.projects);

  const response = await ai.models.generateContent({
    model: getModelName(),
    contents: [
      `Target Job Role: ${params.jobRole}`,
      `Difficulty Level: ${params.difficulty}`,
      `Requested Categories: ${params.categories.join(", ")}`,
      `Total Questions Requested: ${params.questionCount}`,
      "",
      context,
    ].join("\n"),
    config: {
      temperature: 0.4,
      responseMimeType: "application/json",
      responseSchema: prepSetSchema,
      systemInstruction: `You are an experienced technical interviewer and career coach.
Generate ${params.questionCount} personalized interview questions distributed across the requested categories (${params.categories.join(", ")}).

Calibration by difficulty:
- Beginner: core concepts, straightforward syntax/logic, foundational HR & project walkthroughs.
- Intermediate: real-world trade-offs, debugging, medium DSA patterns, normalization/indexing, OOP design, project architecture probes.
- Advanced: system design trade-offs, concurrency/performance bottlenecks, deep internals, edge-case DSA optimization, high-stakes behavioral scenarios.

Requirements:
1. Ground Technical and Project-Based questions directly in the candidate's actual resume skills, experience, and saved projects whenever available. State what each question is grounded in inside "grounded_in" (e.g., "Resume Skill: React", "Project: E-commerce API", or "Role Requirement: DBMS").
2. Use the exact category names from the requested list.
3. Provide a clear, realistic suggested_answer, a conceptual explanation for learning, and 3-4 concise key_points interviewers look for.`,
    },
  });

  const parsed = parseJsonResponse<{ questions: PrepQuestionItem[] }>(
    response.text,
    "generating interview prep questions"
  );
  return parsed.questions || [];
}

const mockStarterSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question_text: { type: Type.STRING },
          category: { type: Type.STRING },
        },
        required: ["question_text", "category"],
      },
    },
  },
  required: ["questions"],
};

export async function generateMockInterviewQuestionsWithGemini(params: {
  jobRole: string;
  difficulty: DifficultyLevel;
  focusArea: string;
  questionCount: number;
  resumeData: ParsedResumeData | null;
  projects: ProjectRecord[];
}): Promise<Array<{ question_text: string; category: string }>> {
  const ai = getGeminiClient();
  const context = buildCandidateContext(params.resumeData, params.projects);

  const response = await ai.models.generateContent({
    model: getModelName(),
    contents: [
      `Target Role: ${params.jobRole}`,
      `Difficulty: ${params.difficulty}`,
      `Focus Area: ${params.focusArea}`,
      `Number of Questions: ${params.questionCount}`,
      "",
      context,
    ].join("\n"),
    config: {
      temperature: 0.45,
      responseMimeType: "application/json",
      responseSchema: mockStarterSchema,
      systemInstruction: `You are conducting a realistic mock interview for a candidate.
Generate ${params.questionCount} sequential interview questions matching the target role, difficulty (${params.difficulty}), and focus area (${params.focusArea}).
Ground questions in the candidate's real resume skills, projects, and experience where applicable, mixing conceptual, practical, and behavioral depth appropriately.`,
    },
  });

  const parsed = parseJsonResponse<{
    questions: Array<{ question_text: string; category: string }>;
  }>(response.text, "generating mock interview questions");
  return parsed.questions || [];
}

const mockEvaluationSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    score: { type: Type.INTEGER },
    feedback: { type: Type.STRING },
    missing_points: { type: Type.ARRAY, items: { type: Type.STRING } },
    better_answer: { type: Type.STRING },
    follow_up_question: { type: Type.STRING },
  },
  required: [
    "score",
    "feedback",
    "missing_points",
    "better_answer",
    "follow_up_question",
  ],
};

export async function evaluateMockAnswerWithGemini(params: {
  jobRole: string;
  difficulty: DifficultyLevel;
  question: string;
  category: string;
  userAnswer: string;
  resumeData: ParsedResumeData | null;
  projects: ProjectRecord[];
}): Promise<{
  score: number;
  feedback: string;
  missing_points: string[];
  better_answer: string;
  follow_up_question: string;
}> {
  const ai = getGeminiClient();
  const context = buildCandidateContext(params.resumeData, params.projects);

  const response = await ai.models.generateContent({
    model: getModelName(),
    contents: [
      `Target Role: ${params.jobRole}`,
      `Difficulty: ${params.difficulty}`,
      `Category: ${params.category}`,
      `Question Asked: ${params.question}`,
      `Candidate's Answer: ${params.userAnswer}`,
      "",
      context,
    ].join("\n"),
    config: {
      temperature: 0.3,
      responseMimeType: "application/json",
      responseSchema: mockEvaluationSchema,
      systemInstruction: `You are evaluating a candidate's mock interview response fairly and constructively.

RULES:
1. Score from 0 to 100 based on technical accuracy, clarity, completeness, and alignment with the ${params.difficulty} level. If the answer is empty, vague, or incorrect, score it honestly and explain why.
2. Provide concise, actionable feedback highlighting what was good and what needs improvement.
3. List specific missing_points (key technical concepts, edge cases, complexity, or STAR structure details omitted by the candidate).
4. Provide a clear, well-structured better_answer the candidate can learn from.
5. Generate one sharp, relevant follow_up_question that naturally probes deeper based on what the candidate wrote (or missed).`,
    },
  });

  return parseJsonResponse<{
    score: number;
    feedback: string;
    missing_points: string[];
    better_answer: string;
    follow_up_question: string;
  }>(response.text, "evaluating mock interview answer");
}
