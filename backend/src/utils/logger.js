import pino from "pino";
import { env } from "../config/environment.js";

const loggerOptions = {
  level: env.isTest ? "silent" : env.isDevelopment ? "debug" : "info",
  redact: {
    paths: ["req.headers.authorization", "req.headers.cookie"],
    censor: "[REDACTED]",
  },
};

if (env.isDevelopment) {
  loggerOptions.transport = {
    target: "pino-pretty",
    options: {
      colorize: true,
      translateTime: "SYS:standard",
      ignore: "pid,hostname",
    },
  };
}

export const logger = pino(loggerOptions);
