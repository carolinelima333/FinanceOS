import { Router } from "express";
import { createClient } from "@supabase/supabase-js";
import { requireAuth } from "../middleware/auth.js";

const router   = Router();
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

router.use(requireAuth);

// Chave pública VAPID: o navegador precisa dela para se inscrever no push
router.get("/key", (req, res) => {
  const key = process.env.VAPID_PUBLIC_KEY;
  if (!key) return res.status(503).json({ error: "Notificações push não configuradas no servidor" });
  res.json({ key });
});

const validSub = (s) =>
  s && typeof s.endpoint === "string" && /^https:\/\//.test(s.endpoint) && s.endpoint.length < 1000 &&
  typeof s.keys?.p256dh === "string" && s.keys.p256dh.length < 200 &&
  typeof s.keys?.auth === "string" && s.keys.auth.length < 100;

// Este aparelho passa a receber push deste usuário (upsert pelo endpoint:
// se outro usuário usava o mesmo aparelho, a inscrição passa para quem está logado agora)
router.post("/subscribe", async (req, res) => {
  const sub = req.body?.subscription;
  if (!validSub(sub)) return res.status(400).json({ error: "Inscrição inválida" });

  const { error } = await supabase.from("push_subscriptions").upsert({
    user_id: req.user.id, endpoint: sub.endpoint,
    p256dh: sub.keys.p256dh, auth: sub.keys.auth,
    user_agent: String(req.get("user-agent") || "").slice(0, 300),
  }, { onConflict: "endpoint" });
  if (error) return res.status(500).json({ error: "Erro ao ativar notificações" });
  res.status(201).json({ ok: true });
});

// Desativa o push deste aparelho
router.post("/unsubscribe", async (req, res) => {
  const endpoint = req.body?.endpoint;
  if (typeof endpoint !== "string" || endpoint.length > 1000) return res.status(400).json({ error: "Endpoint inválido" });
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint).eq("user_id", req.user.id);
  res.json({ ok: true });
});

export default router;
