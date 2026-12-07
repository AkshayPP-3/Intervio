import { Router } from "express";
import {
  createAnswerController,
  getAnswerByQuestionController,
  getAnswerByIdController,
  runCodeController,
  submitCodeAnswerController,
} from "../controllers/answer.controller.js";
import authMiddleware from "../middleware/auth.middleware.js";
import { aiRateLimiter } from "../middleware/rateLimit.niddleware.js";
const answerRouter = Router();
answerRouter.post(
  "/code/run",
  authMiddleware,
  aiRateLimiter,
  runCodeController,
);
answerRouter.post(
  "/code",
  authMiddleware,
  aiRateLimiter,
  submitCodeAnswerController
);

answerRouter.post(
  "/",
  authMiddleware,
  createAnswerController
);

answerRouter.get(
  "/question/:questionId",
  authMiddleware,
  getAnswerByQuestionController
);

answerRouter.get(
  "/:answerId",
  authMiddleware,
  getAnswerByIdController
);

export default answerRouter;