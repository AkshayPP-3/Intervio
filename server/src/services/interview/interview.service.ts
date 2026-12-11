import { prisma } from "../../config/prisma.js";
import appError from "../../utils/appError.js";
import {generateInterviewQuestions} from "../ai/gemini.service.js";

interface CreateInterviewData {
  title: string;
  role: string;
  difficulty?: string;
  language?: string;
  experienceLevel?: string;
  interviewStyle?: string;
  roundTypes?: InterviewRoundType[];
}

type InterviewRoundType =
  | "APTITUDE"
  | "TECHNICAL_MCQ"
  | "CODING"
  | "CORE_TECHNICAL"
  | "PROJECTS_RESUME"
  | "SYSTEM_DESIGN"
  | "SQL_DATABASE"
  | "DEBUGGING_CODE_REVIEW"
  | "HR_BEHAVIORAL"
  | "COMMUNICATION_MANAGERIAL"
  | "SPECIALIZED";

type GeneratedInterviewQuestion = Awaited<ReturnType<typeof generateInterviewQuestions>>[number] & {
  roundId: string;
};

const ROUND_CONFIG: Record<string, { title: string; durationSeconds: number }> = {
  APTITUDE: { title: "Aptitude and Assessment", durationSeconds: 25 * 60 },
  TECHNICAL_MCQ: { title: "Technical Assessment", durationSeconds: 30 * 60 },
  CODING: { title: "Coding Round", durationSeconds: 60 * 60 },
  CORE_TECHNICAL: { title: "Technical Interview - Core CS", durationSeconds: 35 * 60 },
  PROJECTS_RESUME: { title: "Projects and Resume", durationSeconds: 30 * 60 },
  SYSTEM_DESIGN: { title: "System Design", durationSeconds: 45 * 60 },
  SQL_DATABASE: { title: "SQL and Database Practical", durationSeconds: 30 * 60 },
  DEBUGGING_CODE_REVIEW: { title: "Debugging and Code Review", durationSeconds: 35 * 60 },
  HR_BEHAVIORAL: { title: "HR and Behavioral", durationSeconds: 25 * 60 },
  COMMUNICATION_MANAGERIAL: { title: "Communication and Managerial", durationSeconds: 20 * 60 },
  SPECIALIZED: { title: "Specialized Technical Round", durationSeconds: 30 * 60 },
};

const ROUND_QUESTION_COUNTS: Record<InterviewRoundType, number> = {
  APTITUDE: 8,
  TECHNICAL_MCQ: 10,
  CODING: 1,
  CORE_TECHNICAL: 4,
  PROJECTS_RESUME: 3,
  SYSTEM_DESIGN: 1,
  SQL_DATABASE: 3,
  DEBUGGING_CODE_REVIEW: 2,
  HR_BEHAVIORAL: 4,
  COMMUNICATION_MANAGERIAL: 3,
  SPECIALIZED: 3,
};

const DEFAULT_FRESHER_ROUNDS: InterviewRoundType[] = [
  "APTITUDE",
  "TECHNICAL_MCQ",
  "CODING",
  "CORE_TECHNICAL",
  "PROJECTS_RESUME",
  "HR_BEHAVIORAL",
];

