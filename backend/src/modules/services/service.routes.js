import { Router } from "express";
import { requireAdmin } from "../../middleware/requireAdmin.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import {
  businessServiceParamsSchema,
  createServiceBodySchema,
  scopedServiceParamsSchema,
  serviceIdParamsSchema,
  updateServiceBodySchema,
} from "./service.schemas.js";
import {
  createBusinessService,
  deleteService,
  getBusinessService,
  listBusinessServices,
  updateService,
} from "./service.service.js";

export const businessServicesRouter = Router({ mergeParams: true });
businessServicesRouter.use(requireAdmin);

businessServicesRouter.get(
  "/",
  validateRequest({ params: businessServiceParamsSchema }),
  async (req, res, next) => {
    try {
      const items = await listBusinessServices(req.params.businessId);
      res.status(200).json({ data: items });
    } catch (err) {
      next(err);
    }
  }
);

businessServicesRouter.post(
  "/",
  validateRequest({
    params: businessServiceParamsSchema,
    body: createServiceBodySchema,
  }),
  async (req, res, next) => {
    try {
      const created = await createBusinessService(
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

businessServicesRouter.get(
  "/:id",
  validateRequest({ params: scopedServiceParamsSchema }),
  async (req, res, next) => {
    try {
      const item = await getBusinessService(
        req.params.id,
        req.params.businessId
      );
      res.status(200).json({ data: item });
    } catch (err) {
      next(err);
    }
  }
);

businessServicesRouter.patch(
  "/:id",
  validateRequest({
    params: scopedServiceParamsSchema,
    body: updateServiceBodySchema,
  }),
  async (req, res, next) => {
    try {
      const updated = await updateService(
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

businessServicesRouter.delete(
  "/:id",
  validateRequest({ params: scopedServiceParamsSchema }),
  async (req, res, next) => {
    try {
      const result = await deleteService(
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

export const servicesRouter = Router();
servicesRouter.use(requireAdmin);

servicesRouter.patch(
  "/:id",
  validateRequest({
    params: serviceIdParamsSchema,
    body: updateServiceBodySchema,
  }),
  async (req, res, next) => {
    try {
      const updated = await updateService(req.params.id, req.body, req);
      res.status(200).json({ data: updated });
    } catch (err) {
      next(err);
    }
  }
);

servicesRouter.delete(
  "/:id",
  validateRequest({ params: serviceIdParamsSchema }),
  async (req, res, next) => {
    try {
      const result = await deleteService(req.params.id, req);
      res.status(200).json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);
