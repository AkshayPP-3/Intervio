import { prisma } from "../../config/prisma.js";
import appError from "../../utils/appError.js";
import { evaluateInterview, reviewInterviewQuestions } from "../ai/gemini.service.js";
import type { QuestionReviewItem } from "../ai/gemini.service.js";

interface CreateEvaluationData {
  interviewId: string;
  overallScore?: number | undefined;
  technicalScore?: number | undefined;
  communicationScore?: number | undefined;
  confidenceScore?: number | undefined;
  feedback?: string | undefined;
  strengths?: string | undefined;
  weaknesses?: string | undefined;
}

export const createEvaluation = async (
  userId: string,
  data: CreateEvaluationData
) => {
  // Check that the interview belongs to the logged-in user
  const interview = await prisma.interview.findFirst({
    where: {
      id: data.interviewId,
      userId,
    },
  });

  if (!interview) {
    throw new appError("Interview not found", 404);
  }

  const existingEvaluation = await prisma.evaluation.findUnique({
    where: {
      interviewId: data.interviewId,
    },
  });

  if (existingEvaluation) {
    throw new appError(
      "Evaluation already exists for this interview",
      409
    );
  }

  const evaluation = await prisma.evaluation.create({
    data: {
      interviewId: data.interviewId,

      ...(data.overallScore !== undefined && {
        overallScore: data.overallScore,
      }),

      ...(data.technicalScore !== undefined && {
        technicalScore: data.technicalScore,
      }),

      ...(data.communicationScore !== undefined && {
        communicationScore: data.communicationScore,
      }),

      ...(data.confidenceScore !== undefined && {
        confidenceScore: data.confidenceScore,
      }),

      ...(data.feedback !== undefined && {
        feedback: data.feedback,
      }),

      ...(data.strengths !== undefined && {
        strengths: data.strengths,
      }),

      ...(data.weaknesses !== undefined && {
        weaknesses: data.weaknesses,
      }),
    },
  });

  return evaluation;
};

export const getEvaluationByInterview = async (
  userId: string,
  interviewId: string
) => {
  const evaluation = await prisma.evaluation.findFirst({
    where: {
      interviewId,
      interview: {
        userId,
      },
    },
  });

  if (!evaluation) {
    throw new appError("Evaluation not found", 404);
  }

  return evaluation;
};

export const getEvaluationById = async (
  userId: string,
  evaluationId: string
) => {
  const evaluation = await prisma.evaluation.findFirst({
    where: {
      id: evaluationId,
      interview: {
        userId,
      },
    },
  });

  if (!evaluation) {
    throw new appError("Evaluation not found", 404);
  }

  return evaluation;
};

