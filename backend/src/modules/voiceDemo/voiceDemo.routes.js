import { Router } from "express";
import multer from "multer";
import { requireAdmin } from "../../middleware/requireAdmin.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import { HttpError } from "../../utils/httpError.js";
import {
  agentDemoParamsSchema,
  startDemoBodySchema,
  turnDemoBodySchema,
} from "./voiceDemo.schemas.js";
import { processVoiceDemoTurn, startVoiceDemo } from "./voiceDemo.service.js";

const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB max audio clip
  },
});

const router = Router({ mergeParams: true });
router.use(requireAdmin);

router.post(
  "/start",
  validateRequest({
    params: agentDemoParamsSchema,
    body: startDemoBodySchema,
  }),
  async (req, res, next) => {
    try {
      const result = await startVoiceDemo(req.params.agentId, req.body);
      res.status(200).json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/turn",
  validateRequest({ params: agentDemoParamsSchema }),
  audioUpload.single("audio"),
  (req, _res, next) => {
    const parsed = turnDemoBodySchema.safeParse(req.body || {});
    if (!parsed.success) {
      return next(parsed.error);
    }
    req.body = parsed.data;
    if (!req.file && !req.body.text) {
      return next(
        new HttpError(
          400,
          "VALIDATION_ERROR",
          "Provide either a recorded audio clip or a text message."
        )
      );
    }
    return next();
  },
  async (req, res, next) => {
    try {
      const result = await processVoiceDemoTurn(req.params.agentId, {
        file: req.file || null,
        text: req.body.text,
        history: req.body.history,
        languageCode: req.body.languageCode,
        speaker: req.body.speaker,
      });
      res.status(200).json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
