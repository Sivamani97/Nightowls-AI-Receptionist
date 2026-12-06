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
import {
  processVoiceDemoTurn,
  processVoiceDemoTurnStream,
  startVoiceDemo,
} from "./voiceDemo.service.js";

const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB max audio clip
  },
});

function parseTurnUpload(req, _res, next) {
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
}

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
  parseTurnUpload,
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

router.post(
  "/turn-stream",
  validateRequest({ params: agentDemoParamsSchema }),
  audioUpload.single("audio"),
  parseTurnUpload,
  async (req, res, next) => {
    try {
      res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("X-Accel-Buffering", "no");
      if (typeof res.flushHeaders === "function") {
        res.flushHeaders();
      }

      const emitEvent = (payload) => {
        if (!res.writableEnded) {
          res.write(`${JSON.stringify(payload)}\n`);
        }
      };

      await processVoiceDemoTurnStream(
        req.params.agentId,
        {
          file: req.file || null,
          text: req.body.text,
          history: req.body.history,
          languageCode: req.body.languageCode,
          speaker: req.body.speaker,
        },
        emitEvent
      );

      res.end();
    } catch (err) {
      if (res.headersSent) {
        res.write(
          `${JSON.stringify({
            type: "error",
            message: err.message || "Voice turn streaming failed.",
          })}\n`
        );
        res.end();
        return;
      }
      next(err);
    }
  }
);

export default router;