export const createInterview = async (
  userId: string,
  data: CreateInterviewData
) => {
  const interview = await prisma.interview.create({
    data: {
      userId,
      title: data.title,
      role: data.role,

      ...(data.difficulty !== undefined && {
        difficulty: data.difficulty,
      }),

      ...(data.language !== undefined && {
        language: data.language,
      }),

      ...(data.experienceLevel !== undefined && {
        experienceLevel: data.experienceLevel,
      }),

      ...(data.interviewStyle !== undefined && {
        interviewStyle: data.interviewStyle,
      }),
    },
  });

  const selectedRoundTypes: InterviewRoundType[] =
    data.roundTypes?.length
      ? data.roundTypes
      : data.experienceLevel === "Fresher"
        ? DEFAULT_FRESHER_ROUNDS
        : ["CORE_TECHNICAL", "PROJECTS_RESUME", "SYSTEM_DESIGN", "HR_BEHAVIORAL"];

  const createdRounds = await prisma.interviewRound.createMany({
    data: selectedRoundTypes.map((roundType, index) => {
      const config = ROUND_CONFIG[roundType] ?? {
        title: "Specialized Interview Round",
        durationSeconds: 30 * 60,
      };
      return {
        interviewId: interview.id,
        roundType,
        title: config.title,
        order: index + 1,
        durationSeconds: config.durationSeconds,
      };
    }),
  });

  const rounds = await prisma.interviewRound.findMany({
    where: { interviewId: interview.id },
    orderBy: { order: "asc" },
  });

  try {
    const generatedQuestions: GeneratedInterviewQuestion[] = [];
    for (let offset = 0; offset < rounds.length; offset += 3) {
      const batch = rounds.slice(offset, offset + 3);
      const questionsByRound = await Promise.all(
        batch.map(async (round) => {
          const roundQuestions = await generateInterviewQuestions({
            role: data.role,
            roundType: round.roundType,
            count: ROUND_QUESTION_COUNTS[round.roundType],
            ...(data.difficulty !== undefined && { difficulty: data.difficulty }),
            ...(data.language !== undefined && { language: data.language }),
            ...(data.experienceLevel !== undefined && { experienceLevel: data.experienceLevel }),
            ...(data.interviewStyle !== undefined && { interviewStyle: data.interviewStyle }),
          });
          return roundQuestions.map((question) => ({
            ...question,
            roundId: round.id,
          }));
        }),
      );
      questionsByRound.forEach((questions) => generatedQuestions.push(...questions));
    }

    await prisma.question.createMany({
      data: generatedQuestions.map((question, index) => ({
        interviewId: interview.id,
        roundId: question.roundId,
        questionText: question.questionText,
        questionType: question.questionType,
        ...(question.codingProblem
          ? { choices: question.codingProblem as unknown as object }
          : question.choices
            ? { choices: question.choices }
            : {}),
        ...(question.correctOptionIndex !== undefined && {
          correctOptionIndex: question.correctOptionIndex,
        }),
        order: index + 1,
      })),
    });
  } catch (error) {
    await prisma.interview.delete({ where: { id: interview.id } }).catch(() => {});
    throw error;
  }

  return {
    interview,
    questionsCreated: rounds.reduce((total, round) => total + ROUND_QUESTION_COUNTS[round.roundType], 0),
    roundsCreated: createdRounds.count,
  };
};
export const getInterviewById = async (
  userId: string,
  interviewId: string
) => {
  const interview = await prisma.interview.findFirst({
    where: {
      id: interviewId,
      userId,
    },
    include: {
      questions: {
        orderBy: {
          order: "asc",
        },
        select: {
          id: true,
          interviewId: true,
          roundId: true,
          questionText: true,
          questionType: true,
          order: true,
          createdAt: true,
          choices: true,
          correctOptionIndex: true,
          answer: true,
        },
      },
      evaluation: true,
      rounds: {
        orderBy: { order: "asc" },
        include: {
          evaluation: true,
        },
      },
    },
  });

  if (!interview) {
    throw new appError("Interview not found", 404);
  }

  const isCompleted = interview.status === "COMPLETED";
  const roundById = new Map(interview.rounds.map((r) => [r.id, r]));
  const questionReviews: Record<
    string,
    {
      expectedAnswer: string;
      mistakeFeedback: string;
      isCorrect?: boolean;
      marksAwarded?: number;
      maxMarks?: number;
    }
  > = {};

  if (isCompleted) {
    for (const round of interview.rounds) {
      const details =
        typeof round.evaluation?.details === "object" && round.evaluation.details !== null
          ? (round.evaluation.details as Record<string, unknown>)
          : null;
      if (details && Array.isArray(details.questionReviews)) {
        for (const rev of details.questionReviews) {
          if (
            typeof rev === "object" &&
            rev !== null &&
            "questionId" in rev &&
            typeof (rev as any).questionId === "string"
          ) {
            const r = rev as any;
            questionReviews[r.questionId] = {
              expectedAnswer: typeof r.expectedAnswer === "string" ? r.expectedAnswer : "",
              mistakeFeedback: typeof r.mistakeFeedback === "string" ? r.mistakeFeedback : "",
              ...(typeof r.isCorrect === "boolean" ? { isCorrect: r.isCorrect } : {}),
              ...(typeof r.marksAwarded === "number" ? { marksAwarded: r.marksAwarded } : {}),
              ...(typeof r.maxMarks === "number" ? { maxMarks: r.maxMarks } : {}),
            };
          }
        }
      }
      if (round.roundType === "CODING" && details && typeof details.expectedAnswer === "string") {
        const codingQuestions = interview.questions.filter((q) => q.roundId === round.id);
        for (const cq of codingQuestions) {
          if (!questionReviews[cq.id]) {
            questionReviews[cq.id] = {
              expectedAnswer: details.expectedAnswer,
              mistakeFeedback:
                typeof details.feedback === "string"
                  ? details.feedback
                  : round.evaluation?.feedback ?? "",
            };
          }
        }
      }
    }
  }

  const normalizedQuestions = interview.questions.map((q) => {
    const rawChoices = q.choices as unknown;
    const isCodingPayload =
      typeof rawChoices === "object" &&
      rawChoices !== null &&
      !Array.isArray(rawChoices) &&
      (rawChoices as Record<string, unknown>).kind === "CODING_PROBLEM";
    const storedCodingProblem = isCodingPayload ? rawChoices as Record<string, unknown> : null;
    const hiddenTestCases = storedCodingProblem?.hiddenTestCases;
    const codingProblem = storedCodingProblem
      ? Object.fromEntries(
          Object.entries(storedCodingProblem).filter(([key]) => key !== "hiddenTestCases" && key !== "hiddenTestCount"),
        )
      : null;
    if (codingProblem) {
      codingProblem.hiddenTestCount = Array.isArray(hiddenTestCases) ? hiddenTestCases.length : 0;
    }

    const round = q.roundId ? roundById.get(q.roundId) : undefined;
    const isMcq = round?.roundType === "APTITUDE" || round?.roundType === "TECHNICAL_MCQ" || Array.isArray(rawChoices);
    if (isCompleted && isMcq && typeof q.correctOptionIndex === "number" && !questionReviews[q.id]) {
      const choicesList = Array.isArray(rawChoices) ? (rawChoices as string[]) : [];
      const correctOpt = choicesList[q.correctOptionIndex];
      const isCorrect = q.answer?.answerText === String(q.correctOptionIndex);
      questionReviews[q.id] = {
        expectedAnswer: correctOpt
          ? `Correct option: ${String.fromCharCode(65 + q.correctOptionIndex)}. ${correctOpt}`
          : "",
        mistakeFeedback: isCorrect
          ? "Correct! You earned 1 mark for this question."
          : "Incorrect option selected. 0 marks awarded for this question.",
        isCorrect,
        marksAwarded: isCorrect ? 1 : 0,
        maxMarks: 1,
      };
    }

    return {
      id: q.id,
      interviewId: q.interviewId,
      roundId: q.roundId,
      questionText: q.questionText,
      questionType: q.questionType,
      order: q.order,
      createdAt: q.createdAt,
      choices: Array.isArray(rawChoices) ? rawChoices : null,
      codingProblem,
      ...(isCompleted ? { correctOptionIndex: q.correctOptionIndex } : {}),
      answer: q.answer,
    };
  });

  return {
    ...interview,
    questions: normalizedQuestions,
    ...(isCompleted ? { questionReviews } : {}),
  };
};

