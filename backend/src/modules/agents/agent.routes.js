import { Router } from "express";
import { requireAdmin } from "../../middleware/requireAdmin.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import {
  agentIdParamsSchema,
  businessAgentParamsSchema,
  createAgentBodySchema,
  scopedAgentParamsSchema,
  updateAgentBodySchema,
} from "./agent.schemas.js";
import {
  createAgent,
  getAgent,
  listBusinessAgents,
  previewAgentInstructions,
  updateAgent,
} from "./agent.service.js";

export const businessAgentsRouter = Router({ mergeParams: true });
businessAgentsRouter.use(requireAdmin);

businessAgentsRouter.get(
  "/",
  validateRequest({ params: businessAgentParamsSchema }),
  async (req, res, next) => {
    try {
      const agents = await listBusinessAgents(req.params.businessId);
      res.status(200).json({ data: agents });
    } catch (err) {
      next(err);
    }
  }
);

businessAgentsRouter.post(
  "/",
  validateRequest({
    params: businessAgentParamsSchema,
    body: createAgentBodySchema,
  }),
  async (req, res, next) => {
    try {
      const created = await createAgent(
        req.params.businessId,
        req.body,
        req
      );
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  }
);

businessAgentsRouter.get(
  "/:agentId",
  validateRequest({ params: scopedAgentParamsSchema }),
  async (req, res, next) => {
    try {
      const agent = await getAgent(
        req.params.agentId,
        req.params.businessId
      );
      res.status(200).json({ data: agent });
    } catch (err) {
      next(err);
    }
  }
);

businessAgentsRouter.patch(
  "/:agentId",
  validateRequest({
    params: scopedAgentParamsSchema,
    body: updateAgentBodySchema,
  }),
  async (req, res, next) => {
    try {
      const updated = await updateAgent(
        req.params.agentId,
        req.body,
        req,
        req.params.businessId
      );
      res.status(200).json({ data: updated });
    } catch (err) {
      next(err);
    }
  }
);

export const agentsRouter = Router();
agentsRouter.use(requireAdmin);

agentsRouter.get(
  "/:agentId",
  validateRequest({ params: agentIdParamsSchema }),
  async (req, res, next) => {
    try {
      const agent = await getAgent(req.params.agentId);
      res.status(200).json({ data: agent });
    } catch (err) {
      next(err);
    }
  }
);

agentsRouter.patch(
  "/:agentId",
  validateRequest({
    params: agentIdParamsSchema,
    body: updateAgentBodySchema,
  }),
  async (req, res, next) => {
    try {
      const updated = await updateAgent(req.params.agentId, req.body, req);
      res.status(200).json({ data: updated });
    } catch (err) {
      next(err);
    }
  }
);

agentsRouter.get(
  "/:agentId/instructions/preview",
  validateRequest({ params: agentIdParamsSchema }),
  async (req, res, next) => {
    try {
      const preview = await previewAgentInstructions(req.params.agentId);
      res.status(200).json({ data: preview });
    } catch (err) {
      next(err);
    }
  }
);
