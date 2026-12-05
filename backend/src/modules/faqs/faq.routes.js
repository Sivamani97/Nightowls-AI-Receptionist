import { Router } from "express";
import { requireAdmin } from "../../middleware/requireAdmin.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import {
  businessFaqParamsSchema,
  createFaqBodySchema,
  faqIdParamsSchema,
  scopedFaqParamsSchema,
  updateFaqBodySchema,
} from "./faq.schemas.js";
import {
  createBusinessFaq,
  deleteFaq,
  getBusinessFaq,
  listBusinessFaqs,
  updateFaq,
} from "./faq.service.js";

export const businessFaqsRouter = Router({ mergeParams: true });
businessFaqsRouter.use(requireAdmin);

businessFaqsRouter.get(
  "/",
  validateRequest({ params: businessFaqParamsSchema }),
  async (req, res, next) => {
    try {
      const items = await listBusinessFaqs(req.params.businessId);
      res.status(200).json({ data: items });
    } catch (err) {
      next(err);
    }
  }
);

businessFaqsRouter.post(
  "/",
  validateRequest({
    params: businessFaqParamsSchema,
    body: createFaqBodySchema,
  }),
  async (req, res, next) => {
    try {
      const created = await createBusinessFaq(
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

businessFaqsRouter.get(
  "/:id",
  validateRequest({ params: scopedFaqParamsSchema }),
  async (req, res, next) => {
    try {
      const item = await getBusinessFaq(req.params.id, req.params.businessId);
      res.status(200).json({ data: item });
    } catch (err) {
      next(err);
    }
  }
);

businessFaqsRouter.patch(
  "/:id",
  validateRequest({
    params: scopedFaqParamsSchema,
    body: updateFaqBodySchema,
  }),
  async (req, res, next) => {
    try {
      const updated = await updateFaq(
        req.params.id,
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

businessFaqsRouter.delete(
  "/:id",
  validateRequest({ params: scopedFaqParamsSchema }),
  async (req, res, next) => {
    try {
      const result = await deleteFaq(
        req.params.id,
        req,
        req.params.businessId
      );
      res.status(200).json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);

export const faqsRouter = Router();
faqsRouter.use(requireAdmin);

faqsRouter.patch(
  "/:id",
  validateRequest({
    params: faqIdParamsSchema,
    body: updateFaqBodySchema,
  }),
  async (req, res, next) => {
    try {
      const updated = await updateFaq(req.params.id, req.body, req);
      res.status(200).json({ data: updated });
    } catch (err) {
      next(err);
    }
  }
);

faqsRouter.delete(
  "/:id",
  validateRequest({ params: faqIdParamsSchema }),
  async (req, res, next) => {
    try {
      const result = await deleteFaq(req.params.id, req);
      res.status(200).json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);
