# Arquitetura SOLID — Redesign do Projeto Mustache

**Data:** 2026-04-28
**Status:** Aprovado

---

## Contexto

O projeto é um app de to-do com tarefas aninhadas infinitamente. Atualmente roda em Cloudflare Workers com Hono + Mustache + HTMX + Alpine.js, com todo o código concentrado em 3 arquivos (`index.ts`, `src/db.ts`, `src/templates.ts`). O arquivo de templates tem 490 linhas misturando CSS, HTML e lógica de renderização.

O objetivo é reorganizar para uma arquitetura escalável que suporte a adição futura de auth, users e passkeys, com componentes de template reutilizáveis, sistema de layout/tema consistente, e HTMX fazendo swaps parciais por rota.

**Mudanças de plataforma incluídas neste redesign:**

- Cloudflare Workers → Vercel + Bun
- D1 → libSQL (Turso em produção, arquivo `.db` local em desenvolvimento)

---

## Abordagem escolhida: Feature Modules

Organização por domínio funcional. Cada feature vive numa pasta com suas próprias rotas, serviço, repositório, templates e tipos. Preparado para receber `auth/`, `users/`, `projects/` sem tocar no código existente.

---

## 1. Estrutura de Pastas

```
mustache/
├── src/
│   ├── core/
│   │   ├── db/
│   │   │   ├── client.ts          ← cria e exporta o cliente libSQL
│   │   │   ├── context.ts         ← interface AppContext { db, kv?, cache? }
│   │   │   └── migrate.ts         ← roda migrations ao iniciar
│   │   ├── layout/
│   │   │   ├── shell.mustache     ← HTML outer shell (head, sidebar, main wrapper)
│   │   │   ├── theme.css          ← CSS custom properties (tokens de design)
│   │   │   ├── app.css            ← estilos de componentes e layout
│   │   │   └── layout.ts          ← função renderPage(template, data, pageTitle)
│   │   └── middleware/
│   │       └── error.ts           ← handler de erro global
│   ├── features/
│   │   └── tasks/
│   │       ├── routes.ts          ← handlers Hono das rotas /tasks/*
│   │       ├── service.ts         ← lógica de negócio
│   │       ├── repository.ts      ← queries SQL (só fala com libSQL)
│   │       ├── types.ts           ← interfaces Task, TaskView, listId helper
│   │       └── templates/
│   │           ├── page.mustache        ← conteúdo da página (sem shell)
│   │           ├── task-list.mustache   ← <ul> com lista de tarefas
│   │           └── task-item.mustache   ← <li> recursivo com partials
│   └── shared/
│       ├── components/
│       │   ├── button.mustache
│       │   ├── form-input.mustache
│       │   ├── progress-bar.mustache
│       │   └── inline-form.mustache
│       └── render.ts              ← funções renderFragment e renderPage
├── migrations/
│   └── 0001_schema.sql
├── index.ts                       ← entry point: wiring de DI e registro de features
├── .env.local                     ← DATABASE_URL=file:local.db (não vai pro git)
├── .gitignore                     ← inclui *.db e .env.local
└── vercel.json                    ← configura runtime Bun
```

### Fluxo de dependência (sem ciclos)

```
routes → service → repository → core/db/client
routes → shared/render
shared/render ← templates (importados estaticamente)
core/layout ← shell.mustache, theme.css
```

---

## 2. Infraestrutura

### Runtime e servidor

- Vercel com runtime Bun — sem adapter, sem `@hono/node-server`
- `index.ts` exporta `export default app` — Vercel detecta automaticamente
- Desenvolvimento local: `bun --hot index.ts`
- Remover: `wrangler.jsonc`, `worker-configuration.d.ts`, dependência `wrangler`

### Banco de dados

- **Produção:** Turso (libSQL remoto) — `DATABASE_URL` + `DATABASE_AUTH_TOKEN` em env vars no Vercel
- **Local:** `DATABASE_URL=file:local.db` no `.env.local` — Bun carrega automaticamente
- **Cliente:** `@libsql/client` — `src/core/db/client.ts` lê env vars e retorna o cliente correto
- **Migrations:** script `bun run migrate` executado antes do deploy

### Templates Mustache — import estático

Templates são importados como strings via `import` estático do Bun. O bundler inlina o conteúdo do arquivo diretamente no bundle em build time — zero I/O em runtime, zero latência por request.

```ts
import taskItem from "../features/tasks/templates/task-item.mustache" with { type: "text" };
```

Ver `docs/RECORD-OF-TECHNICAL-DECISIONS.md` para a decisão técnica detalhada.

### Dependências

| Ação      | Pacote           |
| --------- | ---------------- |
| Adicionar | `@libsql/client` |
| Remover   | `wrangler`       |

---

## 3. Sistema de Layout e Tema

### Shell (`src/core/layout/shell.mustache`)

Único lugar com `<html>`, `<head>`, sidebar e wrapper do `<main>`. Toda rota full-page passa por ele. Rotas HTMX de fragmento nunca chamam o shell.

```mustache
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <title>{{page_title}} — Tarefas</title>
  <link rel="stylesheet" href="/theme.css">
  <link rel="stylesheet" href="/app.css">
</head>
<body>
  <div class="app">
    <aside class="sidebar">{{> sidebar}}</aside>
    <main class="main">
      <div class="main-header"><h1>{{page_title}}</h1></div>
      <div class="main-body">{{{content}}}</div>
    </main>
  </div>
</body>
</html>
```

