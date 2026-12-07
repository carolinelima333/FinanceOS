# FinanceOS

Sistema web de gestão financeira pessoal focado no controle de dívidas: organize parcelas, registre pagamentos, planeje a quitação e compartilhe dívidas com outras pessoas. Funciona no computador e pode ser instalado no celular como aplicativo (PWA).

## Funcionalidades

- **Gestão de dívidas**: credor, categoria, titular, parcelas, vencimento, status e prioridade
- **Pagamento de parcelas** com histórico de data e hora de cada pagamento
- **Dashboard** com comprometimento da renda, próximos vencimentos e gráficos
- **Planejamento** de quitação pelas estratégias Bola de neve e Avalanche, com projeção de 12 meses
- **Inteligência financeira**: score de risco, alertas e recomendações
- **Assistente financeiro** que responde perguntas sobre as suas dívidas
- **Compartilhamento** de uma dívida ou de todas as dívidas de uma pessoa, com notificação no app, por e-mail e push no celular
- **Relatórios** em PDF e Excel, com envio por e-mail
- **Arquivo** de dívidas quitadas e **Auditoria** de todas as alterações

## Documentação

- 📘 [Manual do Usuário (PDF)](docs/manual-do-usuario.pdf): como usar cada tela do sistema, no computador e no celular.
- 🏗️ [Arquitetura do Sistema (PDF)](docs/arquitetura-do-sistema.pdf): componentes, banco de dados, segurança, API e implantação.
- 📄 [Documentação técnica detalhada](DOCUMENTACAO.md): referência completa de rotas, tabelas e configuração.

Os PDFs são gerados a partir dos arquivos em [`docs/src/`](docs/src/) com `sh docs/gerar-pdf.sh` (requer Google Chrome).

## Tecnologias Utilizadas

| Camada | Tecnologias |
|---|---|
| Frontend | React 18, Vite 5, Recharts, write-excel-file, PWA (service worker) |
| Backend | Node.js 18+, Express 4, Helmet, express-rate-limit, Nodemailer, web-push |
| Banco e autenticação | Supabase (PostgreSQL com Row Level Security e Supabase Auth) |
| Hospedagem | Vercel (frontend estático + API serverless no mesmo domínio) |

## Estrutura

```
frontend/   SPA React (telas, componentes, service worker)
backend/    API Express (rotas, autenticação, notificações)
supabase/   Scripts SQL do banco (schema e migrações)
docs/       Manual do Usuário e Arquitetura do Sistema
```

## Como Executar

**Pré-requisitos:** Node.js 18+, npm e um projeto no [Supabase](https://supabase.com).

1. Clone o repositório:

```bash
git clone https://github.com/carolinelima333/FinanceOS.git
cd FinanceOS
```

2. No SQL Editor do Supabase, execute os scripts de [`supabase/`](supabase/) nesta ordem: `schema.sql`, `migration_audit.sql`, `migration_effective_date.sql`, `migration_debt_payments.sql`, `migration_debt_shares.sql`, `migration_person_shares.sql`, `migration_notifications.sql` e `migration_push.sql`.

3. Configure e inicie o backend (copie `backend/.env.example` para `backend/.env` e preencha ao menos `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e `CORS_ORIGIN`):

```bash
cd backend
npm install
npm run dev      # http://localhost:3001
```

4. Em outro terminal, inicie o frontend:

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173
```

5. Acesse http://localhost:5173 e crie uma conta.

E-mail (SMTP) e avisos push são opcionais; veja as variáveis em [`backend/.env.example`](backend/.env.example) e a seção de implantação na [Arquitetura do Sistema](docs/arquitetura-do-sistema.pdf).

## Autor

Caroline Lima

## Licença

Este projeto está sob a licença MIT.
