import { ZodError } from "zod";
import { HttpError } from "../utils/httpError.js";
import { logger } from "../utils/logger.js";

export function errorHandler(err, req, res, _next) {
  const log = req.log || logger;

  if (err instanceof HttpError) {
    if (err.status >= 500) {
      log.error({ err }, err.message);
    } else {
      log.warn({ code: err.code, status: err.status }, err.message);
    }

    const payload = {
      error: {
        code: err.code,
        message: err.message,
      },
    };
    if (err.details !== undefined) {
      payload.error.details = err.details;
    }
    return res.status(err.status).json(payload);
  }

  if (err instanceof ZodError || err?.name === "ZodError") {
    const details = (err.issues || []).map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));

    log.warn({ details }, "Request validation failed");

    return res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Request validation failed.",
        details,
      },
    });
  }

  if (err?.name === "MulterError") {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Uploaded file exceeds the maximum allowed size."
        : err.message || "File upload failed.";
    log.warn({ code: err.code }, message);
    return res.status(400).json({
      error: {
        code: "UPLOAD_ERROR",
        message,
      },
    });
  }

  if (err?.type === "entity.parse.failed" || (err instanceof SyntaxError && err.status === 400)) {
    log.warn("Malformed JSON request body");
    return res.status(400).json({
      error: {
        code: "INVALID_JSON",
        message: "Malformed JSON request body.",
      },
    });
  }

  log.error({ err }, "Unhandled server error");

  return res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred.",
    },
  });
}
