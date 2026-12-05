import { Router } from "express";
import { requireAdmin } from "../../middleware/requireAdmin.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import {
  activityQuerySchema,
  businessIdParamsSchema,
  createBusinessBodySchema,
  listBusinessesQuerySchema,
  updateBusinessBodySchema,
} from "./business.schemas.js";
import {
  createBusiness,
  getBusiness,
  listBusinessActivity,
  listBusinesses,
  transitionBusinessStatus,
  updateBusiness,
} from "./business.service.js";

const router = Router();

router.use(requireAdmin);

router.get(
  "/",
  validateRequest({ query: listBusinessesQuerySchema }),
  async (req, res, next) => {
    try {
      const result = await listBusinesses(req.query);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  "/",
  validateRequest({ body: createBusinessBodySchema }),
  async (req, res, next) => {
    try {
      const created = await createBusiness(req.body, req);
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  "/:businessId",
  validateRequest({ params: businessIdParamsSchema }),
  async (req, res, next) => {
    try {
      const business = await getBusiness(req.params.businessId);
      res.status(200).json({ data: business });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  "/:businessId",
  validateRequest({
    params: businessIdParamsSchema,
    body: updateBusinessBodySchema,
  }),
  async (req, res, next) => {
    try {
      const updated = await updateBusiness(
        req.params.businessId,
        req.body,
        req
      );
      res.status(200).json({ data: updated });
    } catch (err) {
      next(err);
    }
  }
);

for (const action of ["activate", "suspend", "archive", "restore"]) {
  router.post(
    `/:businessId/${action}`,
    validateRequest({ params: businessIdParamsSchema }),
    async (req, res, next) => {
      try {
        const updated = await transitionBusinessStatus(
          req.params.businessId,
          action,
          req
        );
        res.status(200).json({ data: updated });
      } catch (err) {
        next(err);
      }
    }
  );
}

router.delete(
  "/:businessId",
  validateRequest({ params: businessIdParamsSchema }),
  async (req, res, next) => {
    try {
      const archived = await transitionBusinessStatus(
        req.params.businessId,
        "archive",
        req
      );
      res.status(200).json({ data: archived });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  "/:businessId/activity",
  validateRequest({
    params: businessIdParamsSchema,
    query: activityQuerySchema,
  }),
  async (req, res, next) => {
    try {
      const activity = await listBusinessActivity(
        req.params.businessId,
        req.query
      );
      res.status(200).json(activity);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
