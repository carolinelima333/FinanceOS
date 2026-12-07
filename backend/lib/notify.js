import { createClient } from "@supabase/supabase-js";
import nodemailer from "nodemailer";
import webpush from "web-push";

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));

function emailHtml({ title, body, appUrl }) {
  return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F0F4F8;font-family:Inter,Arial,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0">
      <tr><td style="background:linear-gradient(135deg,#6366F1,#8B5CF6);padding:24px 32px;font-size:22px;font-weight:800;color:#fff">FinanceOS</td></tr>
      <tr><td style="padding:28px 32px">
        <div style="font-size:18px;font-weight:700;color:#0F172A;margin-bottom:10px">${esc(title)}</div>
        <div style="font-size:14px;color:#475569;line-height:1.6;margin-bottom:24px">${esc(body)}</div>
        ${appUrl ? `<a href="${esc(appUrl)}" style="display:inline-block;background:#6366F1;color:#fff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:10px">Abrir o FinanceOS</a>` : ""}
      </td></tr>
      <tr><td style="padding:16px 32px;font-size:11px;color:#94A3B8;border-top:1px solid #E2E8F0">Você recebeu este e-mail porque alguém compartilhou dívidas com você no FinanceOS.</td></tr>
    </table>
  </td></tr></table>
</body></html>`;
}

async function sendEmail(to, { title, body, appUrl }) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) return; // e-mail não configurado: só notificação no app
  const transport = nodemailer.createTransport({
    host:   process.env.SMTP_HOST || "smtp.gmail.com",
    port:   Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === "true",
    auth:   { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await transport.sendMail({
    from: `"FinanceOS" <${process.env.SMTP_USER}>`,
    to, subject: title,
    text: `${title}\n\n${body}${appUrl ? `\n\n${appUrl}` : ""}`,
    html: emailHtml({ title, body, appUrl }),
  });
}

const pushReady = !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
if (pushReady) {
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:suporte@financeos.app",
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  );
}

// Push para todos os aparelhos do usuário que ativaram os avisos.
// Inscrição expirada/cancelada (404/410) é apagada.
async function sendPush(userId, payload) {
  if (!pushReady) return;
  const { data: subs } = await supabase
    .from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", userId);
  await Promise.all((subs ?? []).map(async (s) => {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(payload),
        { TTL: 24 * 60 * 60, urgency: "high" }
      );
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) await supabase.from("push_subscriptions").delete().eq("id", s.id);
      else console.error("Erro ao enviar push:", e.statusCode || e.message);
    }
  }));
}

// Link que o aviso abre: a dívida compartilhada ou as dívidas da pessoa
function openUrl(data = {}) {
  const q = new URLSearchParams({ tela: "dividas" });
  if (data.debt_id)          q.set("divida", data.debt_id);
  else if (data.person_name) q.set("pessoa", data.person_name);
  return `/?${q}`;
}

// Cria a notificação no app, manda push para o celular e e-mail. Nunca lança erro: compartilhar não pode
// falhar porque a notificação falhou.
export async function notify({ userId, email, type, title, body, data, appUrl }) {
  const { error } = await supabase.from("notifications").insert([{ user_id: userId, type, title, body, data }]);
  if (error) console.error("Erro ao criar notificação:", error.message);
  await Promise.all([
    sendPush(userId, { title, body, url: openUrl(data), tag: type }).catch((e) => console.error("Erro no push:", e.message)),
    sendEmail(email, { title, body, appUrl }).catch((e) => console.error("Erro ao enviar e-mail de notificação:", e.message)),
  ]);
}

// Endereço do app para o botão do e-mail (APP_URL ou a origem de quem fez a requisição)
export const appUrlFrom = (req) => process.env.APP_URL || req.get("origin") || "";
