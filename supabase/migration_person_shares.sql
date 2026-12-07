-- ─── Compartilhamento de todas as dívidas de uma pessoa ("Para quem") ───
-- Vale para as dívidas atuais e futuras do dono com aquele for_.
CREATE TABLE IF NOT EXISTS person_shares (
  id                uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id          uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  owner_email       text        NOT NULL,
  person_name       text        NOT NULL,
  shared_with_id    uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  shared_with_email text        NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, person_name, shared_with_id),
  CHECK (owner_id <> shared_with_id)
);

ALTER TABLE person_shares ENABLE ROW LEVEL SECURITY;

CREATE POLICY "person_shares_participants" ON person_shares
  FOR SELECT
  USING (auth.uid() = owner_id OR auth.uid() = shared_with_id);

CREATE INDEX IF NOT EXISTS person_shares_shared_with_id_idx ON person_shares (shared_with_id);
CREATE INDEX IF NOT EXISTS person_shares_owner_person_idx   ON person_shares (owner_id, person_name);
CREATE INDEX IF NOT EXISTS debts_user_for_idx               ON debts (user_id, for_);

CREATE POLICY "person_shared_users_read_debts" ON debts
  FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM person_shares p
    WHERE p.owner_id = debts.user_id
      AND p.person_name = debts.for_
      AND p.shared_with_id = auth.uid()
  ));

-- ─── Sugestão de e-mails cadastrados (somente backend/service role) ───
-- Busca por prefixo, no máximo 5 resultados, ignorando o próprio usuário.
CREATE OR REPLACE FUNCTION public.search_users_by_email(p_query text, p_exclude uuid)
RETURNS TABLE (email text)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT u.email::text
  FROM auth.users u
  WHERE u.email ILIKE replace(replace(replace(lower(trim(p_query)), '\', '\'), '%', '\%'), '_', '\_') || '%'
    AND u.id <> p_exclude
  ORDER BY u.email
  LIMIT 5;
$$;

REVOKE ALL ON FUNCTION public.search_users_by_email(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_users_by_email(text, uuid) TO service_role;
