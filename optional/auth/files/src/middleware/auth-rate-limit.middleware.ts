import { createHmac } from "node:crypto";
import { ipKeyGenerator } from "express-rate-limit";
import { authEnv } from "../config/auth.js";
import { createLimiter } from "./rate-limit.middleware.js";
import type { Credentials } from "../validators/auth.validator.js";

export const loginLimiter = createLimiter("login", authEnv.LOGIN_RATE_LIMIT, authEnv.LOGIN_RATE_WINDOW_SECONDS);
export const loginAccountLimiter = createLimiter(
  "login-account",
  authEnv.LOGIN_ACCOUNT_RATE_LIMIT,
  authEnv.LOGIN_ACCOUNT_RATE_WINDOW_SECONDS,
  {
    skipSuccessfulRequests: true,
    keyGenerator: (req, res) => {
      const { email } = res.locals.body as Credentials;
      const network = ipKeyGenerator(req.ip ?? req.socket.remoteAddress ?? "");

      return createHmac("sha256", authEnv.JWT_SECRET)
        .update(JSON.stringify(["login-account", network, email]))
        .digest("hex");
    },
  },
);
export const registrationLimiter = createLimiter(
  "registration", authEnv.REGISTER_RATE_LIMIT, authEnv.REGISTER_RATE_WINDOW_SECONDS,
);
