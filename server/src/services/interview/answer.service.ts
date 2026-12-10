import {prisma} from "../../config/prisma.js";
import appError from "../../utils/appError.js";
import {
  evaluateCodeSubmission,
  reactToInterviewAnswer,
} from "../ai/gemini.service.js";
import {
  detectCodeLanguage,
  executeSandboxedCode,
  isLanguageCompatible,
  runnerLanguageName,
} from "./code-runner.service.js";
import type { RunnerLanguage } from "./code-runner.service.js";

interface CreateAnswerData {
  questionId: string;
  answerText?: string | undefined;
  audioUrl?: string | undefined;
  userId?: string | undefined;
}

const SKIP_ANSWER_TEXT = "I would like to skip this question.";

type CodeTestCase = { input: string; expectedOutput: string };

type PublicCodeTestResult = {
  index: number;
  passed: boolean;
  verdict: string;
  stdout: string;
  diagnostic: string | null;
};

export type CodingRunReport = {
  sampleResults: PublicCodeTestResult[];
  customResults: PublicCodeTestResult[];
  hidden: { passed: number; total: number };
  passed: number;
  total: number;
  compileError: string | null;
  canSubmit: boolean;
};

function readStoredTestCases(value: unknown, limit: number): CodeTestCase[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item): CodeTestCase | null => {
      if (typeof item !== "object" || item === null) return null;
      const testCase = item as Record<string, unknown>;
      if (typeof testCase.input !== "string" || typeof testCase.output !== "string") return null;
      return { input: testCase.input.slice(0, 5000), expectedOutput: testCase.output.slice(0, 2000) };
    })
    .filter((item): item is CodeTestCase => item !== null)
    .slice(0, limit);
}

async function mapConcurrent<T, R>(items: T[], concurrency: number, run: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, async () => {
      while (nextIndex < items.length) {
        const index = nextIndex++;
        const item = items[index];
        if (item !== undefined) results[index] = await run(item);
      }
    }),
  );
  return results;
}

export const runCodingCode = async (data: {
  userId: string;
  questionId: string;
  language: RunnerLanguage;
  code: string;
  customTestCases?: CodeTestCase[];
}): Promise<CodingRunReport> => {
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

  const storedProblem =
    typeof question.choices === "object" && question.choices !== null && !Array.isArray(question.choices)
      ? question.choices as Record<string, unknown>
      : {};
  const samples = readStoredTestCases(storedProblem.examples, 4);
  const hidden = readStoredTestCases(storedProblem.hiddenTestCases, 6);
  const custom = (data.customTestCases ?? []).slice(0, 5);
  const testCases = [
    ...samples.map((testCase) => ({ ...testCase, kind: "sample" as const })),
    ...hidden.map((testCase) => ({ ...testCase, kind: "hidden" as const })),
    ...custom.map((testCase) => ({ ...testCase, kind: "custom" as const })),
  ];
  if (testCases.length === 0) throw new appError("This problem has no runnable test cases yet.", 422);

  const detectedLanguage = detectCodeLanguage(data.code);
  if (detectedLanguage && !isLanguageCompatible(data.language, detectedLanguage)) {
    const message = `This looks like ${runnerLanguageName(detectedLanguage)} code, but ${runnerLanguageName(data.language)} is selected. Switch the language to ${runnerLanguageName(detectedLanguage)} or rewrite your code in ${runnerLanguageName(data.language)}.`;
    return {
      sampleResults: samples.map((_, index) => ({
        index: index + 1,
        passed: false,
        verdict: "Language mismatch",
        stdout: "",
        diagnostic: index === 0 ? message : null,
      })),
      customResults: custom.map((_, index) => ({
        index: index + 1,
        passed: false,
        verdict: "Language mismatch",
        stdout: "",
        diagnostic: null,
      })),
      hidden: { passed: 0, total: hidden.length },
      passed: 0,
      total: samples.length + hidden.length,
      compileError: message,
      canSubmit: false,
    };
  }

  const firstTest = testCases[0]!;
  const firstExecution = await executeSandboxedCode({
    language: data.language,
    code: data.code,
    stdin: firstTest.input,
    ...(firstTest.kind !== "custom" || firstTest.expectedOutput.trim() !== ""
      ? { expectedOutput: firstTest.expectedOutput }
      : {}),
  });

  // Short-circuit if compilation fails (statusId === 6) so we don't burn extra Judge0 runs.
  if (firstExecution.statusId === 6) {
    const compileMessage = `${runnerLanguageName(data.language)} compilation/syntax error. Check your language selection or fix the code below.${firstExecution.diagnostic ? `\n${firstExecution.diagnostic}` : ""}`.slice(0, 2800);
    return {
      sampleResults: samples.map((_, index) => ({
        index: index + 1,
        passed: false,
        verdict: firstExecution.status,
        stdout: "",
        diagnostic: index === 0 ? firstExecution.diagnostic : null,
      })),
      customResults: custom.map((_, index) => ({
        index: index + 1,
        passed: false,
        verdict: firstExecution.status,
        stdout: "",
        diagnostic: null,
      })),
      hidden: { passed: 0, total: hidden.length },
      passed: 0,
      total: samples.length + hidden.length,
      compileError: compileMessage,
      canSubmit: false,
    };
  }

  const remainingExecutions = await mapConcurrent(testCases.slice(1), 2, (testCase) =>
    executeSandboxedCode({
      language: data.language,
      code: data.code,
      stdin: testCase.input,
      ...(testCase.kind !== "custom" || testCase.expectedOutput.trim() !== ""
        ? { expectedOutput: testCase.expectedOutput }
        : {}),
    }),
  );
  const executions = [firstExecution, ...remainingExecutions];
  const toPublicResult = (execution: (typeof executions)[number], index: number): PublicCodeTestResult => ({
    index: index + 1,
    passed: execution.passed,
    verdict: execution.status,
    stdout: execution.stdout,
    diagnostic: execution.diagnostic,
  });

  const sampleExecutions = executions.slice(0, samples.length);
  const hiddenExecutions = executions.slice(samples.length, samples.length + hidden.length);
  const customExecutions = executions.slice(samples.length + hidden.length);
  const blockingExecution = executions.find((execution) => execution.hasExecutionError);
  const compileError = blockingExecution
    ? `${runnerLanguageName(data.language)} could not run this code. It may be written in another language or contain a syntax/runtime error. Select the matching language or fix the code.${blockingExecution.diagnostic ? `\n${blockingExecution.diagnostic}` : ""}`.slice(0, 2800)
    : null;
  const passed = [...sampleExecutions, ...hiddenExecutions].filter((execution) => execution.passed).length;

  return {
    sampleResults: sampleExecutions.map(toPublicResult),
    customResults: customExecutions.map(toPublicResult),
    hidden: {
      passed: hiddenExecutions.filter((execution) => execution.passed).length,
      total: hiddenExecutions.length,
    },
    passed,
    total: sampleExecutions.length + hiddenExecutions.length,
    compileError,
    canSubmit: compileError === null,
  };
};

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
  language: RunnerLanguage;
  code: string;
}) => {
  const tests = await runCodingCode(data);
  if (!tests.canSubmit) throw new appError(tests.compileError ?? "Fix the code before submitting.", 422);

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
    testSummary: { passed: tests.passed, total: tests.total },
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

  return { answer, evaluation, tests };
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