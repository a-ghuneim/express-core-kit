import cookieParser from "cookie-parser";
import { Router } from "express";
import { protectCsrf } from "../middleware/csrf.middleware.js";
import authRoutes from "./auth.routes.js";

const router = Router();

router.use(protectCsrf, cookieParser());
router.use("/auth", authRoutes);

export default router;