export const updateInterviewRound = async (
  userId: string,
  interviewId: string,
  roundId: string,
  status: "IN_PROGRESS" | "COMPLETED",
) => {
  const round = await prisma.interviewRound.findFirst({
    where: {
      id: roundId,
      interviewId,
      interview: { userId },
    },
    include: {
      interview: { select: { id: true } },
      questions: {
        select: {
          id: true,
          choices: true,
          correctOptionIndex: true,
          answer: { select: { answerText: true } },
        },
      },
    },
  });
  if (!round) throw new appError("Interview round not found", 404);

  if (status === "IN_PROGRESS") {
    const earlierIncomplete = await prisma.interviewRound.findFirst({
      where: {
        interviewId,
        order: { lt: round.order },
        status: { notIn: ["COMPLETED", "SKIPPED"] },
      },
    });
    if (earlierIncomplete) throw new appError("Complete the previous round first", 409);

    return prisma.interviewRound.update({
      where: { id: round.id },
      data: {
        status: "IN_PROGRESS",
        startedAt: round.startedAt ?? new Date(),
      },
    });
  }

  if (round.status !== "IN_PROGRESS") {
    throw new appError("Only an active round can be completed", 409);
  }

  const unanswered = round.questions.filter((question) => question.answer === null);
  if (unanswered.length > 0) {
    await prisma.answer.createMany({
      data: unanswered.map((question) => ({
        questionId: question.id,
        answerText: "Time expired before this question was answered.",
      })),
      skipDuplicates: true,
    });
  }

  if (round.roundType === "APTITUDE" || round.roundType === "TECHNICAL_MCQ") {
    const answers = await prisma.answer.findMany({
      where: { questionId: { in: round.questions.map((question) => question.id) } },
      select: { questionId: true, answerText: true },
    });
    const answerByQuestion = new Map(answers.map((answer) => [answer.questionId, answer.answerText]));
    const correct = round.questions.filter(
      (question) =>
        answerByQuestion.get(question.id) === String(question.correctOptionIndex),
    ).length;
    const total = round.questions.length;
    const missed = total - correct;
    const score = total ? Math.round((correct / total) * 100) : 0;
    const strengths = [
      correct >= total * 0.7
        ? `You answered ${correct} of ${total} correctly, demonstrating strong knowledge in this round.`
        : correct > 0
          ? `You answered ${correct} of ${total} correctly, giving you a good foundation to build on.`
          : "You completed the round and now have a clear starting point for focused practice.",
    ];
    const weaknesses = [
      missed > 0
        ? `Review the key ideas behind the ${missed} missed ${missed === 1 ? "question" : "questions"}, then try similar ones.`
        : "No specific gaps stood out. Keep practicing to maintain this strong result.",
    ];
    const feedback =
      correct >= total * 0.7
        ? `${correct} of ${total} questions correct (${score}%). That's a strong result.`
        : `${correct} of ${total} questions correct (${score}%). Keep building on this progress.`;
    const details = {
      correct,
      total,
      points: correct,
      maxPoints: total,
      marksPerQuestion: 1,
      negativeMarking: 0,
      scoring: "one_mark_per_correct_no_negative",
    };

    await prisma.interviewRoundEvaluation.upsert({
      where: { roundId: round.id },
      create: {
        roundId: round.id,
        overallScore: score,
        details: { ...details, strengths, weaknesses },
        feedback,
        strengths: JSON.stringify(strengths),
        weaknesses: JSON.stringify(weaknesses),
      },
      update: {
        overallScore: score,
        details: { ...details, strengths, weaknesses },
        feedback,
        strengths: JSON.stringify(strengths),
        weaknesses: JSON.stringify(weaknesses),
      },
    });
  }

  return prisma.interviewRound.update({
    where: { id: round.id },
    data: { status: "COMPLETED", completedAt: new Date() },
  });
};

export const getUserInterviews = async (userId: string) => {
  const interviews = await prisma.interview.findMany({
    where: {
      userId,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return interviews;
};

export const updateInterviewStatus = async (
  userId: string,
  interviewId: string,
  status: "IN_PROGRESS" | "COMPLETED" | "CANCELLED"
) => {
  const interview = await prisma.interview.findFirst({
    where: {
      id: interviewId,
      userId,
    },
  });

  if (!interview) {
    throw new appError("Interview not found", 404);
  }

  const updatedInterview = await prisma.interview.update({
    where: {
      id: interviewId,
    },
    data: {
      status,
    },
  });

  return updatedInterview;
};

export const deleteInterview = async (
  userId: string,
  interviewId: string
) => {
  const interview = await prisma.interview.findFirst({
    where: {
      id: interviewId,
      userId,
    },
  });

  if (!interview) {
    throw new appError("Interview not found", 404);
  }

  await prisma.interview.delete({
    where: {
      id: interviewId,
    },
  });

  return {
    message: "Interview deleted successfully",
  };
};