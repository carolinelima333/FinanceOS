import { Router } from "express";
import { createClient } from "@supabase/supabase-js";
import { requireAuth } from "../middleware/auth.js";

const router   = Router();
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

router.use(requireAuth);

router.get("/", async (req, res) => {
  const me    = req.user.id;
  const limit = Math.min(Number(req.query.limit) || 100, 500);
  const COLS  = "id, user_id, actor_email, action, entity, entity_id, description, old_value, new_value, created_at";

  const { data: own, error } = await supabase
    .from("audit_log")
    .select(COLS)
    .eq("user_id", me)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) return res.status(500).json({ error: "Erro ao buscar auditoria" });

  // Ações de outras pessoas nas dívidas que eu criei ou que foram compartilhadas comigo
  const [{ data: mine }, { data: received }] = await Promise.all([
    supabase.from("debts").select("id").eq("user_id", me),
    supabase.from("debt_shares").select("debt_id").eq("shared_with_id", me),
  ]);
  const debtIds = [...(mine ?? []).map(d => d.id), ...(received ?? []).map(r => r.debt_id)];

  let others = [];
  if (debtIds.length) {
    const { data } = await supabase
      .from("audit_log")
      .select(COLS)
      .eq("entity", "divida")
      .in("entity_id", debtIds)
      .neq("user_id", me)
      .order("created_at", { ascending: false })
      .limit(limit);
    others = data ?? [];
  }

  const merged = [...own, ...others]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, limit)
    .map(({ user_id, ...l }) => ({ ...l, by_me: user_id === me }));

  res.json(merged);
});

export default router;
