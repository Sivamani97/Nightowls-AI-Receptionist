import express from "express";
import cors from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { env } from "./config/environment.js";
import { logger } from "./utils/logger.js";
import { generalLimiter } from "./middleware/rateLimiter.js";
import { errorHandler } from "./middleware/errorHandler.js";
import healthRoutes from "./modules/health/health.routes.js";
import authRoutes from "./modules/auth/auth.routes.js";
import overviewRoutes from "./modules/overview/overview.routes.js";
import businessRoutes from "./modules/businesses/business.routes.js";
import {
  agentsRouter,
  businessAgentsRouter,
} from "./modules/agents/agent.routes.js";
import configurationRoutes from "./modules/configurations/configuration.routes.js";
import {
  businessServicesRouter,
  servicesRouter,
} from "./modules/services/service.routes.js";
import {
  businessFaqsRouter,
  faqsRouter,
} from "./modules/faqs/faq.routes.js";
import {
  businessHoursRouter,
  holidaysRouter,
} from "./modules/businessHours/businessHours.routes.js";
import knowledgeImportRoutes from "./modules/knowledgeImport/knowledgeImport.routes.js";
import voiceDemoRoutes from "./modules/voiceDemo/voiceDemo.routes.js";

export function createApp() {
  const app = express();

  app.set("trust proxy", env.trustProxy);

  app.use(helmet());

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          return callback(null, true);
        }
        const normalized = origin.replace(/\/+$/, "");
        if (env.frontendOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
      allowedHeaders: ["Authorization", "Content-Type"],
    })
  );

  app.use(express.json({ limit: "1mb" }));

  app.use(
    pinoHttp({
      logger,
      customLogLevel(_req, res, err) {
        if (err || res.statusCode >= 500) return "error";
        if (res.statusCode >= 400) return "warn";
        return "info";
      },
    })
  );

  app.use(generalLimiter);

  app.use("/api/health", healthRoutes);
  app.use("/api/auth", authRoutes);
  app.use("/api/overview", overviewRoutes);

  app.use("/api/businesses", businessRoutes);
  app.use("/api/businesses/:businessId/agents", businessAgentsRouter);
  app.use("/api/businesses/:businessId/services", businessServicesRouter);
  app.use("/api/businesses/:businessId/faqs", businessFaqsRouter);
  app.use("/api/businesses/:businessId/import", knowledgeImportRoutes);
  app.use("/api/businesses/:businessId", businessHoursRouter);

  app.use("/api/agents", agentsRouter);
  app.use("/api/agents/:agentId/demo", voiceDemoRoutes);
  app.use("/api/agents/:agentId", configurationRoutes);
  app.use("/api/services", servicesRouter);
  app.use("/api/faqs", faqsRouter);
  app.use("/api/holidays", holidaysRouter);

  app.use((_req, res) => {
    res.status(404).json({
      error: {
        code: "NOT_FOUND",
        message: "Route not found.",
      },
    });
  });

  app.use(errorHandler);

  return app;
}
