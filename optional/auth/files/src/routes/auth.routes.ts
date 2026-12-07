import { Router } from "express";
import { authEnv } from "../config/auth.js";
import { adminOnly, login, logout, me, register } from "../controllers/auth.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { authorize } from "../middleware/authorize.middleware.js";
import { loginAccountLimiter, loginLimiter, registrationLimiter } from "../middleware/auth-rate-limit.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import { loginSchema, registerSchema } from "../validators/auth.validator.js";

const router = Router();
router.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

router.post("/login", loginLimiter, validateBody(loginSchema), loginAccountLimiter, login);
router.post("/logout", logout);
router.get("/me", authenticate, me);
router.get("/admin", authenticate, authorize("admin"), adminOnly);

if (authEnv.REGISTRATION_ENABLED) {
  router.post("/register", registrationLimiter, validateBody(registerSchema), register);
}

export default router;
