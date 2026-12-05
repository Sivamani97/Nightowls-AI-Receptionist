import { Router } from "express";
import { requireAdmin } from "../../middleware/requireAdmin.js";
import { authLimiter } from "../../middleware/rateLimiter.js";

const router = Router();

router.use(authLimiter);

router.get("/me", requireAdmin, (req, res) => {
  res.status(200).json({
    user: {
      id: req.user.id,
      email: req.user.email,
    },
    role: "admin",
  });
});

export default router;
