import { Router } from "express";
import { createClient } from "@supabase/supabase-js";
import { requireAuth } from "../middleware/auth.js";
import { getAccess, receivedDebts } from "../lib/access.js";
import { notify, appUrlFrom } from "../lib/notify.js";

const router   = Router();
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const ALLOWED = [
  "creditor","cat","for_","monthly","ti","paid","rem","total",
  "due","status","priority","note",
];

const VALID_STATUS   = ["active","urgent","overdue","negotiating","paused","paid"];
const VALID_PRIORITY = ["Alta","Média","Baixa"];
const UUID_RE        = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const fmt = v => `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

function validateDebtFields(body) {
  const errors = [];

  if (body.creditor !== undefined) {
    if (typeof body.creditor !== "string" || !body.creditor.trim())
      errors.push("Nome do credor é obrigatório");
    else if (body.creditor.length > 100)
      errors.push("Nome do credor: máximo 100 caracteres");
  }
  if (body.cat !== undefined && (typeof body.cat !== "string" || body.cat.length > 100))
    errors.push("Categoria: máximo 100 caracteres");
  if (body.for_ !== undefined && (typeof body.for_ !== "string" || body.for_.length > 50))
    errors.push("Titular: máximo 50 caracteres");
  if (body.note !== undefined && (typeof body.note !== "string" || body.note.length > 500))
    errors.push("Observação: máximo 500 caracteres");

  for (const field of ["monthly","total"]) {
    if (body[field] !== undefined) {
      const n = Number(body[field]);
      if (isNaN(n) || n < 0 || n > 100_000_000)
        errors.push(`${field}: valor inválido`);
    }
  }
  for (const field of ["ti","paid","rem"]) {
    if (body[field] !== undefined) {
      const n = Number(body[field]);
      if (!Number.isInteger(n) || n < 0 || n > 10_000)
        errors.push(`${field}: deve ser um inteiro não-negativo`);
    }
  }
  if (body.due !== undefined && body.due !== null) {
    const n = Number(body.due);
    if (!Number.isInteger(n) || n < 1 || n > 31)
      errors.push("Dia de vencimento: deve ser entre 1 e 31");
  }
  if (body.status !== undefined && !VALID_STATUS.includes(body.status))
    errors.push(`Status inválido. Valores aceitos: ${VALID_STATUS.join(", ")}`);
  if (body.priority !== undefined && !VALID_PRIORITY.includes(body.priority))
    errors.push(`Prioridade inválida. Valores aceitos: ${VALID_PRIORITY.join(", ")}`);

  return errors;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function log(user, action, entity, entity_id, description, old_value, new_value) {
  await supabase.from("audit_log").insert([{
    user_id: user.id, actor_email: user.email ?? null,
    action, entity, entity_id, description,
    old_value: old_value ?? null, new_value: new_value ?? null,
  }]);
}

router.use(requireAuth);

// E-mails com quem uma dívida do dono está compartilhada (direto ou pela pessoa "Para quem")
async function sharedWithOf(debt) {
  const [{ data: direct }, { data: people }] = await Promise.all([
    supabase.from("debt_shares").select("shared_with_email").eq("debt_id", debt.id),
    debt.for_
      ? supabase.from("person_shares").select("shared_with_email").eq("owner_id", debt.user_id).eq("person_name", debt.for_)
      : Promise.resolve({ data: [] }),
  ]);
  return [...new Set([...(direct ?? []), ...(people ?? [])].map(s => s.shared_with_email))];
}

router.get("/", async (req, res) => {
  const me = req.user.id;

  const { data: own, error } = await supabase
    .from("debts").select("*").eq("user_id", me);
  if (error) return res.status(500).json({ error: "Erro ao buscar dívidas" });

  let shared;
  try {
    shared = await receivedDebts(me);
  } catch (e) {
    console.error("Erro ao buscar dívidas compartilhadas:", e.message);
    return res.status(500).json({ error: "Erro ao buscar dívidas compartilhadas" });
  }

  // Para as dívidas próprias: com quem cada uma está compartilhada (direto ou pela pessoa)
  const sharedWith = {};
  const add = (id, email) => {
    const list = (sharedWith[id] ??= []);
    if (!list.includes(email)) list.push(email);
  };
  if (own.length) {
    const [{ data: given }, { data: people }] = await Promise.all([
      supabase.from("debt_shares").select("debt_id, shared_with_email").in("debt_id", own.map(d => d.id)),
      supabase.from("person_shares").select("person_name, shared_with_email").eq("owner_id", me),
    ]);
    for (const g of given ?? []) add(g.debt_id, g.shared_with_email);
    for (const p of people ?? [])
      for (const d of own) if (d.for_ === p.person_name) add(d.id, p.shared_with_email);
  }

  const all = [
    ...own.map(d => ({ ...d, is_owner: true, owner_email: req.user.email, shared_with: sharedWith[d.id] ?? [] })),
    ...shared.map(d => ({ ...d, is_owner: false, shared_with: [] })),
  ].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

  res.json(all);
});

router.post("/", async (req, res) => {
  const errors = validateDebtFields(req.body ?? {});
  if (errors.length) return res.status(400).json({ error: errors[0] });

  if (!req.body?.creditor?.trim())
    return res.status(400).json({ error: "Nome do credor é obrigatório" });

  const payload = { user_id: req.user.id, updated_by_email: req.user.email, updated_at: new Date().toISOString() };
  for (const key of ALLOWED) {
    if (req.body[key] !== undefined) payload[key] = req.body[key];
  }

  const { data, error } = await supabase
    .from("debts")
    .insert([payload])
    .select()
    .single();
  if (error) return res.status(500).json({ error: "Erro ao criar dívida" });

  await log(
    req.user, "CRIAR", "divida", data.id,
    `Dívida criada: ${data.creditor} — ${fmt(data.monthly)}/mês · ${data.ti} parcelas`,
    null, data
  );

  // Se a pessoa ("Para quem") já está compartilhada, a dívida nova já nasce compartilhada
  res.status(201).json({ ...data, is_owner: true, owner_email: req.user.email, shared_with: await sharedWithOf(data) });
});

router.put("/:id", async (req, res) => {
  if (!UUID_RE.test(req.params.id))
    return res.status(400).json({ error: "ID inválido" });

  const errors = validateDebtFields(req.body ?? {});
  if (errors.length) return res.status(400).json({ error: errors[0] });

  const access = await getAccess(req.params.id, req.user.id);
  if (!access) return res.status(404).json({ error: "Dívida não encontrada" });
  const old = access.debt;

  const updates = { updated_by_email: req.user.email, updated_at: new Date().toISOString() };
  for (const key of ALLOWED) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }

  const { data, error } = await supabase
    .from("debts")
    .update(updates)
    .eq("id", req.params.id)
    .select()
    .single();
  if (error) return res.status(500).json({ error: "Erro ao atualizar dívida" });
  if (!data)  return res.status(404).json({ error: "Dívida não encontrada" });

  const changes = ALLOWED
    .filter(k => updates[k] !== undefined && String(old[k]) !== String(updates[k]))
    .join(", ");

  await log(
    req.user, "EDITAR", "divida", data.id,
    `Dívida editada: ${data.creditor} — ${fmt(data.monthly)}/mês${changes ? ` (${changes})` : ""}`,
    old, data
  );

  // Só o dono vê com quem compartilhou; muda se o "Para quem" mudou
  res.json(access.isOwner ? { ...data, shared_with: await sharedWithOf(data) } : data);
});

router.get("/:id/payments", async (req, res) => {
  if (!UUID_RE.test(req.params.id))
    return res.status(400).json({ error: "ID inválido" });

  const access = await getAccess(req.params.id, req.user.id);
  if (!access) return res.status(404).json({ error: "Dívida não encontrada" });

  const { data, error } = await supabase
    .from("debt_payments")
    .select("*")
    .eq("debt_id", req.params.id)
    .order("paid_at", { ascending: true });
  if (error) return res.status(500).json({ error: "Erro ao buscar histórico de pagamentos" });

  res.json(data);
});

router.post("/:id/pay", async (req, res) => {
  if (!UUID_RE.test(req.params.id))
    return res.status(400).json({ error: "ID inválido" });

  const access = await getAccess(req.params.id, req.user.id);
  if (!access) return res.status(404).json({ error: "Dívida não encontrada" });
  const debt = access.debt;
  if (debt.rem <= 0) return res.status(400).json({ error: "Não há parcelas restantes para pagar" });

  const nRem    = debt.rem - 1;
  const nTotal  = Math.max(0, debt.total - debt.monthly);
  const nPaid   = debt.paid + 1;
  const nStatus = nRem === 0 ? "paid" : debt.status;
  const paidAt  = new Date().toISOString();

  // Condição em "paid" evita registrar duas vezes a mesma parcela em pagamentos simultâneos
  const { data: updated, error } = await supabase
    .from("debts")
    .update({ rem:nRem, total:nTotal, paid:nPaid, status:nStatus, updated_by_email:req.user.email, updated_at:paidAt })
    .eq("id", req.params.id)
    .eq("paid", debt.paid)
    .select()
    .maybeSingle();
  if (error)    return res.status(500).json({ error: "Erro ao registrar pagamento" });
  if (!updated) return res.status(409).json({ error: "A dívida foi alterada por outra pessoa. Atualize a página e tente de novo." });

  const { data: payment, error: payError } = await supabase
    .from("debt_payments")
    .insert([{
      user_id: req.user.id, paid_by_email: req.user.email, debt_id: req.params.id,
      installment_number: nPaid, amount: debt.monthly, paid_at: paidAt,
    }])
    .select()
    .single();
  if (payError) return res.status(500).json({ error: "Erro ao registrar histórico de pagamento" });

  await log(
    req.user, "PAGAR", "divida", updated.id,
    `Parcela ${nPaid}/${debt.ti || (debt.rem + debt.paid)} paga: ${debt.creditor} — ${fmt(debt.monthly)}${nRem === 0 ? " (QUITADA)" : ""}`,
    { paid: debt.paid, rem: debt.rem, total: debt.total, status: debt.status },
    { paid: updated.paid, rem: updated.rem, total: updated.total, status: updated.status }
  );

  res.json({ debt: updated, payment });
});

router.delete("/:id", async (req, res) => {
  if (!UUID_RE.test(req.params.id))
    return res.status(400).json({ error: "ID inválido" });

  const access = await getAccess(req.params.id, req.user.id);
  if (!access) return res.status(404).json({ error: "Dívida não encontrada" });
  if (!access.isOwner)
    return res.status(403).json({ error: "Somente quem criou a dívida pode excluí-la" });
  const old = access.debt;

  const { error } = await supabase
    .from("debts")
    .delete()
    .eq("id", req.params.id)
    .eq("user_id", req.user.id);
  if (error) return res.status(500).json({ error: "Erro ao excluir dívida" });

  await log(
    req.user, "EXCLUIR", "divida", req.params.id,
    `Dívida excluída: ${old.creditor} — ${fmt(old.monthly)}/mês · ${old.rem} parcelas restantes`,
    old, null
  );

  res.json({ ok: true });
});

// ─── Compartilhamento ─────────────────────────────────────────────

router.get("/:id/shares", async (req, res) => {
  if (!UUID_RE.test(req.params.id))
    return res.status(400).json({ error: "ID inválido" });

  const access = await getAccess(req.params.id, req.user.id);
  if (!access) return res.status(404).json({ error: "Dívida não encontrada" });

  const { data, error } = await supabase
    .from("debt_shares")
    .select("shared_with_id, shared_with_email, owner_email, created_at")
    .eq("debt_id", req.params.id)
    .order("created_at", { ascending: true });
  if (error) return res.status(500).json({ error: "Erro ao buscar compartilhamentos" });

  const { data: people } = await supabase
    .from("person_shares")
    .select("shared_with_id, shared_with_email, owner_email, person_name")
    .eq("owner_id", access.debt.user_id)
    .eq("person_name", access.debt.for_);

  res.json({ is_owner: access.isOwner, me: req.user.id, shares: data, person_shares: people ?? [] });
});

router.post("/:id/share", async (req, res) => {
  if (!UUID_RE.test(req.params.id))
    return res.status(400).json({ error: "ID inválido" });

  const email = req.body?.email;
  if (typeof email !== "string" || !EMAIL_RE.test(email.trim()) || email.length > 254)
    return res.status(400).json({ error: "Informe um e-mail válido" });

  const access = await getAccess(req.params.id, req.user.id);
  if (!access) return res.status(404).json({ error: "Dívida não encontrada" });
  if (!access.isOwner)
    return res.status(403).json({ error: "Somente quem criou a dívida pode compartilhá-la" });

  const { data: found, error: findErr } = await supabase.rpc("find_user_by_email", { p_email: email.trim() });
  if (findErr) return res.status(500).json({ error: "Erro ao buscar usuário" });
  const target = found?.[0];
  if (!target)
    return res.status(404).json({ error: "Nenhum usuário cadastrado com este e-mail" });
  if (target.id === req.user.id)
    return res.status(400).json({ error: "Você não pode compartilhar com você mesmo" });

  const { error } = await supabase.from("debt_shares").insert([{
    debt_id: req.params.id,
    owner_id: req.user.id, owner_email: req.user.email,
    shared_with_id: target.id, shared_with_email: target.email,
  }]);
  if (error?.code === "23505")
    return res.status(409).json({ error: "Esta dívida já está compartilhada com esse usuário" });
  if (error) return res.status(500).json({ error: "Erro ao compartilhar dívida" });

  await log(
    req.user, "COMPARTILHAR", "divida", req.params.id,
    `Dívida compartilhada: ${access.debt.creditor} — com ${target.email}`,
    null, { shared_with_email: target.email }
  );

  await notify({
    userId: target.id, email: target.email, type: "debt_shared",
    title: `${req.user.email} compartilhou uma dívida com você`,
    body: `A dívida "${access.debt.creditor}"${access.debt.for_ ? ` (de ${access.debt.for_})` : ""} agora aparece na sua lista de dívidas. Você pode ver, editar e pagar parcelas.`,
    data: { debt_id: access.debt.id, owner_email: req.user.email },
    appUrl: appUrlFrom(req),
  });

  res.status(201).json({ shared_with_id: target.id, shared_with_email: target.email });
});

// Dono remove qualquer pessoa; convidado pode remover a si mesmo
router.delete("/:id/share/:userId", async (req, res) => {
  if (!UUID_RE.test(req.params.id) || !UUID_RE.test(req.params.userId))
    return res.status(400).json({ error: "ID inválido" });

  const access = await getAccess(req.params.id, req.user.id);
  if (!access) return res.status(404).json({ error: "Dívida não encontrada" });
  if (!access.isOwner && req.params.userId !== req.user.id)
    return res.status(403).json({ error: "Sem permissão para remover este compartilhamento" });

  const { data: removed, error } = await supabase
    .from("debt_shares")
    .delete()
    .eq("debt_id", req.params.id)
    .eq("shared_with_id", req.params.userId)
    .select("shared_with_email")
    .maybeSingle();
  if (error)    return res.status(500).json({ error: "Erro ao remover compartilhamento" });
  if (!removed) return res.status(404).json({ error: "Compartilhamento não encontrado" });

  await log(
    req.user, "COMPARTILHAR", "divida", req.params.id,
    `Compartilhamento removido: ${access.debt.creditor} — ${removed.shared_with_email}`,
    { shared_with_email: removed.shared_with_email }, null
  );

  res.json({ ok: true });
});

export default router;
