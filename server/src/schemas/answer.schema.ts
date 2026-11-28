import { z } from "zod";

export const createAnswerSchema = z.object({
  questionId: z
    .string()
    .uuid("Invalid question ID"),

  answerText: z
    .string()
    .max(5000, "Answer cannot exceed 5000 characters")
    .optional(),

  audioUrl: z
    .string()
    .url("Invalid audio URL")
    .optional(),
});

export const submitCodeSchema = z.object({
  questionId: z.string().uuid("Invalid question ID"),
  language: z.enum(["javascript", "typescript", "python", "java", "cpp", "csharp", "go", "rust"]),
  code: z.string().min(1, "Code is required").max(20000, "Code cannot exceed 20000 characters"),
});