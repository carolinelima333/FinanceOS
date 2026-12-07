import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Compartilhamentos por pessoa ("Para quem") recebidos pelo usuário
export async function receivedPersonShares(userId) {
  const { data, error } = await supabase
    .from("person_shares")
    .select("owner_id, owner_email, person_name")
    .eq("shared_with_id", userId);
  if (error) throw error;
  return data;
}

// Retorna { debt, isOwner } se o usuário é dono, recebeu a dívida
// ou recebeu a pessoa ("for_") dela; senão null
export async function getAccess(debtId, userId) {
  const { data: debt } = await supabase
    .from("debts").select("*").eq("id", debtId).maybeSingle();
  if (!debt) return null;
  if (debt.user_id === userId) return { debt, isOwner: true };

  const { data: share } = await supabase
    .from("debt_shares").select("id")
    .eq("debt_id", debtId).eq("shared_with_id", userId).maybeSingle();
  if (share) return { debt, isOwner: false };

  const { data: person } = await supabase
    .from("person_shares").select("id")
    .eq("owner_id", debt.user_id).eq("person_name", debt.for_)
    .eq("shared_with_id", userId).maybeSingle();
  return person ? { debt, isOwner: false } : null;
}

// Dívidas que outros usuários compartilharam comigo (individualmente ou por pessoa),
// já anotadas com owner_email e a origem do compartilhamento
export async function receivedDebts(userId) {
  const { data: single, error } = await supabase
    .from("debt_shares").select("debt_id, owner_email").eq("shared_with_id", userId);
  if (error) throw error;

  const byId = new Map();

  if (single.length) {
    const { data, error: e } = await supabase
      .from("debts").select("*").in("id", single.map(s => s.debt_id));
    if (e) throw e;
    const ownerOf = Object.fromEntries(single.map(s => [s.debt_id, s.owner_email]));
    for (const d of data) byId.set(d.id, { ...d, owner_email: ownerOf[d.id], shared_person: null });
  }

  for (const p of await receivedPersonShares(userId)) {
    const { data, error: e } = await supabase
      .from("debts").select("*").eq("user_id", p.owner_id).eq("for_", p.person_name);
    if (e) throw e;
    for (const d of data) byId.set(d.id, { ...d, owner_email: p.owner_email, shared_person: p.person_name });
  }

  return [...byId.values()];
}
