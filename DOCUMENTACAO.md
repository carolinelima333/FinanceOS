# FinanceOS — Documentação Técnica e Funcional

> Sistema web de gestão financeira pessoal com foco em controle de dívidas, planejamento orçamentário e inteligência financeira.

---

## Sumário

1. [Visão Geral](#1-visão-geral)
2. [Arquitetura do Sistema](#2-arquitetura-do-sistema)
3. [Stack Tecnológica](#3-stack-tecnológica)
4. [Banco de Dados](#4-banco-de-dados)
5. [API — Rotas e Endpoints](#5-api--rotas-e-endpoints)
6. [Frontend — Telas e Componentes](#6-frontend--telas-e-componentes)
7. [Autenticação e Segurança](#7-autenticação-e-segurança)
8. [Funcionalidades Detalhadas](#8-funcionalidades-detalhadas)
9. [Estrutura de Diretórios](#9-estrutura-de-diretórios)
10. [Configuração e Execução](#10-configuração-e-execução)
11. [Variáveis de Ambiente](#11-variáveis-de-ambiente)
12. [Banco de Dados — Migrations](#12-banco-de-dados--migrations)

---

## 1. Visão Geral

**FinanceOS** é uma plataforma SaaS de gestão financeira pessoal projetada para auxiliar usuários no controle de dívidas, planejamento de pagamentos e análise da saúde financeira com recomendações inteligentes.

### Para que serve?

O sistema resolve um problema muito comum: a falta de visibilidade e controle sobre o conjunto de dívidas pessoais. Com o FinanceOS, o usuário consegue:

- **Mapear todas as suas dívidas** em um único lugar, com detalhes como parcelas, datas de vencimento, status e prioridade.
- **Acompanhar a evolução** dos pagamentos mês a mês.
- **Planejar a quitação** usando as estratégias Snowball (menor dívida primeiro) ou Avalanche (maior juros primeiro).
- **Receber alertas inteligentes** com base no perfil financeiro, como endividamento crítico, dívidas em atraso e dívidas prestes a serem quitadas.
- **Exportar relatórios** em Excel para controle externo.
- **Manter histórico de auditoria** de todas as alterações realizadas no sistema.

### O que o sistema faz?

| Módulo | Descrição |
|---|---|
| **Autenticação** | Registro e login com JWT via Supabase Auth |
| **Gestão de Dívidas** | CRUD completo com status, categorias, prioridades e parcelas |
| **Dashboard** | Visão consolidada com gráficos de evolução e comprometimento de renda |
| **Planejamento** | Simulador de quitação com projeção de 12 meses |
| **Inteligência** | Score de risco financeiro e recomendações personalizadas |
| **Relatórios** | Exportação em Excel com múltiplas abas e histórico de pagamentos |
| **Arquivo** | Consulta de dívidas quitadas, removidas automaticamente da Gestão de Dívidas |
| **Auditoria** | Log imutável de todas as ações do usuário |

---

## 2. Arquitetura do Sistema

O FinanceOS segue uma arquitetura **Full-Stack SPA com API REST**, dividida em três camadas principais:

```
┌─────────────────────────────────────────────────────────────┐
│                        CLIENTE (Browser)                     │
│                    React SPA (Vite / ES Modules)             │
│   Dashboard │ Dívidas │ Planejamento │ Inteligência │ Audit  │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTP /api (proxy em dev)
                           │ JWT Bearer Token
┌──────────────────────────▼──────────────────────────────────┐
│                     BACKEND (Node.js)                        │
│                     Express.js REST API                      │
│ /auth │ /debts │ /shares │ /notifications │ /push │ /settings │
│         Middleware de Auth (JWT validation)                  │
└──────────────────────────┬──────────────────────────────────┘
                           │ Supabase JS Client
                           │ Service Role Key
┌──────────────────────────▼──────────────────────────────────┐
│                     BANCO DE DADOS                           │
│                Supabase (PostgreSQL gerenciado)              │
│   debts │ user_settings │ audit_log │ auth.users (builtin)  │
│         Row Level Security (RLS) por user_id                 │
└─────────────────────────────────────────────────────────────┘
```

### Fluxo de Dados

```
1. Usuário faz login → Supabase Auth retorna JWT
2. JWT armazenado em localStorage (chave: fos-token)
3. Todas as requisições incluem: Authorization: Bearer <token>
4. Backend valida o JWT com Supabase antes de processar
5. Queries ao banco sempre filtradas por user_id (RLS)
6. Respostas retornam JSON para o React atualizar a UI
```

### Padrões Arquiteturais

- **Monorepo**: frontend e backend no mesmo repositório, pastas separadas.
- **Proxy Dev**: Vite redireciona `/api` para `localhost:3001` em desenvolvimento.
- **Service Role**: Backend usa a chave de serviço do Supabase para controle total, com segurança garantida pelo JWT.
- **RLS (Row-Level Security)**: Políticas no banco garantem que usuários acessem somente seus próprios dados.
- **Audit Trail**: Toda criação, edição e exclusão gera um registro imutável em `audit_log`.

---

## 3. Stack Tecnológica

### Backend

| Tecnologia | Versão | Papel |
|---|---|---|
| **Node.js** | 18+ | Runtime JavaScript server-side |
| **Express.js** | 4.19.2 | Framework HTTP / Roteamento |
| **Supabase JS** | 2.45.0 | Client para PostgreSQL e Auth |
| **CORS** | 2.8.5 | Controle de origens permitidas |
| **dotenv** | 16.4.5 | Gerenciamento de variáveis de ambiente |

### Frontend

| Tecnologia | Versão | Papel |
|---|---|---|
| **React** | 18.3.1 | Framework de UI / SPA |
| **Vite** | 5.4.1 | Build tool e dev server |
| **Recharts** | 2.12.7 | Gráficos e visualizações de dados |
| **write-excel-file** | 4.0.7 | Geração de arquivos Excel no browser |

### Banco de Dados / Infraestrutura

| Tecnologia | Papel |
|---|---|
| **Supabase** | BaaS — PostgreSQL gerenciado, Auth, RLS |
| **PostgreSQL** | Banco de dados relacional (via Supabase) |
| **UUID** | Extensão para chaves primárias universais |

### Estilização

- CSS puro em linha (inline styles) — sem frameworks CSS externos.
- Sistema de temas `TH.dark` / `TH.light` definido em `constants.js`.
- Media queries para responsividade mobile, injetadas via `<style>` global em `App.jsx`.
- Classes utilitárias reutilizáveis para colapsar layouts em telas pequenas (aplicadas nos componentes de tela, combinadas com inline styles):
  - `grid-stat` — grids de N colunas (cards de estatística) → 2 colunas em ≤768px, 1 coluna em ≤480px.
  - `grid-2col` — grids de 2 colunas → 1 coluna em ≤768px.
  - `row-card-grid` — cards em grid `1fr auto` (linha de dívida + ações) → empilha em coluna única em ≤768px.
  - `debt-actions` — bloco de botões de ação → vira `flex-row` com wrap em ≤768px.
  - `filter-bar` — barra de filtros → scroll horizontal em ≤768px.
  - `extrato-table` — tabela de extrato (Relatórios) → ganha `min-width` em ≤768px e rola horizontalmente dentro de um contêiner com `overflow-x:auto`.

---

## 4. Banco de Dados

### Modelo de Dados

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   auth.users    │     │     debts         │     │   audit_log     │
│─────────────────│     │──────────────────│     │─────────────────│
│ id (uuid) PK    │──┐  │ id (uuid) PK     │  ┌──│ id (uuid) PK    │
│ email           │  └─►│ user_id (uuid) FK│  │  │ user_id (uuid)  │
│ created_at      │     │ creditor (text)   │  │  │ action (text)   │
└─────────────────┘  ┌─►│ cat (text)        │  │  │ entity (text)   │
                     │  │ for_ (text)       │  │  │ entity_id (uuid)│
┌─────────────────┐  │  │ monthly (numeric) │  │  │ description     │
│ user_settings   │  │  │ ti (integer)      │  │  │ old_value(jsonb)│
│─────────────────│  │  │ paid (integer)    │  │  │ new_value(jsonb)│
│ user_id (uuid)  │──┘  │ rem (integer)     │  │  │ created_at      │
│ salary (numeric)│     │ total (numeric)   │  │  └─────────────────┘
│ cash_balance    │     │ due (integer)     │  │
│ effective_date  │     │ status (text)     │──┘
│ updated_at      │     │ priority (text)   │
└─────────────────┘     │ note (text)       │
                     ┌─►│ created_at        │
┌─────────────────┐  │  └──────────────────┘
│ debt_payments   │  │
│─────────────────│  │
│ id (uuid) PK    │  │
│ user_id (uuid)  │  │
│ debt_id (uuid)  │──┘
│ installment_num │
│ amount (numeric)│
│ paid_at (tsz)   │
└─────────────────┘
```

### Tabela: `debts`

Armazena todas as dívidas dos usuários.

| Coluna | Tipo | Descrição |
|---|---|---|
| `id` | uuid | Chave primária (gerada automaticamente) |
| `user_id` | uuid | FK para `auth.users` — isolamento por usuário |
| `creditor` | text | Nome do credor (ex: "Itaú", "Nubank") |
| `cat` | text | Categoria (Moradia, Empréstimo, Saúde, Outros…) |
| `for_` | text | Titular da dívida (ex: "Minha", "Bia", "Joel") |
| `monthly` | numeric | Valor da parcela mensal |
| `ti` | integer | Total de parcelas contratadas |
| `paid` | integer | Parcelas já pagas |
| `rem` | integer | Parcelas restantes |
| `total` | numeric | Valor total ainda devedor |
| `due` | integer | Dia do vencimento (1 a 31) |
| `status` | text | Status: `active`, `urgent`, `overdue`, `negotiating`, `paused`, `paid` |
| `priority` | text | Prioridade: `Alta`, `Média`, `Baixa` |
| `note` | text | Anotações livres do usuário |
| `created_at` | timestamptz | Data de criação do registro |
| `updated_by_email` | text | E-mail de quem fez a última alteração (criação, edição ou pagamento) |
| `updated_at` | timestamptz | Momento da última alteração |

**Índice**: `debts_user_id_idx` em `user_id` para performance.

### Tabela: `debt_shares`

Compartilhamento de uma dívida do dono (`owner_id`) com outro usuário cadastrado (`shared_with_id`). Migração: `supabase/migration_debt_shares.sql`.

| Coluna | Tipo | Descrição |
|---|---|---|
| `id` | uuid | PK |
| `debt_id` | uuid | FK para `debts` (`ON DELETE CASCADE`) |
| `owner_id` / `owner_email` | uuid / text | Dono da dívida (quem compartilhou) |
| `shared_with_id` / `shared_with_email` | uuid / text | Usuário que recebeu o acesso |
| `created_at` | timestamptz | Data do compartilhamento |

Restrições: `UNIQUE (debt_id, shared_with_id)` e `owner_id <> shared_with_id`. A função `public.find_user_by_email(text)` (`SECURITY DEFINER`, executável apenas pela `service_role`) localiza o usuário em `auth.users` pelo e-mail.

### Tabela: `person_shares`

Compartilhamento de **todas as dívidas de uma pessoa** ("Para quem" / `for_`) do dono com outro usuário — vale para as dívidas atuais e para as criadas depois. Migração: `supabase/migration_person_shares.sql`.

| Coluna | Tipo | Descrição |
|---|---|---|
| `id` | uuid | PK |
| `owner_id` / `owner_email` | uuid / text | Dono das dívidas |
| `person_name` | text | Valor de `debts.for_` compartilhado (ex: "Bia") |
| `shared_with_id` / `shared_with_email` | uuid / text | Usuário que recebeu o acesso |
| `created_at` | timestamptz | Data do compartilhamento |

Restrições: `UNIQUE (owner_id, person_name, shared_with_id)` e `owner_id <> shared_with_id`. Índice `debts_user_for_idx` em `debts (user_id, for_)`. A função `public.search_users_by_email(text, uuid)` (`SECURITY DEFINER`, apenas `service_role`) devolve até 5 e-mails cadastrados que começam com o texto digitado, excluindo o próprio usuário — usada no autocomplete.

**Permissões de quem recebe:** visualizar, editar, alterar status e registrar pagamentos. Excluir a dívida e adicionar/remover outras pessoas são exclusivos do dono; o convidado pode apenas sair do compartilhamento.

### Tabela: `notifications`

Notificações dentro do app (sininho do cabeçalho). Criadas pelo backend quando alguém compartilha dívidas com o usuário. Migração: `supabase/migration_notifications.sql`.

| Coluna | Tipo | Descrição |
|---|---|---|
| `id` | uuid | PK |
| `user_id` | uuid | Quem recebe a notificação (FK `auth.users`, `ON DELETE CASCADE`) |
| `type` | text | `debt_shared` (uma dívida) ou `person_shared` (todas as dívidas de uma pessoa) |
| `title` / `body` | text | Texto exibido (ex: "eu@email.com compartilhou as dívidas de Bia com você") |
| `data` | jsonb | Detalhes (`debt_id`, `person_name`, `owner_email`) |
| `read_at` | timestamptz | Quando foi lida (`null` = não lida) |
| `created_at` | timestamptz | Data de criação |

RLS: cada usuário só lê as próprias (`notifications_own`). Índice `notifications_user_created_idx (user_id, created_at DESC)`.

### Tabela: `push_subscriptions`

Aparelhos que ativaram os **avisos push** (aparecem no celular mesmo com o app fechado). Migração: `supabase/migration_push.sql`.

| Coluna | Tipo | Descrição |
|---|---|---|
| `id` | uuid | PK |
| `user_id` | uuid | Dono da inscrição (FK `auth.users`, `ON DELETE CASCADE`) |
| `endpoint` | text | URL do serviço de push do aparelho (`UNIQUE`) |
| `p256dh` / `auth` | text | Chaves de criptografia da inscrição |
| `user_agent` | text | Aparelho/navegador (informativo) |
| `created_at` | timestamptz | Data da ativação |

RLS ligado sem políticas: só o backend (`service_role`) acessa. Índice `push_subscriptions_user_idx (user_id)`.

### Tabela: `debt_payments`

Histórico imutável de cada parcela paga — registra a data e horário exatos do pagamento (`paid_at`), independente do que aconteça depois com a dívida (edição, reabertura, exclusão).

| Coluna | Tipo | Descrição |
|---|---|---|
| `id` | uuid | Chave primária |
| `user_id` | uuid | FK para `auth.users` — isolamento por usuário |
| `debt_id` | uuid | FK para `debts` (`ON DELETE CASCADE`) |
| `installment_number` | integer | Número da parcela paga (equivale ao `paid` da dívida no momento do pagamento) |
| `amount` | numeric | Valor pago (igual ao `monthly` da dívida no momento do pagamento) |
| `paid_at` | timestamptz | Data e horário exatos do pagamento (gerado pelo servidor) |
| `paid_by_email` | text | E-mail de quem registrou o pagamento (`user_id` também passa a ser o autor) |

**Índices**: `debt_payments_debt_id_idx` em `debt_id` e `debt_payments_user_id_idx` em `user_id`.

### Tabela: `user_settings`

Configurações financeiras do usuário.

| Coluna | Tipo | Descrição |
|---|---|---|
| `user_id` | uuid | PK e FK para `auth.users` |
| `salary` | numeric | Salário mensal líquido |
| `cash_balance` | numeric | Reserva de emergência em caixa |
| `effective_date` | date | Data de vigência do salário informado |
| `updated_at` | timestamptz | Última atualização |

### Tabela: `audit_log`

Histórico imutável de todas as ações do usuário.

| Coluna | Tipo | Descrição |
|---|---|---|
| `id` | uuid | PK |
| `user_id` | uuid | FK para `auth.users` — **autor** da ação |
| `actor_email` | text | E-mail do autor da ação |
| `action` | text | Tipo de ação: `CRIAR`, `EDITAR`, `PAGAR`, `EXCLUIR`, `COMPARTILHAR`, `SALARIO`, `RESERVA` |
| `entity` | text | Entidade afetada: `divida`, `salario`, `reserva` |
| `entity_id` | uuid | ID da entidade modificada |
| `description` | text | Descrição legível por humanos |
| `old_value` | jsonb | Estado anterior (antes da alteração) |
| `new_value` | jsonb | Estado posterior (após a alteração) |
| `created_at` | timestamptz | Momento exato da ação |

**Índices**: `audit_log_user_id_idx`, `audit_log_created_at_idx DESC` e `audit_log_entity_id_idx`.

### Segurança — Row Level Security (RLS)

Todas as tabelas possuem políticas RLS que garantem isolamento total entre usuários:

```sql
-- Exemplo: política aplicada à tabela debts
CREATE POLICY "Users can only access their own debts"
ON debts FOR ALL
USING (auth.uid() = user_id);
```

Exceção: as políticas `shared_users_read_debts` e `person_shared_users_read_debts` permitem `SELECT` em `debts` para quem recebeu a dívida via `debt_shares` ou a pessoa via `person_shares`. Como o backend usa a `service_role` (que ignora RLS), o controle de acesso às dívidas compartilhadas é feito no módulo `backend/lib/access.js`:

| Função | Descrição |
|---|---|
| `getAccess(debtId, userId)` | Retorna `{ debt, isOwner }` se o usuário é dono, recebeu a dívida ou recebeu a pessoa (`for_`) dela; senão `null`. Usada por todas as rotas `/api/debts/:id` |
| `receivedDebts(userId)` | Dívidas compartilhadas com o usuário (individuais + por pessoa), anotadas com `owner_email` e `shared_person` |
| `receivedPersonShares(userId)` | Compartilhamentos por pessoa recebidos |

---

## 5. API — Rotas e Endpoints

**Base URL**: `/api`  
**Autenticação**: Header `Authorization: Bearer <JWT>` obrigatório em todas as rotas exceto `/auth`.

### Autenticação — `/api/auth`

#### `POST /api/auth/register`
Cria um novo usuário.

```json
// Request
{ "email": "user@email.com", "password": "senha123", "name": "Nome" }

// Response 201
{ "token": "<jwt>", "user": { "id": "uuid", "email": "user@email.com" }, "message": "Cadastro realizado" }

// Response 400 (erro do Supabase, ex: e-mail já cadastrado)
{ "error": "Não foi possível concluir o cadastro. Verifique os dados e tente novamente." }
```

A mensagem de erro do Supabase (`error.message`) não é mais repassada ao cliente — apenas logada no servidor — para evitar enumeração de e-mails cadastrados.

#### `POST /api/auth/login`
Autentica um usuário existente.

```json
// Request
{ "email": "user@email.com", "password": "senha123" }

// Response 200
{ "token": "<jwt>", "user": { "id": "uuid", "email": "user@email.com" } }
```

---

### Dívidas — `/api/debts`

#### `GET /api/debts`
Retorna as dívidas do usuário autenticado **e as compartilhadas com ele** (individualmente ou pela pessoa), ordenadas por `created_at ASC`. Cada item inclui `is_owner`, `owner_email`, `shared_with` (e-mails com quem o dono compartilhou, direto ou pela pessoa), `shared_person` (nas recebidas por pessoa), `updated_by_email` e `updated_at`.

```json
// Response 200
[
  {
    "id": "uuid",
    "creditor": "Nubank",
    "cat": "Cartão de Crédito",
    "for_": "Minha",
    "monthly": 350.00,
    "ti": 12,
    "paid": 4,
    "rem": 8,
    "total": 2800.00,
    "due": 15,
    "status": "active",
    "priority": "Alta",
    "note": "",
    "created_at": "2025-01-10T..."
  }
]
```

#### `POST /api/debts`
Cria uma nova dívida. Gera registro em `audit_log` com action `CRIAR`.

```json
// Request
{
  "creditor": "Nubank",
  "cat": "Cartão de Crédito",
  "for_": "Minha",
  "monthly": 350.00,
  "ti": 12,
  "paid": 0,
  "rem": 12,
  "total": 4200.00,
  "due": 15,
  "status": "active",
  "priority": "Alta",
  "note": "Compras de dezembro"
}

// Response 201 — objeto da dívida criada, com is_owner, owner_email e shared_with
// (se o "Para quem" já está compartilhado via person_shares, a dívida já nasce compartilhada e shared_with traz os e-mails)
```

#### `PUT /api/debts/:id`
Atualiza uma dívida existente (dono ou usuário com quem foi compartilhada). Grava `updated_by_email`/`updated_at`. Gera registro `EDITAR` em `audit_log` com `old_value` e `new_value`.

```json
// Request — campos parciais permitidos
{ "status": "paid", "rem": 0, "total": 0 }

// Response 200 — objeto atualizado; para o dono inclui shared_with recalculado
// (muda quando o "Para quem" é trocado para uma pessoa compartilhada)
```

#### `DELETE /api/debts/:id`
Remove uma dívida. Somente o dono (403 para quem recebeu compartilhamento). Gera registro `EXCLUIR` em `audit_log`.

```json
// Response 200
{ "ok": true }
```

#### `POST /api/debts/:id/pay`
Registra o pagamento da próxima parcela em aberto. Calcula e persiste `rem`, `total`, `paid` e `status` no servidor (evita cálculo duplicado/divergente no frontend), grava um registro em `debt_payments` com a data/horário exato (`paid_at`) e gera `PAGAR` em `audit_log`. Se a parcela paga for a última, `status` vira `paid` e a dívida passa a aparecer somente no Arquivo. Permitido ao dono e a quem recebeu o compartilhamento; o pagamento guarda `paid_by_email`. Se outra pessoa pagou a mesma parcela ao mesmo tempo, responde 409.

```json
// Response 200
{
  "debt": { "id": "uuid", "paid": 5, "rem": 7, "total": 2450.00, "status": "active", "...": "..." },
  "payment": { "id": "uuid", "debt_id": "uuid", "installment_number": 5, "amount": 350.00, "paid_at": "2026-07-06T14:32:00.000Z" }
}
```

#### `GET /api/debts/:id/payments`
Retorna o histórico de parcelas pagas de uma dívida, ordenado por `paid_at ASC`.

```json
// Response 200
[
  { "id": "uuid", "debt_id": "uuid", "installment_number": 1, "amount": 350.00, "paid_at": "2026-02-15T13:05:00.000Z" },
  { "id": "uuid", "debt_id": "uuid", "installment_number": 2, "amount": 350.00, "paid_at": "2026-03-15T09:40:00.000Z", "paid_by_email": "bia@email.com" }
]
```

#### `GET /api/debts/:id/shares`
Lista quem tem acesso à dívida (dono ou convidado podem consultar).

```json
// Response 200
{ "is_owner": true, "me": "uuid",
  "shares": [ { "shared_with_id": "uuid", "shared_with_email": "bia@email.com", "owner_email": "eu@email.com", "created_at": "..." } ],
  "person_shares": [ { "shared_with_id": "uuid", "shared_with_email": "bia@email.com", "owner_email": "eu@email.com", "person_name": "Bia" } ] }
```

#### `POST /api/debts/:id/share`
Compartilha a dívida com outro usuário **cadastrado no sistema**, pelo e-mail. Somente o dono. Gera `COMPARTILHAR` em `audit_log`.

```json
// Request
{ "email": "bia@email.com" }

// Response 201
{ "shared_with_id": "uuid", "shared_with_email": "bia@email.com" }

// Erros: 404 "Nenhum usuário cadastrado com este e-mail" · 409 já compartilhada · 400 próprio e-mail · 403 não é o dono
```

#### `DELETE /api/debts/:id/share/:userId`
Remove um compartilhamento. O dono remove qualquer pessoa; o convidado só pode remover a si mesmo (sair). Gera `COMPARTILHAR` em `audit_log`.

---

### Compartilhamento — `/api/shares`

#### `GET /api/shares/users?q=bia`
Autocomplete de e-mails cadastrados: com 3+ caracteres, retorna até 5 e-mails que começam com `q` (exclui o próprio usuário). Menos de 3 caracteres → `[]`.

```json
// Response 200
["bia@email.com", "bianca@email.com"]
```

#### `GET /api/shares/people?person=Bia`
Lista com quem as dívidas da pessoa estão compartilhadas (somente o dono).

```json
// Response 200
{ "me": "uuid", "shares": [ { "shared_with_id": "uuid", "shared_with_email": "bia@email.com", "created_at": "..." } ] }
```

#### `POST /api/shares/people`
Compartilha todas as dívidas (atuais e futuras) de um "Para quem" com um usuário cadastrado. Exige que o dono tenha ao menos uma dívida com esse `for_`. Gera `COMPARTILHAR` (entity `pessoa`) em `audit_log`.

```json
// Request
{ "person": "Bia", "email": "bia@email.com" }

// Response 201
{ "shared_with_id": "uuid", "shared_with_email": "bia@email.com", "debts": 4 }
```

#### `DELETE /api/shares/people?person=Bia&userId=<uuid>[&owner=<uuid>]`
Remove o compartilhamento por pessoa. O dono remove qualquer convidado; o convidado pode sair informando `owner` (id do dono) e o próprio `userId`.

**Notificação de quem recebe:** `POST /api/debts/:id/share` e `POST /api/shares/people` chamam `notify()` (`backend/lib/notify.js`), que cria uma linha em `notifications` para o usuário que recebeu e envia um **e-mail** avisando (com botão "Abrir o FinanceOS"), usando as mesmas variáveis `SMTP_*` do relatório. Sem SMTP configurado, fica só a notificação no app. Falha na notificação ou no e-mail nunca faz o compartilhamento falhar. O link do e-mail usa `APP_URL` ou, se não houver, a origem da requisição.

---

### Notificações — `/api/notifications`

#### `GET /api/notifications`
Últimas 30 notificações do usuário (mais novas primeiro) e o total de não lidas.

```json
// Response 200
{ "items": [ { "id": "uuid", "type": "person_shared", "title": "...", "body": "...", "data": {}, "read_at": null, "created_at": "..." } ], "unread": 1 }
```

#### `POST /api/notifications/read`
Marca como lidas. Body `{ "ids": ["uuid", ...] }` (até 100) ou `{}` para marcar todas.

#### `DELETE /api/notifications`
Limpa (apaga) todas as notificações do usuário.

---

### Push — `/api/push`

Avisos no celular mesmo com o app fechado (Web Push com chaves VAPID). `notify()` envia, além da notificação no app e do e-mail, um push para todos os aparelhos do usuário (`{ title, body, url, tag }`, TTL 24 h). O `url` abre o que foi compartilhado: `/?tela=dividas&divida=<id>` (uma dívida) ou `/?tela=dividas&pessoa=<nome>` (todas de uma pessoa); inscrições expiradas (404/410) são apagadas. Sem `VAPID_*` configurado o push é ignorado.

#### `GET /api/push/key`
Devolve `{ "key": "<VAPID_PUBLIC_KEY>" }` para o navegador se inscrever. `503` se o push não estiver configurado.

#### `POST /api/push/subscribe`
Body `{ "subscription": PushSubscription.toJSON() }`. Faz upsert pelo `endpoint` — se outro usuário usava o mesmo aparelho, a inscrição passa para quem está logado.

#### `POST /api/push/unsubscribe`
Body `{ "endpoint": "..." }`. Remove a inscrição deste aparelho (só do próprio usuário).

---

### Configurações — `/api/settings`

#### `GET /api/settings`
Retorna as configurações financeiras do usuário.

```json
// Response 200
{
  "salary": 5000.00,
  "cash_balance": 1500.00,
  "effective_date": "2025-01-01"
}
```

#### `PUT /api/settings`
Atualiza salário e reserva. Usa `upsert`. Gera dois registros em `audit_log` (`SALARIO` e `RESERVA`).

```json
// Request
{
  "salary": 5500.00,
  "cash_balance": 2000.00,
  "effective_date": "2025-06-01"
}

// Response 200 — settings atualizadas
```

---

### Auditoria — `/api/audit`

#### `GET /api/audit?limit=100`
Retorna o histórico de ações do usuário **mais as ações de outras pessoas nas dívidas que ele criou ou que foram compartilhadas com ele**, ordenado do mais recente para o mais antigo. Limite máximo: 500. Cada item traz `actor_email` (autor) e `by_me` (se o autor é o próprio usuário).

```json
// Response 200
[
  {
    "id": "uuid",
    "action": "EDITAR",
    "entity": "divida",
    "entity_id": "uuid",
    "description": "Dívida 'Nubank' editada — parcelas restantes: 8 → 7",
    "old_value": { "rem": 8, "total": 2800 },
    "new_value": { "rem": 7, "total": 2450 },
    "created_at": "2025-06-01T12:00:00Z"
  }
]
```

---

### Health Check

#### `GET /api/health`

```json
// Response 200
{ "ok": true }
```

---

## 6. Frontend — Telas e Componentes

### Tela de entrada: Login e Cadastro (`AuthScreen.jsx`)

Exibida enquanto não há sessão. No desktop, painel esquerdo com a marca, o título e os destaques do sistema (Gestão de Dívidas, Planejamento, Relatórios, Compartilhamento); no mobile (≤ 900px) só o formulário, com o logo acima.

**Funcionalidades:**
- Abas **Entrar** / **Criar conta** dentro de um card; o cadastro pede também o nome completo
- Formulário `<form>` real: Enter envia de qualquer campo e o navegador oferece salvar/preencher a senha (`autocomplete` `email`, `name`, `current-password` / `new-password`)
- Campos com ícone, rótulo associado e destaque ao focar; botão mostrar/ocultar senha (ícones `eye`/`eyeOff`)
- Aviso de **Caps Lock ativado** no campo de senha
- Validação no navegador: e-mail e senha obrigatórios; no cadastro, nome obrigatório e senha com no mínimo 8 caracteres (mesmo mínimo do backend)
- Botão com spinner durante o envio ("Entrando..." / "Criando conta...")
- Erros em caixa vermelha (`role="alert"`); avisos (ex.: "Confirme seu e-mail para continuar.") em caixa azul
- "Esqueci minha senha" informa que a recuperação pelo app ainda não está disponível (não há rota de redefinição de senha no backend)

### Tela 1: Dashboard

Visão geral consolidada da situação financeira.

**Métricas exibidas:**
- Salário mensal líquido configurado
- Total de dívidas ativas (soma dos saldos)
- Percentual de comprometimento de renda
- Próxima dívida a vencer (data mais próxima)

**Gráficos:**
- Gráfico de área — evolução da dívida total nos próximos 12 meses
- Gráfico de pizza — distribuição dos pagamentos mensais por categoria

**Alertas:**
- Banner de urgência para dívidas com status `urgent` ou `overdue`

---

### Tela 2: Dívidas

Gerenciamento completo das dívidas **em aberto**. Assim que uma dívida atinge o status `paid` (quitada) — seja pelo registro da última parcela (PayModal) ou pelo botão "✓ Quitar" — ela é automaticamente removida desta tela e passa a aparecer somente na tela **Arquivo** (Tela 6), para consulta.

**Funcionalidades:**
- Listagem em cards com informações resumidas (somente dívidas não quitadas)
- Filtros: status (Todas, Em aberto, Em atraso, Negociando), titular (`for_`), mês/ano de vencimento
- Busca por nome do credor
- Paginação client-side: 5 dívidas por página, com navegação "Anterior"/"Próxima" e "Página X de Y" (exibida só quando há mais de 5; volta ao topo ao trocar de página; reinicia para a página 1 ao mudar status, mês, ano, "Para quem", busca ou visualização). Vale para as visões **Lista** e **Por pessoa** — nesta, a página mostra só os cards daquela página (grupos sem cards ficam ocultos), mas o cabeçalho de cada pessoa mantém a quantidade e os totais de todas as dívidas filtradas dela. Ao abrir uma dívida pela notificação, a tela vai direto para a página em que ela está
- Criação de nova dívida (modal)
- Edição de dívida existente (modal pré-preenchido)
- Registro de pagamento de parcela (PayModal) — grava data e horário exatos via `POST /api/debts/:id/pay`
- Consulta do histórico de parcelas pagas (componente `PaymentHistory`, exibido quando a dívida já tem ao menos 1 parcela paga)
- Exclusão com confirmação (botão oculto em dívidas recebidas por compartilhamento)
- Badges coloridos por status
- **Compartilhamento** (botão 👥, abre o `ShareModal`): o dono informa o e-mail de um usuário cadastrado (com sugestões de e-mails cadastrados enquanto digita); a dívida passa a aparecer também na lista dessa pessoa, que pode visualizar, editar e pagar.
- **Compartilhar todas de uma pessoa**: botão "👥 Compartilhar todas de {pessoa}" ao lado dos filtros "Para quem" (quando uma pessoa está selecionada) e "👥 Compartilhar todas" no cabeçalho de cada grupo da visão **Por pessoa**. Compartilha todas as dívidas daquele titular, incluindo as criadas depois. Só aparece para o dono das dívidas. Dívidas compartilhadas exibem a tag "👥 Compartilhada", com quem foi compartilhada (ou por quem) e quem fez a última alteração
- **Ao adicionar uma dívida (ou trocar o "Para quem")** de uma pessoa:
  - se a pessoa já está compartilhada (todas as dívidas), a dívida é compartilhada automaticamente e o aviso informa com quem
  - se só algumas dívidas dela foram compartilhadas uma a uma, aparece a pergunta **"Compartilhar esta dívida?"** com os e-mails já usados e três opções: **Agora não**, **Só esta** (compartilha esta dívida) ou **Todas de {pessoa}** (compartilha a pessoa inteira — as próximas dívidas dela já entram compartilhadas, sem perguntar de novo)
  - o `useConfirm` aceita `extraLabel`/`extraIcon` para um terceiro botão, que responde `"extra"`

**Status disponíveis:**

| Status | Cor | Descrição |
|---|---|---|
| `active` | Azul | Dívida em pagamento regular |
| `urgent` | Laranja | Requer atenção imediata |
| `overdue` | Vermelho | Em atraso |
| `negotiating` | Roxo | Em processo de renegociação |
| `paused` | Cinza | Pagamentos pausados |
| `paid` | Verde | Quitada — sai da Gestão de Dívidas e vai para o Arquivo |

---

### Tela 3: Planejamento

Simulador de estratégia de quitação de dívidas.

**Funcionalidades:**
- Seleção de estratégia em dois botões: **Bola de neve** (menor saldo primeiro) ou **Avalanche** (maior parcela primeiro)
- Input de salário para simulação (independente do salário cadastrado — não altera o salário salvo)
- Cards (`StatCard`): salário simulado, moradia, outras dívidas e saldo livre/déficit
- Gráfico de projeção começa no mês atual; mensagens quando não há saldo devedor ou salário
- Breakdown orçamentário: moradia (30%), dívidas (40%), saldo disponível
- Gráfico de projeção de 12 meses mostrando evolução do saldo devedor
- Destaque da próxima dívida a ser quitada

**Fórmulas:**
- Comprometimento mensal = Σ(parcelas ativas) / salário × 100
- Projeção = simula pagamentos mensais deduzindo as parcelas do saldo devedor em cada mês

---

### Tela 4: Inteligência

Análise inteligente da saúde financeira do usuário.

**Score de Risco:**
- Calculado de 0 a 100 com base em:
  - % de comprometimento de renda
  - Número de dívidas em atraso
  - Prioridade das dívidas ativas
- Exibido com gradiente de cor: verde (baixo) → vermelho (crítico)

**Alertas Automáticos:**
- Dívidas em atraso — ação imediata
- Comprometimento acima de 30% da renda
- Dívidas com 1-2 parcelas restantes (quase quitadas!)
- Superendividamento (≥ 5 dívidas ativas) — referência à Lei 14.181/2021

**Recomendações Personalizadas:**
- Geradas automaticamente com base no perfil do usuário
- Até 6 recomendações priorizadas
- Links para recursos externos: consumidor.gov.br e texto da Lei 14.181/2021 (abrem em nova aba)

**Ações dos alertas:** "Ver dívidas" leva à tela Dívidas; "Configurar salário" abre o modal de salário; "Ler a lei" abre a lei no site do Planalto. Alertas sem ação não exibem botão.

---

### Tela 5: Relatórios

Exportação e visualização de dados históricos.

**Gráficos:**
- Barras — pagamentos dos últimos 6 meses
- Barras horizontais — parcelas por categoria
- Mensagem no lugar do gráfico quando não há dados

**Ações:** botões "Exportar PDF", "Exportar Excel" (mostra "Gerando Excel..." e bloqueia novo clique) e "Enviar por e-mail" (modal padrão, fecha com Esc).

**Exportação Excel:**
Gera arquivo `.xlsx` com 3 abas:
1. **Dívidas Detalhadas** — lista completa com todos os campos
2. **Resumo** — totais e médias por categoria
3. **Histórico Mensal** — evolução dos pagamentos

**Exportação PDF:**
- Preview em modal antes de exportar
- Inclui tabela de dívidas e métricas resumidas
- Responsivo: em telas ≤640px a barra de ações quebra linha e a tabela de dívidas rola horizontalmente dentro de um contêiner com `overflow-x:auto` (largura mínima de 720px preservada para legibilidade)

---

### Tela 6: Arquivo

Consulta de dívidas quitadas (status `paid`). Não faz parte da Gestão de Dívidas — é o destino automático de qualquer dívida assim que é totalmente paga.

**Funcionalidades:**
- Listagem somente-consulta das dívidas com status `paid`
- Busca por nome do credor ou categoria
- Filtro "Para quem" (titular `for_`), com o total quitado de cada pessoa — exibido quando há mais de um titular
- Alternância de visualização **Lista** / **Por pessoa**: a visão por pessoa agrupa as dívidas quitadas por titular, com cabeçalho mostrando quantidade de dívidas, parcelas pagas e total quitado, e cards compactos em grade
- Paginação client-side: 10 dívidas por página, com navegação "Anterior"/"Próxima" (exibida só quando há mais de 10; reinicia para a página 1 ao mudar a busca, o filtro "Para quem" ou a visualização). Na visão por pessoa, a página exibe só os cards daquela página (grupos sem cards na página ficam ocultos), mas o cabeçalho de cada pessoa continua mostrando os totais de todas as dívidas filtradas dela
- Total de valor quitado (Σ parcelas pagas × valor da parcela)
- Histórico de parcelas pagas por dívida (componente `PaymentHistory`), com data e horário de cada pagamento (`debt_payments.paid_at`)
- "↩ Reabrir" — retorna a dívida para a Gestão de Dívidas (status volta a `active`)
- Exclusão definitiva com confirmação (somente o dono da dívida)

---

### Tela 7: Auditoria

Log completo e filtrado de todas as ações do usuário.

**Funcionalidades:**
- Filtro por tipo de ação (chips com ícone e contagem): Todos, Criado, Editado, Pagamento, Excluído, Compartilhado, Salário, Reserva
- Carregamento com esqueleto; em caso de erro, botão **Tentar novamente**
- Autor de cada ação ("por você" ou o e-mail de quem fez), incluindo ações de outras pessoas em dívidas compartilhadas
- Timeline cronológica (mais recente primeiro)
- Comparação antes/depois para cada alteração
- Timestamps precisos
- Paginação client-side: 15 registros por página, com navegação "Anterior"/"Próxima" (reinicia para a página 1 ao trocar o filtro)

---

### Celular e instalação (PWA)

**Instalar no celular:** o FinanceOS é um PWA instalável.
- `public/manifest.webmanifest` — nome, cores, `display: standalone` e ícones (`public/icons/`: 192, 512, maskable 512 e `apple-touch-icon` 180, gerados a partir do `favicon.svg`)
- `public/sw.js` — service worker: páginas em *network-first* com limite de 2,5 s (depois usa a cópia guardada; também abre offline) e `/assets/*` e `/icons/*` em *cache-first*. **Nada de `/api/` é guardado em cache.** O nome do cache leva o id do build (`fos-<id>`), então cada deploy instala um SW novo e apaga o cache anterior
- **Atualização automática** (`src/lib/update.js`), sem tela de carregamento: cada build gera `dist/version.json` com um id único (plugin `fos-build-version` em `vite.config.js`, também injetado no código como `__BUILD_ID__`). O app consulta `/version.json` (sem cache) 3 s após abrir, ao voltar do segundo plano e a cada 5 minutos. Se o id mudou, **baixa em silêncio** a página nova e os `/assets/*` que ela usa (ficam no cache do service worker) e só troca de versão **quando o app volta para a frente** (`visibilitychange` → visível), com tudo já no aparelho — a troca é praticamente instantânea. **Nunca recarrega em segundo plano** (o iPhone congela o carregamento de apps em segundo plano e a tela ficava travada) nem com modal aberto ou campo em edição. Um marcador em `sessionStorage` (`fos-updated-to`) impede recarregar em laço: a mesma versão só é tentada de novo após 2 minutos. Só roda em produção
- **Sem tela branca após deploy:** cada deploy apaga os arquivos (`/assets/*`) da versão anterior, então uma página antiga aberta no celular falhava ao abrir uma tela carregada sob demanda. Agora:
  - as telas `lazy` do `App.jsx` capturam essa falha (`isChunkError`) e recarregam o app (`recoverFromStaleBuild`, no máximo 1 vez a cada 30 s — marcador `fos-chunk-reload`); o evento `vite:preloadError` faz o mesmo
  - `components/ErrorBoundary.jsx` envolve o app (`main.jsx`): erro de versão antiga → "Atualizando o app…" e recarrega; qualquer outro erro → mensagem com botão **Recarregar**, nunca tela vazia
  - o service worker mantém também o cache da versão anterior (apaga só os mais velhos)
  - `index.html` pinta o fundo do tema desde o primeiro quadro (classe `light` no `<html>`, lida de `fos-dark` antes do React), sem indicador de carregamento
  - **Vigia de abertura** (script inline no `index.html`): se um arquivo do app não carregar ou o app não montar em 6 s (com a tela visível), apaga o cache e recarrega da rede — no máximo 1 vez por minuto (`fos-boot-retry`). O `ErrorBoundary` marca `window.__fosReady` ao montar
  - Service worker: abre a página da rede, mas se ela demorar mais de 2,5 s usa a cópia guardada (o app nunca fica esperando a rede); e nunca guarda uma resposta HTML no lugar de um arquivo de `/assets/` Só roda em produção
- `src/lib/install.js` — registra o service worker (somente em produção), guarda o evento `beforeinstallprompt` e expõe o hook `useInstall()` com `mode`: `prompt` (Android/Chrome — abre o instalador nativo), `ios` (instruções do Safari), `manual` (outros celulares — instruções pelo menu) ou `null` (já instalado)
- **Notificações** (`components/Notifications.jsx` — `NotificationBell`): sininho 🔔 no cabeçalho com contador vermelho de não lidas. Busca `/api/notifications` ao abrir o app, ao voltar para ele e a cada minuto. Notificação nova → aviso na tela ("🔔 fulano compartilhou as dívidas de Bia com você"; ao abrir com várias, um resumo) e recarrega as dívidas em silêncio para as compartilhadas já aparecerem. Tocar no sininho abre a lista (as novas destacadas com "nova") e marca todas como lidas. Cada item tem **"Abrir dívida"** (leva para **Dívidas**, limpa os filtros, rola até a dívida e a destaca com borda azul por 6 s) ou **"Ver dívidas"** (compartilhamento por pessoa: filtra **Dívidas** por aquela pessoa). Se a dívida não existe mais (excluída/compartilhamento removido), avisa; se já foi quitada, avisa que está no Arquivo. Botão **Limpar** apaga todas as notificações (`DELETE /api/notifications`). No `App.jsx`, `openShared()` guarda o pedido em `focus` e a tela `Dividas` o aplica quando as dívidas chegam. Sem a tabela `notifications`, o sininho só fica vazio
- **Avisos push** (`src/lib/push.js` + cartão "Avisos no celular" no topo da lista de notificações): botão **Ativar** pede a permissão (precisa ser num toque) e inscreve o aparelho (`/api/push/subscribe`); **Desativar** cancela. Estados: ativado, dá para ativar, bloqueado (liberar em Ajustes → Notificações) e, no iPhone fora do app instalado, a instrução para "Adicionar à Tela de Início" (o iOS só entrega push para o app instalado, iOS 16.4+). Ao entrar, `syncPush()` reassocia a inscrição do aparelho ao usuário logado. O service worker (`public/sw.js`) mostra o aviso no evento `push`, coloca a bolinha no ícone do app (`setAppBadge`, limpa ao abrir o sininho) e, ao tocar no aviso, abre/traz o app direto na dívida compartilhada (ou nas dívidas da pessoa) — via `?tela=dividas&divida=…|pessoa=…` ou mensagem `fos-open` — e recarrega as dívidas
- `InstallButton` (cabeçalho, 📲) e `InstallBanner` (topo do Dashboard no celular, some ao fechar — `localStorage.fos-install-dismissed`), em `components/InstallApp.jsx`
- `index.html`: `<link rel="manifest">`, `mobile-web-app-capable`, metatags Apple e `viewport-fit=cover`

**Layout no celular (< 768px):**
- `BottomNav` — barra inferior fixa com Início, Dívidas, Planejar, Arquivo e "Mais" (abre o menu lateral)
- Áreas seguras (`env(safe-area-inset-*)`) no cabeçalho, menu lateral, barra inferior, toast e botão do assistente — o conteúdo não fica sob o entalhe/barra do sistema no app instalado
- Modais (`.modal-overlay` / `.modal-card`) viram folha presa embaixo, com a largura toda
- Campos com fonte de 16px (evita o zoom automático do iPhone) — regra global em `index.html`, vale também na tela de login; o viewport usa `maximum-scale=1` e o `body` não rola na horizontal
- Ações da dívida: "Pagar parcela" na largura toda; abaixo, Editar | Compartilhar e Negociar | Quitar | 🗑 em grade alinhada
- Botão "Adicionar dívida" vira "+ Nova" no celular e ocupa o resto da linha ao lado de Lista / Por pessoa (classes `lbl-full` / `lbl-short`)
- Auditoria: descrições e e-mails longos quebram de linha (`overflow-wrap:anywhere`) sem empurrar o selo para fora do card
- Ações das dívidas (`.debt-actions`) com botões de 40px de altura; "Pagar parcela" na largura toda
- Filtros (`.filter-bar`) e "Para quem" (`.chips-scroll`) em uma linha com rolagem lateral; cabeçalho da tela (`.page-head`) empilhado
- Cards de números (`.grid-stat`) em 2 colunas até 480px
- Botão do assistente acima da barra inferior; modais ficam acima dele

### Base de interface (`src/components/ui/`)

Componentes reaproveitáveis — use-os em vez de estilos soltos em `<button>`/modais novos:

| Componente | Uso |
|---|---|
| `Icon` | Ícones SVG por nome (`dashboard`, `debts`, `plan`, `users`, `trash`, `edit`, `money`, `check`, `alert`, …). Também usado no menu (`MENU[].icon` em `constants.js`) |
| `Button` | Variantes `primary`, `success`, `danger`, `secondary`, `ghost` e tons suaves `softDanger`/`softSuccess`/`softWarning`/`softInfo`; tamanhos `sm`/`md`/`lg`; `icon`; `loading` (mostra spinner e bloqueia novo clique); `full` |
| `IconButton` | Botão só com ícone (exige `label` para acessibilidade) |
| `Modal` | Janela padrão: título, subtítulo, ícone (`tone` para cor), rodapé; fecha com **Esc** ou clique fora; trava a rolagem da página e foca o primeiro campo. No celular vira folha presa embaixo. Abre via portal no `<body>` (nada do lugar onde é usado, como o cabeçalho com desfoque, pode cortá-la); a fonte do app fica no `body` (`index.html`) para valer também aí |
| `ConfirmProvider` / `useConfirm()` | Confirmação do próprio app no lugar do `window.confirm`: `if (await confirm({ title, message, confirmLabel, danger:true })) …` |

**Comportamentos de usabilidade:**
- Botões de salvar/pagar/compartilhar ficam em "Salvando…/Registrando…" e não aceitam segundo clique (evita pagar a mesma parcela duas vezes)
- Excluir dívida (Dívidas e Arquivo), remover/sair de compartilhamento e **"Quitar"** pedem confirmação. Quitar avisa que as parcelas restantes não são registradas como pagas
- Falha ao carregar os dados (servidor fora, sem internet) mostra tela com **Tentar novamente** em vez de deslogar
- Mensagens de erro ficam 6 s na tela (sucesso: 3,2 s); foco visível para navegação por teclado; animações reduzidas se o sistema pedir (`prefers-reduced-motion`)

**Desempenho:** as telas são carregadas sob demanda (`React.lazy` em `App.jsx`) e as bibliotecas ficam em arquivos separados (`vite.config.js` → `manualChunks`): `react`, `charts` (Recharts) e `excel` (write-excel-file). A tela de login baixa ~58 kB (gzip) em vez de ~217 kB; gráficos só são baixados ao abrir uma tela com gráfico e o Excel só em Relatórios.

### Componentes Compartilhados

| Componente | Descrição |
|---|---|
| `StatCard` | Card com ícone (nome do `Icon` ou emoji) em selo colorido, rótulo, valor principal e subtexto |
| `Badge` | Tag colorida para status e categorias |
| `SectionTitle` | Cabeçalho de seção com título e subtítulo |
| `ChartCard` | Container responsivo para gráficos Recharts, com ícone no título e mensagem `empty` quando não há dados |
| `CategoryBreakdown` | Card "Parcelas por categoria" do Dashboard: total mensal em destaque e barras horizontais ordenadas por categoria, com valor, % e nº de dívidas sempre visíveis; passar o mouse destaca a linha. Paleta categórica validada (daltonismo/contraste) com versão clara e escura, sem vermelho/verde de status; acima de 6 categorias as menores viram "Outras" |
| `BrandLogo` | Logo do FinanceOS (variantes texto e ícone) |
| `Toast` | Notificações de sucesso/erro/info temporárias |
| `Sidebar` | Navegação lateral com menu e toggle de tema |
| `PaymentHistory` | Lista expansível com data/horário, valor e quem pagou cada parcela de uma dívida (usa `GET /api/debts/:id/payments`) |
| `EmailAutocomplete` | Campo de e-mail que sugere usuários cadastrados a partir de 3 caracteres (debounce de 250 ms, navegação por setas/Enter; usa `GET /api/shares/users`) |

### Modais

| Modal | Função |
|---|---|
| `AddDebtModal` | Formulário para criar ou editar dívida |
| `PayModal` | Confirmação de pagamento de parcela |
| `ShareModal` | Dois modos: dívida única (`debt`) ou todas as dívidas de uma pessoa (`person`). Compartilha por e-mail (com `EmailAutocomplete`), lista quem tem acesso — indicando se é "Somente esta dívida" ou "Todas as dívidas de X" — e permite remover acesso ou sair |
| `SalaryModal` | Atualização de salário e reserva de emergência |
| `PDFPreview` | Visualização e exportação do relatório PDF |

---

## 7. Autenticação e Segurança

### Fluxo de Autenticação

```
1. POST /api/auth/login → { email, password }
2. Backend chama Supabase Auth signInWithPassword()
3. Supabase valida credenciais e retorna session.access_token (JWT)
4. Backend retorna { token, user } para o frontend
5. Frontend salva token em localStorage (chave: fos-token)
6. Todas as requisições seguintes incluem: Authorization: Bearer <token>
7. Middleware auth.js valida token antes de processar cada rota
8. Supabase.auth.getUser(token) confirma validade e retorna user_id
9. user_id é injetado nas queries para filtrar dados do usuário
```

### Camadas de Segurança

| Camada | Mecanismo | Proteção |
|---|---|---|
| **Transporte** | HTTPS (Supabase) | Criptografia em trânsito |
| **Autenticação** | JWT com expiração | Tokens temporários |
| **Autorização API** | Middleware obrigatório | Toda rota protegida |
| **Banco de Dados** | RLS `auth.uid() = user_id` | Isolamento total entre usuários |
| **Serviço** | Service Role Key no backend | Controle server-side, nunca exposta ao browser |

### Armazenamento Local

**Sessão por aba** (`src/lib/session.js`): o login de cada aba fica no `sessionStorage`, então é possível ter abas abertas com **usuários diferentes** ao mesmo tempo. O `localStorage` guarda só o último login, que uma aba nova (ou o app reaberto) adota ao abrir e depois mantém. Sair (`clearSession`) desconecta apenas a aba atual — o último login só é apagado se for o mesmo usuário dessa aba.

| Chave | Onde | Conteúdo | Uso |
|---|---|---|---|
| `fos-token` | `sessionStorage` (aba) + `localStorage` (último login) | JWT de autenticação | Enviado em toda requisição da aba |
| `fos-email` | `sessionStorage` (aba) + `localStorage` (último login) | E-mail do usuário logado | Exibição na interface |
| `fos-install-dismissed` | `localStorage` | `1` | Aviso "Instale o FinanceOS" fechado |

| Chave | Conteúdo | Uso |
|---|---|---|
| `fos-dark` | `0` ou `1` | Preferência de tema |
| `fos-cats` | Array JSON | Categorias customizadas de dívidas |
| `fos-fors` | Array JSON | Titulares customizados de dívidas |

---

## 8. Funcionalidades Detalhadas

### Gestão de Parcelas

Cada dívida possui controle preciso de parcelas:

```
ti  (total installments)  = Total de parcelas contratadas
paid (paid)               = Parcelas já pagas
rem  (remaining)          = Parcelas restantes = ti - paid
total                     = Valor restante = rem × monthly

Ao registrar um pagamento (POST /api/debts/:id/pay, calculado no servidor):
  paid  += 1
  rem   -= 1
  total -= monthly
  Se rem == 0: status → "paid" (dívida sai da Gestão de Dívidas e vai para o Arquivo)

  Além disso, é criado um registro em debt_payments:
    installment_number = paid (após o incremento)
    amount              = monthly
    paid_at              = data/horário exatos do servidor no momento do pagamento

  Esse histórico é imutável e consultável a qualquer momento (componente PaymentHistory),
  mesmo que a dívida seja depois reaberta, editada ou volte a ficar em aberto.
```

### Cálculo de Comprometimento de Renda

```
comprometimento (%) = (Σ monthly de dívidas ativas / salary) × 100

Referências:
  < 20%  → Saudável (verde)
  20-30% → Atenção (amarelo)
  > 30%  → Crítico (vermelho)
```

### Score de Risco Financeiro

```
score = base 0-100

Fatores considerados:
  + comprometimento de renda (peso maior)
  + dívidas com status "overdue" (peso alto)
  + dívidas com status "urgent"
  + dívidas com prioridade "Alta"

Score 0-30:   Baixo risco  (verde)
Score 31-60:  Risco médio  (amarelo)
Score 61-100: Alto risco   (vermelho)
```

### Estratégias de Quitação (Planejamento)

**Snowball (Bola de Neve)**
- Ordena dívidas do menor para o maior saldo devedor
- Quita as menores primeiro para gerar motivação psicológica
- Libera parcelas que são redirecionadas para a próxima dívida

**Avalanche**
- Ordena dívidas da maior para a menor parcela mensal
- Prioriza quitar o que "pesa mais" no orçamento mensal
- Matematicamente mais eficiente em reduzir custo total

### Exportação Excel (3 abas)

```
Aba 1 — Dívidas Detalhadas
  Credor | Categoria | Titular | Parcela | Total Pago | Restante | Vencimento | Status | Prioridade

Aba 2 — Resumo
  Total de dívidas | Soma mensal | Soma total | Por status | Por categoria

Aba 3 — Histórico Mensal
  Mês/Ano | Parcelas pagas | Valor quitado
```

---

## 9. Estrutura de Diretórios

```
c:\Projetos\financeiro\
│
├── vercel.json                       # Config do projeto único: builds (backend + frontend) e routes
├── backend/                          # Servidor API Express.js
│   ├── app.js                        # Instância Express — middlewares e rotas (sem listen)
│   ├── server.js                     # Entry point local — importa app.js e chama app.listen()
│   ├── api/
│   │   └── index.js                  # Entry point serverless — exporta app.js para a Vercel
│   ├── package.json                  # Dependências e scripts do backend
│   ├── .env                          # Variáveis de ambiente (não versionar!)
│   ├── .env.example                  # Modelo das variáveis de ambiente necessárias
│   ├── middleware/
│   │   └── auth.js                   # Valida JWT em toda requisição protegida
│   ├── lib/
│   │   ├── access.js                 # Regras de acesso a dívidas compartilhadas (getAccess, receivedDebts)
│   │   └── notify.js                 # notify(): notificação no app + push + e-mail para quem recebe um compartilhamento
│   └── routes/
│       ├── auth.js                   # POST /login, POST /register
│       ├── debts.js                  # GET/POST/PUT/DELETE /debts, POST /debts/:id/pay, GET /debts/:id/payments + compartilhamento por dívida
│       ├── shares.js                 # /shares/users (autocomplete) e /shares/people (compartilhar por pessoa)
│       ├── notifications.js          # GET /notifications, POST /notifications/read
│       ├── push.js                   # GET /push/key, POST /push/subscribe, POST /push/unsubscribe
│       ├── settings.js               # GET/PUT /settings
│       ├── audit.js                  # GET /audit
│       └── email.js                  # POST /email/send-report — envio de relatório por e-mail (SMTP)
│
├── frontend/                         # SPA React + Vite
│   ├── index.html                    # HTML shell
│   ├── vite.config.js                # Proxy /api → :3001 em dev
│   ├── package.json                  # Dependências e scripts do frontend
│   ├── .env.example                  # Modelo da variável VITE_API_URL (URL do backend em produção)
│   └── src/
│       ├── main.jsx                  # Monta o React no DOM
│       ├── App.jsx                   # Componente raiz — estado global, roteamento
│       ├── constants.js              # Temas, cores, formatadores, itens de menu
│       ├── lib/
│       │   ├── api.js                # Cliente HTTP — fetch wrapper com auth header
│       │   ├── install.js            # PWA: registro do service worker e hook useInstall()
│       │   └── update.js             # Atualização automática (version.json, pré-download, troca ao voltar ao app)
│       ├── components/
│       │   ├── ui/                   # Base de interface: Icon, Button, Modal, Confirm
│       │   ├── Dashboard.jsx         # Tela: visão geral financeira
│       │   ├── Dividas.jsx           # Tela: gestão de dívidas
│       │   ├── Planejamento.jsx      # Tela: simulador de quitação
│       │   ├── Inteligencia.jsx      # Tela: score e recomendações
│       │   ├── Relatorios.jsx        # Tela: relatórios e exportação
│       │   ├── Arquivo.jsx           # Tela: consulta de dívidas quitadas
│       │   ├── Auditoria.jsx         # Tela: log de auditoria
│       │   ├── AuthScreen.jsx        # Tela: login e cadastro
│       │   ├── Sidebar.jsx           # Navegação lateral
│       │   ├── Toast.jsx             # Notificações temporárias
│       │   ├── shared/               # Componentes reutilizáveis
│       │   │   ├── Badge.jsx
│       │   │   ├── StatCard.jsx
│       │   │   ├── SectionTitle.jsx
│       │   │   ├── CategoryBreakdown.jsx
│       │   │   ├── ChartCard.jsx
│       │   │   ├── BrandLogo.jsx
│       │   │   └── PaymentHistory.jsx
│       │   └── modals/               # Diálogos modais
│       │       ├── AddDebtModal.jsx
│       │       ├── PayModal.jsx
│       │       ├── SalaryModal.jsx
│       │       └── PDFPreview.jsx
│       └── public/                   # Assets estáticos
│
└── supabase/                         # Migrações do banco de dados
    ├── schema.sql                    # Tabela debts + RLS
    ├── migration_audit.sql           # Tabelas audit_log e user_settings
    ├── migration_effective_date.sql  # Coluna effective_date em user_settings
    ├── migration_debt_payments.sql   # Tabela debt_payments + RLS (histórico de pagamentos)
    ├── migration_debt_shares.sql     # Compartilhamento de dívidas + autor das alterações
    ├── migration_person_shares.sql   # Compartilhamento por pessoa + busca de e-mails
    ├── migration_notifications.sql   # Notificações no app (sininho)
    └── migration_push.sql            # Aparelhos inscritos para avisos push
```

---

## 10. Configuração e Execução

### Pré-requisitos

- Node.js 18+
- npm 9+
- Conta no [Supabase](https://supabase.com) com projeto criado

### 1. Configurar o Banco de Dados

No Supabase SQL Editor, execute os scripts na ordem:

```sql
-- 1. Schema principal
supabase/schema.sql

-- 2. Tabelas de auditoria e configurações
supabase/migration_audit.sql

-- 3. Coluna de data de vigência
supabase/migration_effective_date.sql

-- 4. Histórico de pagamentos de parcelas
supabase/migration_debt_payments.sql

-- 5. Compartilhamento de dívidas e registro do autor de cada alteração
supabase/migration_debt_shares.sql

-- 6. Compartilhamento por pessoa ("Para quem") e autocomplete de e-mails
supabase/migration_person_shares.sql

-- 7. Notificações no app (sininho)
supabase/migration_notifications.sql

-- 8. Avisos push no celular
supabase/migration_push.sql
```

### 2. Configurar o Backend

```bash
cd backend
npm install
```

Crie o arquivo `.env` (ver seção 11).

```bash
npm run dev    # Inicia com auto-reload em localhost:3001
# ou
npm start      # Produção
```

### 3. Configurar o Frontend

```bash
cd frontend
npm install
npm run dev    # Dev server em localhost:5173 com proxy para :3001
```

### 4. Acessar o Sistema

- **Desenvolvimento**: http://localhost:5173
- **Backend direto**: http://localhost:3001/api/health

### Scripts Disponíveis

| Pasta | Comando | Ação |
|---|---|---|
| `backend` | `npm run dev` | Inicia com Node.js --watch (auto-reload) |
| `backend` | `npm start` | Inicia sem auto-reload |
| `frontend` | `npm run dev` | Dev server Vite na porta 5173 |
| `frontend` | `npm run build` | Build de produção em `dist/` |
| `frontend` | `npm run preview` | Preview do build de produção |

---

## 11. Variáveis de Ambiente

Arquivo `backend/.env`:

```env
# Porta do servidor Express
PORT=3001

# URL do projeto Supabase
SUPABASE_URL=https://<seu-projeto>.supabase.co

# Chave de serviço do Supabase (nunca expor ao browser!)
SUPABASE_SERVICE_ROLE_KEY=eyJhbGci...

# Origem permitida pelo CORS (endereço do frontend)
CORS_ORIGIN=http://localhost:5173

# Endereço do app usado no botão dos e-mails de notificação (opcional — sem ele usa a origem da requisição)
APP_URL=https://seu-app.vercel.app

# Notificações push — gere com: npx web-push generate-vapid-keys
# (a chave privada é secreta; configure as três também no painel da Vercel)
VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT=mailto:seu-email@exemplo.com
```

> **Segurança**: O arquivo `.env` não deve ser versionado. A `SUPABASE_SERVICE_ROLE_KEY` concede acesso total ao banco e deve permanecer exclusivamente no backend.

Arquivo `frontend/.env`:

```env
# URL absoluta do backend em produção (ex: https://financeos-backend.vercel.app/api)
# Em desenvolvimento pode ficar vazio — o proxy do Vite cuida de /api.
VITE_API_URL=
```

---

## 12. Banco de Dados — Migrations

### `schema.sql` — Schema Principal

```sql
-- Extensão para UUIDs
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Tabela de dívidas com RLS
CREATE TABLE debts (
  id uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  creditor text NOT NULL,
  cat text DEFAULT 'Outros',
  for_ text DEFAULT 'Minha',
  monthly numeric DEFAULT 0,
  ti integer DEFAULT 0,
  paid integer DEFAULT 0,
  rem integer DEFAULT 0,
  total numeric DEFAULT 0,
  due integer,
  status text DEFAULT 'active',
  priority text DEFAULT 'Média',
  note text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX debts_user_id_idx ON debts (user_id);

ALTER TABLE debts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users access own debts" ON debts
  FOR ALL USING (auth.uid() = user_id);
```

### `migration_audit.sql` — Auditoria e Configurações

```sql
-- Configurações financeiras do usuário
CREATE TABLE user_settings (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id),
  salary numeric DEFAULT 0,
  cash_balance numeric DEFAULT 0,
  updated_at timestamptz DEFAULT now()
);

-- Log de auditoria imutável
CREATE TABLE audit_log (
  id uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  action text NOT NULL,
  entity text NOT NULL,
  entity_id uuid,
  description text NOT NULL,
  old_value jsonb,
  new_value jsonb,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX audit_log_user_id_idx ON audit_log (user_id);
CREATE INDEX audit_log_created_at_idx ON audit_log (created_at DESC);
```

### `migration_effective_date.sql` — Data de Vigência

```sql
-- Adiciona data de vigência do salário
ALTER TABLE user_settings
ADD COLUMN IF NOT EXISTS effective_date date;
```

### `migration_debt_payments.sql` — Histórico de Pagamentos

```sql
-- Histórico imutável de cada parcela paga (data e horário exatos)
CREATE TABLE debt_payments (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  debt_id uuid NOT NULL REFERENCES debts(id) ON DELETE CASCADE,
  installment_number integer NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  paid_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE debt_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_own_debt_payments" ON debt_payments
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX debt_payments_debt_id_idx ON debt_payments (debt_id);
CREATE INDEX debt_payments_user_id_idx ON debt_payments (user_id);
```

### `migration_debt_shares.sql` — Compartilhamento de Dívidas

Cria a tabela `debt_shares` (com RLS e índices), a política `shared_users_read_debts` em `debts`, as colunas de autoria (`debts.updated_by_email`, `debts.updated_at`, `debt_payments.paid_by_email`, `audit_log.actor_email`), o índice `audit_log_entity_id_idx` e a função `find_user_by_email` (restrita à `service_role`).

### `migration_person_shares.sql` — Compartilhamento por Pessoa

Cria a tabela `person_shares` (RLS, índices), a política `person_shared_users_read_debts` em `debts`, o índice `debts_user_for_idx` e a função `search_users_by_email` (restrita à `service_role`) usada no autocomplete.

### `migration_notifications.sql` — Notificações

Cria a tabela `notifications` (RLS `notifications_own`, índice `notifications_user_created_idx`). Sem ela, o sininho apenas fica vazio e o compartilhamento continua funcionando.

### `migration_push.sql` — Avisos push

Cria a tabela `push_subscriptions` (RLS sem políticas — só `service_role`; índice `push_subscriptions_user_idx`).

---

## 13. Deploy no Vercel

O projeto é publicado como **um único projeto Vercel**, com Root Directory na raiz do repositório. O arquivo `vercel.json` (raiz) usa a configuração `builds`/`routes` para combinar o build estático do frontend com a função serverless do backend num só domínio:

```json
{
  "builds": [
    { "src": "backend/api/index.js", "use": "@vercel/node" },
    { "src": "frontend/package.json", "use": "@vercel/static-build", "config": { "distDir": "dist" } }
  ],
  "routes": [
    { "src": "/api/(.*)", "dest": "/backend/api/index.js" },
    { "src": "/(.*)", "dest": "/frontend/$1" }
  ]
}
```

- `backend/app.js` contém a instância Express (middlewares, rotas); `backend/server.js` a usa localmente com `app.listen()`.
- `backend/api/index.js` reexporta `app.js` como função serverless — é o entry point que a Vercel invoca via `@vercel/node`, que resolve as dependências a partir de `backend/package.json`.
- `frontend/package.json` é buildado via `@vercel/static-build` (roda `npm run build`, publica `frontend/dist`).
- Toda requisição a `/api/*` é roteada para a função do backend; todo o restante serve os arquivos estáticos do frontend — logo frontend e backend ficam no mesmo domínio (same-origin), e `VITE_API_URL` pode ficar vazio (usa o padrão relativo `/api`).
- Variáveis de ambiente a configurar no painel da Vercel (um único projeto): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CORS_ORIGIN`, `SMTP_*`.

---

## Paleta de Cores

| Cor | Hex | Uso |
|---|---|---|
| Indigo (Primary) | `#6366F1` | Elementos primários, navegação |
| Emerald (Success) | `#10B981` | Status pago, saldo positivo |
| Amber (Warning) | `#F59E0B` | Alertas, urgência |
| Red (Danger) | `#EF4444` | Erros, dívidas em atraso |
| Cyan (Accent) | `#0EA5E9` | Destaques secundários, gráficos |

---

*Documentação gerada em 27/05/2026 — FinanceOS v1.0*
