import { Router } from "express";
import { requireAdmin } from "../../middleware/requireAdmin.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import {
  agentConfigParamsSchema,
  agentConfigVersionParamsSchema,
  saveAgentConfigBodySchema,
} from "./configuration.schemas.js";
import {
  getActiveAgentConfig,
  getAgentConfigVersion,
  listAgentConfigVersions,
  restoreAgentConfigVersion,
  saveNewAgentConfigVersion,
} from "./configuration.service.js";

const router = Router({ mergeParams: true });

router.use(requireAdmin);

router.get(
  "/config",
  validateRequest({ params: agentConfigParamsSchema }),
  async (req, res, next) => {
    try {
      const result = await getActiveAgentConfig(req.params.agentId);
      res.status(200).json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  "/config",
  validateRequest({
    params: agentConfigParamsSchema,
    body: saveAgentConfigBodySchema,
  }),
  async (req, res, next) => {
    try {
      const saved = await saveNewAgentConfigVersion(
        req.params.agentId,
        req.body,
        req
      );
      res.status(200).json({ data: saved });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  "/config-versions",
  validateRequest({ params: agentConfigParamsSchema }),
  async (req, res, next) => {
    try {
      const versions = await listAgentConfigVersions(req.params.agentId);
      res.status(200).json({ data: versions });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  "/config-versions/:version",
  validateRequest({ params: agentConfigVersionParamsSchema }),
  async (req, res, next) => {
    try {
      const versionRow = await getAgentConfigVersion(
        req.params.agentId,
        req.params.version
      );
      res.status(200).json({ data: versionRow });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/config-versions/:version/restore",
  validateRequest({ params: agentConfigVersionParamsSchema }),
  async (req, res, next) => {
    try {
      const restored = await restoreAgentConfigVersion(
        req.params.agentId,
        req.params.version,
        req
      );
      res.status(200).json({ data: restored });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
