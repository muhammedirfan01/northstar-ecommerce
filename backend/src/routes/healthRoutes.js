import { Router } from "express";
import { checkHealth } from "../controllers/authController.js";
const router = Router();
router.get("/", checkHealth);
export default router;
