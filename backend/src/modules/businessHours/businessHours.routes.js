import { Router } from "express";
import { requireAdmin } from "../../middleware/requireAdmin.js";
import { validateRequest } from "../../middleware/validateRequest.js";
import {
  businessHoursParamsSchema,
  createHolidayBodySchema,
  holidayIdParamsSchema,
  replaceBusinessHoursBodySchema,
  scopedHolidayParamsSchema,
} from "./businessHours.schemas.js";
import {
  createBusinessHoliday,
  deleteBusinessHoliday,
  getBusinessHours,
  listBusinessHolidays,
  replaceBusinessHours,
} from "./businessHours.service.js";

export const businessHoursRouter = Router({ mergeParams: true });
businessHoursRouter.use(requireAdmin);

businessHoursRouter.get(
  "/hours",
  validateRequest({ params: businessHoursParamsSchema }),
  async (req, res, next) => {
    try {
      const hours = await getBusinessHours(req.params.businessId);
      res.status(200).json({ data: hours });
    } catch (err) {
      next(err);
    }
  }
);

businessHoursRouter.put(
  "/hours",
  validateRequest({
    params: businessHoursParamsSchema,
    body: replaceBusinessHoursBodySchema,
  }),
  async (req, res, next) => {
    try {
      const hours = await replaceBusinessHours(
        req.params.businessId,
        req.body.hours,
        req
      );
      res.status(200).json({ data: hours });
    } catch (err) {
      next(err);
    }
  }
);

businessHoursRouter.get(
  "/holidays",
  validateRequest({ params: businessHoursParamsSchema }),
  async (req, res, next) => {
    try {
      const holidays = await listBusinessHolidays(req.params.businessId);
      res.status(200).json({ data: holidays });
    } catch (err) {
      next(err);
    }
  }
);

businessHoursRouter.post(
  "/holidays",
  validateRequest({
    params: businessHoursParamsSchema,
    body: createHolidayBodySchema,
  }),
  async (req, res, next) => {
    try {
      const created = await createBusinessHoliday(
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

businessHoursRouter.delete(
  "/holidays/:id",
  validateRequest({ params: scopedHolidayParamsSchema }),
  async (req, res, next) => {
    try {
      const result = await deleteBusinessHoliday(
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

export const holidaysRouter = Router();
holidaysRouter.use(requireAdmin);

holidaysRouter.delete(
  "/:id",
  validateRequest({ params: holidayIdParamsSchema }),
  async (req, res, next) => {
    try {
      const result = await deleteBusinessHoliday(req.params.id, req);
      res.status(200).json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);