export const createAIEvaluation = async (
  userId: string,
  interviewId: string
) => {
  // Get interview only if it belongs to logged-in user
  const interview = await prisma.interview.findFirst({
    where: {
      id: interviewId,
      userId,
    },
    include: {
      questions: {
        include: {
          answer: true,
        },
        orderBy: {
          order: "asc",
        },
      },
      rounds: {
        orderBy: { order: "asc" },
        include: {
          questions: {
            include: { answer: true },
            orderBy: { order: "asc" },
          },
          evaluation: true,
        },
      },
    },
  });

  if (!interview) {
    throw new appError("Interview not found", 404);
  }

  // Don't evaluate an already completed interview
  if (interview.status === "COMPLETED") {
    throw new appError(
      "Interview is already completed",
      400
    );
  }

  const existingEvaluation = await prisma.evaluation.findUnique({
    where: {
      interviewId,
    },
  });

  if (existingEvaluation) {
    throw new appError(
      "Evaluation already exists for this interview",
      409
    );
  }

  // Check that every question has an answer
  const unansweredQuestions = interview.questions.filter(
    (question) =>
      !question.answer ||
      !question.answer.answerText ||
      question.answer.answerText.trim() === ""
  );

  if (unansweredQuestions.length > 0) {
    throw new appError(
      "All interview questions must be answered before evaluation",
      400
    );
  }

  // Prepare data for Gemini
  const evaluationData = {
    role: interview.role,
    difficulty: interview.difficulty,
    language: interview.language,

    questions: interview.questions.map((question) => ({
      question: question.questionText,
      answer: question.answer!.answerText!,
    })),
    rounds: interview.rounds
      .filter(
        (round) =>
          !(
            (round.roundType === "APTITUDE" || round.roundType === "TECHNICAL_MCQ") &&
            round.evaluation
          ) &&
          !(round.roundType === "CODING" && round.evaluation),
      )
      .map((round) => ({
        id: round.id,
        title: round.title,
        roundType: round.roundType,
        questions: round.questions.map((question) => ({
          question: question.questionText,
          answer: question.answer?.answerText ?? "",
        })),
      })),
  };

  // Send interview to Intervio AI + generate detailed per-question reviews per round in parallel
  const roundsNeedingQuestionReview = interview.rounds.filter((round) => {
    const existingDetails =
      typeof round.evaluation?.details === "object" && round.evaluation.details !== null
        ? (round.evaluation.details as Record<string, unknown>)
        : null;
    if (round.roundType === "CODING" && existingDetails && typeof existingDetails.expectedAnswer === "string") {
      return false;
    }
    return round.questions.length > 0;
  });

  const [result, roundReviewEntries] = await Promise.all([
    evaluateInterview(evaluationData),
    Promise.all(
      roundsNeedingQuestionReview.map(async (round) => {
        try {
          const items = await reviewInterviewQuestions({
            role: interview.role,
            difficulty: interview.difficulty,
            language: interview.language,
            roundType: round.roundType,
            roundTitle: round.title,
            questions: round.questions.map((q) => ({
              questionId: q.id,
              questionText: q.questionText,
              answerText: q.answer?.answerText ?? "",
              choices: Array.isArray(q.choices) ? (q.choices as string[]) : null,
              correctOptionIndex: q.correctOptionIndex,
            })),
          });
          return [round.id, items] as const;
        } catch (err) {
          console.warn(`Question review skipped for round ${round.id}:`, err);
          return [round.id, [] as QuestionReviewItem[]] as const;
        }
      }),
    ),
  ]);

  const reviewsByRoundId = new Map<string, QuestionReviewItem[]>(roundReviewEntries);

  return prisma.$transaction(async (tx) => {
    const evaluation = await tx.evaluation.create({
      data: {
        interviewId: interview.id,
        overallScore: result.overallScore,
        technicalScore: result.technicalScore,
        communicationScore: result.communicationScore,
        confidenceScore: result.confidenceScore,
        feedback: result.feedback,
        strengths: JSON.stringify(result.strengths),
        weaknesses: JSON.stringify(result.weaknesses),
      },
    });

    for (const roundResult of result.roundEvaluations) {
      const round = interview.rounds.find((r) => r.id === roundResult.roundId);
      const questionReviews = reviewsByRoundId.get(roundResult.roundId) ?? [];
      await tx.interviewRoundEvaluation.upsert({
        where: { roundId: roundResult.roundId },
        create: {
          roundId: roundResult.roundId,
          overallScore: roundResult.overallScore,
          details: {
            strengths: roundResult.strengths,
            weaknesses: roundResult.weaknesses,
            ...(questionReviews.length > 0 ? { questionReviews } : {}),
          } as unknown as object,
          feedback: roundResult.feedback,
          strengths: JSON.stringify(roundResult.strengths),
          weaknesses: JSON.stringify(roundResult.weaknesses),
        },
        update: {
          overallScore: roundResult.overallScore,
          details: {
            ...(typeof round?.evaluation?.details === "object" && round.evaluation.details !== null
              ? (round.evaluation.details as Record<string, unknown>)
              : {}),
            strengths: roundResult.strengths,
            weaknesses: roundResult.weaknesses,
            ...(questionReviews.length > 0 ? { questionReviews } : {}),
          } as unknown as object,
          feedback: roundResult.feedback,
          strengths: JSON.stringify(roundResult.strengths),
          weaknesses: JSON.stringify(roundResult.weaknesses),
        },
      });
    }

    // Merge questionReviews into pre-evaluated deterministic rounds (APTITUDE / TECHNICAL_MCQ / timed-out CODING)
    for (const round of interview.rounds) {
      if (result.roundEvaluations.some((r) => r.roundId === round.id)) continue;
      const rawReviews = reviewsByRoundId.get(round.id);
      if (!rawReviews || rawReviews.length === 0) continue;

      const isMcq = round.roundType === "APTITUDE" || round.roundType === "TECHNICAL_MCQ";
      const enrichedReviews = rawReviews.map((rev) => {
        if (!isMcq) return rev;
        const q = round.questions.find((item) => item.id === rev.questionId);
        const isCorrect = q ? q.answer?.answerText === String(q.correctOptionIndex) : false;
        return {
          ...rev,
          isCorrect,
          marksAwarded: isCorrect ? 1 : 0,
          maxMarks: 1,
        };
      });

      const existingDetails =
        typeof round.evaluation?.details === "object" && round.evaluation.details !== null
          ? (round.evaluation.details as Record<string, unknown>)
          : {};

      await tx.interviewRoundEvaluation.upsert({
        where: { roundId: round.id },
        create: {
          roundId: round.id,
          overallScore: round.evaluation?.overallScore ?? null,
          details: {
            ...existingDetails,
            questionReviews: enrichedReviews,
          } as unknown as object,
          feedback: round.evaluation?.feedback ?? null,
        },
        update: {
          details: {
            ...existingDetails,
            questionReviews: enrichedReviews,
          } as unknown as object,
        },
      });
    }

    await tx.interview.update({
      where: { id: interview.id },
      data: { status: "COMPLETED" },
    });

    return evaluation;
  });
};

export const getUserReports = async (userId: string, limit = 40) => {
  const safeLimit = Math.min(Math.max(limit, 1), 100);
  const interviews = await prisma.interview.findMany({
    where: {
      userId,
      status: "COMPLETED",
      evaluation: { isNot: null },
    },
    orderBy: { createdAt: "desc" },
    take: safeLimit,
    include: {
      evaluation: true,
    },
  });

  return interviews
    .filter((item) => item.evaluation !== null)
    .map(({ evaluation, ...interview }) => ({
      interview,
      evaluation: evaluation!,
    }));
};