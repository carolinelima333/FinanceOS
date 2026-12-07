-- ─── Notificações push (iPhone/Android com o app instalado, navegadores) ───
-- Cada aparelho que ativou os avisos guarda aqui a sua "inscrição" de push.
-- Só o backend (service role) lê e grava.
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id         uuid        DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint   text        NOT NULL UNIQUE,
  p256dh     text        NOT NULL,
  auth       text        NOT NULL,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
-- Sem políticas: nenhum acesso pelo cliente; apenas a service_role (backend).

CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON push_subscriptions (user_id);
