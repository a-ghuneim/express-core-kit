import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { AppError } from "./errors/AppError.js";
import { errorHandler } from "./middleware/error.middleware.js";
import { apiLimiter } from "./middleware/rate-limit.middleware.js";
import { logRequest } from "./middleware/request-log.middleware.js";
import healthRoutes from "./routes/health.routes.js";
import apiExtension from "./routes/api-extension.js";

const app = express();

app.disable("x-powered-by");
if (env.TRUSTED_PROXY_IPS.length > 0) {
  app.set("trust proxy", env.TRUSTED_PROXY_IPS);
}

app.use(helmet());
app.use(logRequest);
app.use(cors({
  origin: env.CORS_ALLOWED_ORIGINS,
  credentials: false,
}));
app.use("/api/health", healthRoutes);
app.use("/api", apiLimiter, express.json({ limit: "16kb" }), apiExtension);

app.use((_req, _res, next) => {
  next(new AppError(404, "Route not found"));
});
app.use(errorHandler);

export default app;
