import type { Request, Response, NextFunction } from "express";
import {
  createAnswer,
  getAnswerByQuestion,
  getAnswerById,
  runCodingCode,
  submitCodeAnswer,
} from "../services/interview/answer.service.js";
import { createAnswerSchema, runCodeSchema, submitCodeSchema } from "../schemas/answer.schema.js";
import appError from "../utils/appError.js";

export const createAnswerController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const validatedData = createAnswerSchema.parse(req.body);

    const answer = await createAnswer({
      ...validatedData,
      userId: req.user?.userId,
    });

    res.status(201).json({
      success: true,
      message: "Answer created successfully",
      data: answer,
    });
  } catch (error) {
    next(error);
  }
};

export const submitCodeAnswerController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const data = submitCodeSchema.parse(req.body);
    const result = await submitCodeAnswer({
      ...data,
      userId: req.user!.userId,
    });
    res.status(201).json({
      success: true,
      message: "Code submission reviewed",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const getAnswerByQuestionController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const questionId = req.params.questionId;

    if (typeof questionId !== "string") {
      throw new appError("Invalid question ID", 400);
    }

    const answer = await getAnswerByQuestion(questionId);

    res.status(200).json({
      success: true,
      message: "Answer fetched successfully",
      data: answer,
    });
  } catch (error) {
    next(error);
  }
};
export const getAnswerByIdController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const answerId = req.params.answerId;

    if (typeof answerId !== "string") {
      throw new appError("Invalid answer ID", 400);
    }

    const answer = await getAnswerById(answerId);

    res.status(200).json({
      success: true,
      message: "Answer fetched successfully",
      data: answer,
    });
  } catch (error) {
    next(error);
  }
};

export const runCodeController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const data = runCodeSchema.parse(req.body);
    const result = await runCodingCode({
      ...data,
      userId: req.user!.userId,
    });
    res.status(200).json({
      success: true,
      message: "Code tests completed",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};