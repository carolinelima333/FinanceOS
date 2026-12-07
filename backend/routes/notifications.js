import { Router } from "express";
import { createClient } from "@supabase/supabase-js";
import { requireAuth } from "../middleware/auth.js";

const router   = Router();
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

router.use(requireAuth);

// Últimas 30 notificações do usuário + quantas não foram lidas
router.get("/", async (req, res) => {
  const [{ data, error }, { count }] = await Promise.all([
    supabase.from("notifications")
      .select("id, type, title, body, data, read_at, created_at")
      .eq("user_id", req.user.id)
      .order("created_at", { ascending: false })
      .limit(30),
    supabase.from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", req.user.id).is("read_at", null),
  ]);
  if (error) return res.status(500).json({ error: "Erro ao buscar notificações" });
  res.json({ items: data, unread: count ?? 0 });
});

// Marca como lidas: { ids: [...] } ou todas, se não vier ids
router.post("/read", async (req, res) => {
  const ids = req.body?.ids;
  if (ids !== undefined && (!Array.isArray(ids) || ids.length > 100 || !ids.every(id => UUID_RE.test(id))))
    return res.status(400).json({ error: "IDs inválidos" });

  let q = supabase.from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", req.user.id).is("read_at", null);
  if (ids) q = q.in("id", ids);
  const { error } = await q;
  if (error) return res.status(500).json({ error: "Erro ao marcar notificações" });
  res.json({ ok: true });
});

// Limpar notificações: apaga todas do usuário
router.delete("/", async (req, res) => {
  const { error } = await supabase.from("notifications").delete().eq("user_id", req.user.id);
  if (error) return res.status(500).json({ error: "Erro ao limpar notificações" });
  res.json({ ok: true });
});

export default router;
