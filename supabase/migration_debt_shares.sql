-- ─── Compartilhamento de dívidas entre usuários ──────────────────
CREATE TABLE IF NOT EXISTS debt_shares (
  id                uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
  debt_id           uuid        NOT NULL REFERENCES debts(id) ON DELETE CASCADE,
  owner_id          uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  owner_email       text        NOT NULL,
  shared_with_id    uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  shared_with_email text        NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (debt_id, shared_with_id),
  CHECK (owner_id <> shared_with_id)
);

ALTER TABLE debt_shares ENABLE ROW LEVEL SECURITY;

CREATE POLICY "debt_shares_participants" ON debt_shares
  FOR SELECT
  USING (auth.uid() = owner_id OR auth.uid() = shared_with_id);

CREATE INDEX IF NOT EXISTS debt_shares_debt_id_idx        ON debt_shares (debt_id);
CREATE INDEX IF NOT EXISTS debt_shares_shared_with_id_idx ON debt_shares (shared_with_id);

-- Quem compartilhou também pode ler a dívida (o backend usa service role,
-- mas a política mantém o RLS coerente caso o acesso direto seja usado)
CREATE POLICY "shared_users_read_debts" ON debts
  FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM debt_shares s
    WHERE s.debt_id = debts.id AND s.shared_with_id = auth.uid()
  ));

-- ─── Rastreio de quem fez cada alteração ─────────────────────────
ALTER TABLE debts
  ADD COLUMN IF NOT EXISTS updated_by_email text,
  ADD COLUMN IF NOT EXISTS updated_at       timestamptz;

ALTER TABLE debt_payments
  ADD COLUMN IF NOT EXISTS paid_by_email text;

ALTER TABLE audit_log
  ADD COLUMN IF NOT EXISTS actor_email text;

CREATE INDEX IF NOT EXISTS audit_log_entity_id_idx ON audit_log (entity_id);

-- ─── Busca de usuário por e-mail (somente backend/service role) ──
CREATE OR REPLACE FUNCTION public.find_user_by_email(p_email text)
RETURNS TABLE (id uuid, email text)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT u.id, u.email::text
  FROM auth.users u
  WHERE lower(u.email) = lower(trim(p_email))
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.find_user_by_email(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.find_user_by_email(text) TO service_role;
