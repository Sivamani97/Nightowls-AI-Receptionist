import { Router } from "express";
import { supabase } from "../../config/supabase.js";
import { requireAdmin } from "../../middleware/requireAdmin.js";

const router = Router();

router.use(requireAdmin);

async function countRows(table, filterFn) {
  let query = supabase.from(table).select("id", { count: "exact", head: true });
  if (filterFn) {
    query = filterFn(query);
  }
  const { count, error } = await query;
  if (error) throw error;
  return count || 0;
}

router.get("/summary", async (_req, res, next) => {
  try {
    const [
      totalBusinesses,
      activeBusinesses,
      suspendedBusinesses,
      archivedBusinesses,
      totalAgents,
      activeAgents,
      phoneNumbers,
      totalCalls,
      totalLeads,
      whatsappMessages,
    ] = await Promise.all([
      countRows("businesses"),
      countRows("businesses", (q) => q.eq("status", "active")),
      countRows("businesses", (q) => q.eq("status", "suspended")),
      countRows("businesses", (q) => q.eq("status", "archived")),
      countRows("ai_agents"),
      countRows("ai_agents", (q) => q.eq("status", "active")),
      countRows("phone_numbers"),
      countRows("calls"),
      countRows("leads"),
      countRows("whatsapp_messages"),
    ]);

    res.status(200).json({
      data: {
        totalBusinesses,
        activeBusinesses,
        suspendedBusinesses,
        archivedBusinesses,
        totalAgents,
        activeAgents,
        phoneNumbers,
        totalCalls,
        totalLeads,
        whatsappMessages,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