### Tema (`src/core/layout/theme.css`)

CSS custom properties — fonte única de verdade. Componentes usam variáveis, nunca valores hardcoded.

```css
:root {
  --color-primary: #3b82f6;
  --color-primary-hover: #2563eb;
  --color-bg: #fff;
  --color-surface: #f8fafc;
  --color-border: #e2e8f0;
  --color-text: #0f172a;
  --color-muted: #64748b;
  --color-danger: #ef4444;
  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 10px;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
}
```

### Componentes compartilhados (`src/shared/components/`)

Partials Mustache reutilizáveis por qualquer feature via `{{> component_name}}`.

| Arquivo                 | O que renderiza                    |
| ----------------------- | ---------------------------------- |
| `button.mustache`       | btn-primary, btn-ghost, btn-icon   |
| `form-input.mustache`   | input com label e placeholder      |
| `progress-bar.mustache` | barra de progresso Alpine          |
| `inline-form.mustache`  | formulário de criação de subtarefa |

### Funções de render (`src/shared/render.ts`)

```ts
// Retorna fragmento HTML puro — para respostas HTMX
export function renderFragment(
  template: string,
  data: object,
  partials?: Record<string, string>,
): string;

// Retorna página completa com shell — para navegação full-page
export function renderPage(
  template: string,
  data: object,
  pageTitle: string,
  partials?: Record<string, string>,
): string;
```

---

## 4. Camadas da Feature `tasks`

### Tipos (`types.ts`)

```ts
export interface Task {
  id: number;
  parent_id: number | null;
  title: string;
  description: string;
  done: boolean;
  created_at: string;
}

export interface TaskView extends Task {
  children: TaskView[];
  children_count: number;
  done_children: number;
  done_class: string;
  done_js: string;
  parent_list_id: string;
  parent_id_str: string;
}

export const listId = (parentId: number | null): string =>
  parentId === null ? "task-list-root" : `task-children-${parentId}`;
```

### Repositório (`repository.ts`)

Única camada que conhece SQL. Recebe e retorna `Task` puro.

```ts
export interface TaskRepository {
  findByParentId(parentId: number | null): Promise<Task[]>;
  findById(id: number): Promise<Task | null>;
  insert(title: string, description: string, parentId: number | null): Promise<void>;
  toggleDone(id: number): Promise<void>;
  deleteWithDescendants(id: number): Promise<void>;
}
```

### Serviço (`service.ts`)

Lógica de negócio: monta `TaskView`, gerencia children recursivos. Não sabe nada de SQL nem HTTP.

```ts
export interface TaskService {
  getTree(parentId?: number | null): Promise<TaskView[]>;
  getById(id: number): Promise<Task | null>;
  create(title: string, description: string, parentId: number | null): Promise<void>;
  toggle(id: number): Promise<void>;
  remove(id: number): Promise<void>;
}
```

### Rotas (`routes.ts`)

Recebe request, chama service, chama render, retorna response. Sem SQL, sem lógica de negócio.

```ts
export function registerTaskRoutes(app: Hono, service: TaskService): void;
```

### Wiring em `index.ts`

```ts
const ctx: AppContext = { db };
const repo = createTaskRepository(ctx);
const service = createTaskService(repo);
registerTaskRoutes(app, service);

export default app;
```

O `AppContext` cresce quando novos stores forem adicionados (KV, cache) sem quebrar assinaturas existentes.

---

## 5. Fluxo HTMX e Convenção de IDs

### Convenção de IDs swappáveis

| Elemento              | ID                   |
| --------------------- | -------------------- |
| Lista raiz            | `task-list-root`     |
| Lista filha de task N | `task-children-{id}` |
| Item individual       | `task-{id}`          |

Novas features seguem o mesmo padrão com seu próprio prefixo (`project-list-root`, etc.).

### Mapa de rotas

| Método | Rota                | Retorna             | HTMX target                                | HTMX swap           |
| ------ | ------------------- | ------------------- | ------------------------------------------ | ------------------- |
| `GET`  | `/`                 | página completa     | —                                          | —                   |
| `POST` | `/tasks`            | `<ul>` da lista pai | `#task-list-root` ou `#task-children-{id}` | `outerHTML`         |
| `POST` | `/tasks/:id/toggle` | `200` vazio         | —                                          | — (Alpine gerencia) |
| `POST` | `/tasks/:id/delete` | `<ul>` da lista pai | `#task-list-root` ou `#task-children-{id}` | `outerHTML`         |

### Regra para novas features

- Rotas de navegação (`GET /login`, `GET /dashboard`) → `renderPage` (shell completo)
- Formulários e ações (`POST /login`, `POST /tasks`) → `renderFragment` (fragmento)
- O shell nunca é retornado por HTMX

---

## Decisões técnicas registradas

Ver `docs/RECORD-OF-TECHNICAL-DECISIONS.md` para detalhes sobre:

- Import estático de templates Mustache com Bun
- Escolha de libSQL/Turso sobre D1
- Migração de Cloudflare Workers para Vercel + Bun
