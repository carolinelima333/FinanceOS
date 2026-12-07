import { Router } from "express";
import { createClient } from "@supabase/supabase-js";
import { requireAuth } from "../middleware/auth.js";
import { notify, appUrlFrom } from "../lib/notify.js";

const router   = Router();
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_RE  = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validPerson(p) {
  return typeof p === "string" && p.trim().length > 0 && p.length <= 50;
}

async function log(user, description, old_value, new_value) {
  await supabase.from("audit_log").insert([{
    user_id: user.id, actor_email: user.email ?? null,
    action: "COMPARTILHAR", entity: "pessoa", entity_id: null,
    description, old_value: old_value ?? null, new_value: new_value ?? null,
  }]);
}

router.use(requireAuth);

// ─── Sugestão de e-mails cadastrados (autocomplete) ──────────────
router.get("/users", async (req, res) => {
  const q = String(req.query.q ?? "").trim();
  if (q.length < 3 || q.length > 254) return res.json([]);

  const { data, error } = await supabase.rpc("search_users_by_email", { p_query: q, p_exclude: req.user.id });
  if (error) return res.status(500).json({ error: "Erro ao buscar usuários" });
  res.json(data.map(u => u.email));
});

// ─── Compartilhamento por pessoa ("Para quem") ───────────────────

// Lista com quem a pessoa está compartilhada (somente o dono)
router.get("/people", async (req, res) => {
  const person = req.query.person;
  if (!validPerson(person)) return res.status(400).json({ error: "Pessoa inválida" });

  const { data, error } = await supabase
    .from("person_shares")
    .select("shared_with_id, shared_with_email, created_at")
    .eq("owner_id", req.user.id)
    .eq("person_name", person)
    .order("created_at", { ascending: true });
  if (error) return res.status(500).json({ error: "Erro ao buscar compartilhamentos" });

  res.json({ me: req.user.id, shares: data });
});

router.post("/people", async (req, res) => {
  const { person, email } = req.body ?? {};
  if (!validPerson(person)) return res.status(400).json({ error: "Pessoa inválida" });
  if (typeof email !== "string" || !EMAIL_RE.test(email.trim()) || email.length > 254)
    return res.status(400).json({ error: "Informe um e-mail válido" });

  const { count } = await supabase
    .from("debts").select("id", { count: "exact", head: true })
    .eq("user_id", req.user.id).eq("for_", person);
  if (!count) return res.status(404).json({ error: "Você não tem dívidas para essa pessoa" });

  const { data: found, error: findErr } = await supabase.rpc("find_user_by_email", { p_email: email.trim() });
  if (findErr) return res.status(500).json({ error: "Erro ao buscar usuário" });
  const target = found?.[0];
  if (!target)                  return res.status(404).json({ error: "Nenhum usuário cadastrado com este e-mail" });
  if (target.id === req.user.id) return res.status(400).json({ error: "Você não pode compartilhar com você mesmo" });

  const { error } = await supabase.from("person_shares").insert([{
    owner_id: req.user.id, owner_email: req.user.email, person_name: person,
    shared_with_id: target.id, shared_with_email: target.email,
  }]);
  if (error?.code === "23505")
    return res.status(409).json({ error: `As dívidas de ${person} já estão compartilhadas com esse usuário` });
  if (error) return res.status(500).json({ error: "Erro ao compartilhar" });

  await log(req.user, `Dívidas de ${person} compartilhadas com ${target.email} (${count} atuais e as futuras)`,
    null, { person_name: person, shared_with_email: target.email });

  await notify({
    userId: target.id, email: target.email, type: "person_shared",
    title: `${req.user.email} compartilhou as dívidas de ${person} com você`,
    body: `${count} ${count === 1 ? "dívida já aparece" : "dívidas já aparecem"} na sua lista, e as próximas dívidas de ${person} também vão aparecer automaticamente. Você pode ver, editar e pagar parcelas.`,
    data: { person_name: person, owner_email: req.user.email },
    appUrl: appUrlFrom(req),
  });

  res.status(201).json({ shared_with_id: target.id, shared_with_email: target.email, debts: count });
});

// Dono remove qualquer pessoa; convidado pode remover a si mesmo (sair).
// Query: ?person=Bia&userId=<uuid>[&owner=<uuid> quando é o convidado saindo]
router.delete("/people", async (req, res) => {
  const { person, userId } = req.query;
  const ownerId = req.query.owner ?? req.user.id;
  if (!validPerson(person) || !UUID_RE.test(userId) || !UUID_RE.test(ownerId))
    return res.status(400).json({ error: "Parâmetros inválidos" });
  if (ownerId !== req.user.id && userId !== req.user.id)
    return res.status(403).json({ error: "Sem permissão para remover este compartilhamento" });

  const { data: removed, error } = await supabase
    .from("person_shares")
    .delete()
    .eq("owner_id", ownerId).eq("person_name", person).eq("shared_with_id", userId)
    .select("shared_with_email")
    .maybeSingle();
  if (error)    return res.status(500).json({ error: "Erro ao remover compartilhamento" });
  if (!removed) return res.status(404).json({ error: "Compartilhamento não encontrado" });

  await log(req.user, `Compartilhamento das dívidas de ${person} removido — ${removed.shared_with_email}`,
    { person_name: person, shared_with_email: removed.shared_with_email }, null);

  res.json({ ok: true });
});

export default router;
