import {prisma} from "../../config/prisma.js";
import appError from "../../utils/appError.js";
import {
  evaluateCodeSubmission,
  reactToInterviewAnswer,
} from "../ai/gemini.service.js";

interface CreateAnswerData {
  questionId: string;
  answerText?: string | undefined;
  audioUrl?: string | undefined;
  userId?: string | undefined;
}

const SKIP_ANSWER_TEXT = "I would like to skip this question.";

export const createAnswer = async (data: CreateAnswerData) => {
  const question = await prisma.question.findUnique({
    where: {
      id: data.questionId,
    },
    include: {
      round: true,
      followUpQuestion: true,
      interview: {
        include: {
          questions: {
            select: {
              id: true,
              questionText: true,
              order: true,
              roundId: true,
              round: { select: { order: true } },
              parentQuestionId: true,
              answer: { select: { answerText: true } },
            },
          },
        },
      },
    },
  });

  if (!question || (data.userId && question.interview.userId !== data.userId)) {
    throw new appError("Question not found", 404);
  }

  const existingAnswer = await prisma.answer.findUnique({
    where: {
      questionId: data.questionId,
    },
  });

  if (existingAnswer) {
    throw new appError("Answer already exists for this question", 409);
  }

  const answer = await prisma.answer.create({
    data: {
      questionId: data.questionId,

      ...(data.answerText !== undefined && {
        answerText: data.answerText,
      }),

      ...(data.audioUrl !== undefined && {
        audioUrl: data.audioUrl,
      }),
    },
  });

  const remainingUnanswered = question.interview.questions.filter(
    (q) => q.id !== question.id && q.answer === null
  ).length;
  const isLastQuestion = remainingUnanswered === 0;

  let reaction: string | null = null;
  let followUpQuestion = null;
  const text = data.answerText?.trim();
  if (text) {
    if (text === SKIP_ANSWER_TEXT) {
      reaction = isLastQuestion
        ? "No problem at all. Let's wrap up and review your evaluation."
        : "No problem at all. Let's move on to the next question.";
    } else if (
      question.round?.roundType !== "APTITUDE" &&
      question.round?.roundType !== "TECHNICAL_MCQ" &&
      question.round?.roundType !== "CODING"
    ) {
      const allowFollowUp =
        question.round !== null &&
        question.parentQuestionId === null &&
        question.followUpQuestion === null &&
        [
          "CORE_TECHNICAL",
          "PROJECTS_RESUME",
          "SYSTEM_DESIGN",
          "HR_BEHAVIORAL",
          "COMMUNICATION_MANAGERIAL",
          "SPECIALIZED",
        ].includes(question.round.roundType);
      const interviewerResponse = await reactToInterviewAnswer({
        role: question.interview.role,
        difficulty: question.interview.difficulty,
        candidateLanguage: question.interview.language,
        roundType: question.round?.roundType ?? question.questionType ?? "TECHNICAL",
        questionText: question.questionText,
        answerText: text,
        previousAnswers: question.interview.questions
          .filter(
            (item) =>
              item.answer?.answerText &&
              item.parentQuestionId === null &&
              ((item.roundId === question.roundId && item.order < question.order) ||
                (question.round !== null &&
                  item.round !== null &&
                  item.round.order < question.round.order)),
          )
          .sort((a, b) => (a.round?.order ?? 0) - (b.round?.order ?? 0) || a.order - b.order)
          .slice(-6)
          .map((item) => ({ question: item.questionText, answer: item.answer!.answerText! })),
        allowFollowUp,
      });
      reaction = interviewerResponse.reaction;

      if (allowFollowUp && interviewerResponse.followUpQuestion) {
        followUpQuestion = await prisma.$transaction(async (tx) => {
          const existing = await tx.question.findUnique({
            where: { parentQuestionId: question.id },
          });
          if (existing) return existing;

          await tx.question.updateMany({
            where: {
              interviewId: question.interviewId,
              roundId: question.roundId,
              order: { gt: question.order },
            },
            data: { order: { increment: 1 } },
          });
          return tx.question.create({
            data: {
              interviewId: question.interviewId,
              roundId: question.roundId,
              parentQuestionId: question.id,
              questionText: interviewerResponse.followUpQuestion!,
              questionType: "FOLLOW_UP",
              order: question.order + 1,
            },
          });
        });
      }
    }
  }

  return {
    ...answer,
    reaction,
    followUpQuestion,
  };
};

export const submitCodeAnswer = async (data: {
  userId: string;
  questionId: string;
  language: string;
  code: string;
}) => {
  const question = await prisma.question.findFirst({
    where: {
      id: data.questionId,
      round: { roundType: "CODING", status: "IN_PROGRESS" },
      interview: { userId: data.userId },
    },
    include: {
      round: true,
      interview: { select: { role: true, difficulty: true } },
      answer: true,
    },
  });

  if (!question?.round) throw new appError("Active coding problem not found", 404);
  if (question.answer) throw new appError("A solution has already been submitted for this problem", 409);

  const evaluation = await evaluateCodeSubmission({
    role: question.interview.role,
    difficulty: question.interview.difficulty,
    language: data.language,
    problem: question.questionText,
    code: data.code,
  });

  const details = {
    overallScore: evaluation.overallScore,
    correctness: evaluation.correctness,
    reasoning: evaluation.reasoning,
    edgeCases: evaluation.edgeCases,
    codeQuality: evaluation.codeQuality,
    timeComplexity: evaluation.timeComplexity,
    spaceComplexity: evaluation.spaceComplexity,
    feedback: evaluation.feedback,
    expectedAnswer: evaluation.expectedAnswer,
    strengths: evaluation.strengths,
    improvements: evaluation.improvements,
  };
  const [answer] = await prisma.$transaction([
    prisma.answer.create({
      data: {
        questionId: question.id,
        answerText: data.code,
        codeLanguage: data.language,
        submittedCode: data.code,
        submittedAt: new Date(),
      },
    }),
    prisma.interviewRoundEvaluation.upsert({
      where: { roundId: question.round.id },
      create: {
        roundId: question.round.id,
        overallScore: evaluation.overallScore,
        details,
        feedback: evaluation.feedback,
        strengths: JSON.stringify(evaluation.strengths),
        weaknesses: JSON.stringify(evaluation.improvements),
      },
      update: {
        overallScore: evaluation.overallScore,
        details,
        feedback: evaluation.feedback,
        strengths: JSON.stringify(evaluation.strengths),
        weaknesses: JSON.stringify(evaluation.improvements),
      },
    }),
  ]);

  return { answer, evaluation };
};
export const getAnswerByQuestion = async (questionId: string) => {
  const answer = await prisma.answer.findUnique({
    where: {
      questionId,
    },
    include: {
      question: {
        select: {
          followUpQuestion: {
            select: {
              id: true,
              interviewId: true,
              roundId: true,
              parentQuestionId: true,
              questionText: true,
              questionType: true,
              order: true,
              choices: true,
              createdAt: true,
            },
          },
        },
      },
    },
  });

  if (!answer) {
    throw new appError("Answer not found", 404);
  }

  return answer;
};

export const getAnswerById = async (answerId: string) => {
  const answer = await prisma.answer.findUnique({
    where: {
      id: answerId,
    },
  });

  if (!answer) {
    throw new appError("Answer not found", 404);
  }

  return answer;
};