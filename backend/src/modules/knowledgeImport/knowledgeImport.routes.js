import { Router } from "express";
import multer from "multer";
import { requireAdmin } from "../../middleware/requireAdmin.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import {
  applyImportedKnowledgeBodySchema,
  businessImportParamsSchema,
} from "./knowledgeImport.schemas.js";
import {
  applyBusinessKnowledge,
  extractBusinessKnowledge,
} from "./knowledgeImport.service.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max for client onboarding files
  },
});

const router = Router({ mergeParams: true });
router.use(requireAdmin);

router.post(
  "/extract",
  validateRequest({ params: businessImportParamsSchema }),
  upload.single("file"),
  async (req, res, next) => {
    try {
      const result = await extractBusinessKnowledge(req.params.businessId, {
        file: req.file || null,
        rawText: req.body?.rawText,
      });
      res.status(200).json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/apply",
  validateRequest({
    params: businessImportParamsSchema,
    body: applyImportedKnowledgeBodySchema,
  }),
  async (req, res, next) => {
    try {
      const result = await applyBusinessKnowledge(
        req.params.businessId,
        req.body,
        req
      );
      res.status(200).json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
