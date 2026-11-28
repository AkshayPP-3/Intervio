import { z } from "zod";

export const createInterviewSchema = z.object({
  title: z
    .string()
    .min(1, "Interview title is required")
    .max(100, "Interview title must be at most 100 characters"),

  role: z
    .string()
    .min(1, "Role is required")
    .max(100, "Role must be at most 100 characters"),

  difficulty: z
    .string()
    .min(1, "Difficulty cannot be empty")
    .optional(),

  language: z
    .string()
    .min(1, "Language cannot be empty")
    .optional(),

  experienceLevel: z
    .enum(["Fresher", "Beginner", "Intermediate", "Experienced"])
    .optional(),

  interviewStyle: z
    .enum(["Generic", "Product-based", "Service-based", "Startup-style"])
    .optional(),

  roundTypes: z
    .array(z.enum([
      "APTITUDE",
      "TECHNICAL_MCQ",
      "CODING",
      "CORE_TECHNICAL",
      "PROJECTS_RESUME",
      "SYSTEM_DESIGN",
      "SQL_DATABASE",
      "DEBUGGING_CODE_REVIEW",
      "HR_BEHAVIORAL",
      "COMMUNICATION_MANAGERIAL",
      "SPECIALIZED",
    ]))
    .min(1)
    .max(11)
    .refine((roundTypes) => new Set(roundTypes).size === roundTypes.length, "Interview rounds cannot repeat")
    .optional(),
});
export const updateInterviewStatusSchema = z.object({
  status: z.enum([
    "IN_PROGRESS",
    "COMPLETED",
    "CANCELLED",
  ]),
});

export const updateInterviewRoundSchema = z.object({
  status: z.enum(["IN_PROGRESS", "COMPLETED"]),
});