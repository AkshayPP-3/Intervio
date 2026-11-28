import { prisma } from "../../config/prisma.js";
import appError from "../../utils/appError.js";
import { evaluateInterview } from "../ai/gemini.service.js";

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

  // Send interview to Gemini
  const result = await evaluateInterview(evaluationData);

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
      await tx.interviewRoundEvaluation.upsert({
        where: { roundId: roundResult.roundId },
        create: {
          roundId: roundResult.roundId,
          overallScore: roundResult.overallScore,
          details: {
            strengths: roundResult.strengths,
            weaknesses: roundResult.weaknesses,
          },
          feedback: roundResult.feedback,
          strengths: JSON.stringify(roundResult.strengths),
          weaknesses: JSON.stringify(roundResult.weaknesses),
        },
        update: {
          overallScore: roundResult.overallScore,
          details: {
            strengths: roundResult.strengths,
            weaknesses: roundResult.weaknesses,
          },
          feedback: roundResult.feedback,
          strengths: JSON.stringify(roundResult.strengths),
          weaknesses: JSON.stringify(roundResult.weaknesses),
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