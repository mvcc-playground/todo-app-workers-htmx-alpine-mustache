# SOLID Architecture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reorganizar o projeto de 3 arquivos monolíticos para feature modules com SOLID, migrando de Cloudflare Workers/D1 para Vercel + Bun + libSQL.

**Architecture:** Feature modules com camadas `repository → service → routes`, shell único para layout, templates Mustache em arquivos separados importados estaticamente, CSS com custom properties como sistema de tema.

**Tech Stack:** Bun, Hono, Mustache, HTMX, Alpine.js, libSQL (`@libsql/client`), Vercel

---

## File Map

| Ação      | Arquivo                                           | Responsabilidade                         |
| --------- | ------------------------------------------------- | ---------------------------------------- |
| Criar     | `vercel.json`                                     | Runtime Bun no Vercel                    |
| Criar     | `.env.local`                                      | DATABASE_URL local (não vai pro git)     |
| Modificar | `package.json`                                    | Trocar wrangler por @libsql/client       |
| Modificar | `tsconfig.json`                                   | Remover referências a Workers            |
| Modificar | `.gitignore`                                      | Adicionar \*.db e .env.local             |
| Deletar   | `wrangler.jsonc`                                  | N/A                                      |
| Deletar   | `worker-configuration.d.ts`                       | N/A                                      |
| Criar     | `src/core/db/client.ts`                           | Cria cliente libSQL a partir de env vars |
| Criar     | `src/core/db/context.ts`                          | Interface AppContext                     |
| Criar     | `src/core/db/migrate.ts`                          | Executa migrations                       |
| Criar     | `src/core/layout/shell.mustache`                  | HTML outer shell                         |
| Criar     | `src/core/layout/sidebar.mustache`                | Sidebar partial reutilizável             |
| Criar     | `src/core/layout/theme.css`                       | CSS custom properties (tokens)           |
| Criar     | `src/core/layout/app.css`                         | Estilos de componentes e layout          |
| Criar     | `src/shared/render.ts`                            | renderFragment e renderPage              |
| Criar     | `src/shared/components/progress-bar.mustache`     | Barra de progresso Alpine                |
| Criar     | `src/shared/components/inline-form.mustache`      | Formulário de criação de subtarefa       |
| Criar     | `src/features/tasks/types.ts`                     | Interfaces Task, TaskView, helper listId |
| Criar     | `src/features/tasks/repository.ts`                | Queries SQL brutas                       |
| Criar     | `src/features/tasks/repository.test.ts`           | Testes do repositório                    |
| Criar     | `src/features/tasks/service.ts`                   | Lógica de negócio                        |
| Criar     | `src/features/tasks/service.test.ts`              | Testes do serviço                        |
| Criar     | `src/features/tasks/routes.ts`                    | Handlers Hono                            |
| Criar     | `src/features/tasks/templates/page.mustache`      | Conteúdo da página de tarefas            |
| Criar     | `src/features/tasks/templates/task-list.mustache` | `<ul>` de tarefas                        |
| Criar     | `src/features/tasks/templates/task-item.mustache` | `<li>` recursivo                         |
| Modificar | `index.ts`                                        | Wiring de DI, rotas CSS, export default  |
| Deletar   | `src/db.ts`                                       | Substituído pelas camadas novas          |
| Deletar   | `src/templates.ts`                                | Substituído pelos templates e render.ts  |
| Criar     | `docs/RECORD-OF-TECHNICAL-DECISIONS.md`           | Decisões técnicas em tabela              |

---

## Task 1: Project Setup

**Files:**

- Modify: `package.json`
- Modify: `tsconfig.json`
- Modify: `.gitignore`
- Create: `vercel.json`
- Create: `.env.local`
- Delete: `wrangler.jsonc`, `worker-configuration.d.ts`

- [ ] **Step 1: Instalar @libsql/client e remover wrangler**

```bash
bun add @libsql/client
bun remove wrangler
```

Expected: package.json updated, node_modules updated.

- [ ] **Step 2: Atualizar package.json — remover scripts de Workers, adicionar scripts de dev e migrate**

Substituir o bloco `"scripts"` em `package.json`:

```json
{
  "name": "mustache",
  "type": "module",
  "private": true,
  "scripts": {
    "dev": "bun --hot index.ts",
    "migrate": "bun src/core/db/migrate.ts"
  },
  "devDependencies": {
    "@types/bun": "latest",
    "@types/mustache": "^4.2.6"
  },
  "peerDependencies": {
    "typescript": "^5"
  },
  "dependencies": {
    "@libsql/client": "latest",
    "hono": "^4.12.15",
    "mustache": "^4.2.0"
  }
}
```

- [ ] **Step 3: Atualizar tsconfig.json — remover "module": "Preserve" e alinhar com Bun puro**

```json
{
  "compilerOptions": {
    "lib": ["ESNext"],
    "target": "ESNext",
    "module": "ESNext",
    "moduleDetection": "force",
    "allowJs": true,
    "types": ["bun-types"],

    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "noEmit": true,

    "strict": true,
    "skipLibCheck": true,
    "noFallthroughCasesInSwitch": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,

    "noUnusedLocals": false,
    "noUnusedParameters": false,
    "noPropertyAccessFromIndexSignature": false
  }
}
```

- [ ] **Step 4: Criar vercel.json**

```json
{
  "buildCommand": "bun install",
  "installCommand": "bun install"
}
```

- [ ] **Step 5: Criar .env.local**

```
DATABASE_URL=file:local.db
```

- [ ] **Step 6: Atualizar .gitignore**

Adicionar ao `.gitignore` existente (ou criar se não existir):

```
*.db
.env.local
```

- [ ] **Step 7: Deletar arquivos de Workers**

```bash
rm wrangler.jsonc worker-configuration.d.ts
```

- [ ] **Step 8: Commit**

```bash
git add package.json tsconfig.json vercel.json .gitignore .env.local
git rm wrangler.jsonc worker-configuration.d.ts
git commit -m "chore: migrate project setup from Workers to Vercel + Bun"
```

---

## Task 2: Core DB Layer

**Files:**

- Create: `src/core/db/context.ts`
- Create: `src/core/db/client.ts`
- Create: `src/core/db/migrate.ts`

- [ ] **Step 1: Criar src/core/db/context.ts**

```ts
import type { Client } from "@libsql/client";

export interface AppContext {
  db: Client;
}
```

- [ ] **Step 2: Criar src/core/db/client.ts**

```ts
import { createClient } from "@libsql/client";
import type { Client } from "@libsql/client";

export function createDbClient(): Client {
  const url = process.env["DATABASE_URL"];
  if (!url) throw new Error("DATABASE_URL is not set");

  const authToken = process.env["DATABASE_AUTH_TOKEN"];
  return createClient({ url, authToken });
}
```

- [ ] **Step 3: Criar src/core/db/migrate.ts**

```ts
import { createDbClient } from "./client";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parent_id INTEGER REFERENCES tasks(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  done INTEGER NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`;

async function migrate() {
  const db = createDbClient();
  await db.execute(SCHEMA);
  console.log("Migration complete.");
}

await migrate();
```

- [ ] **Step 4: Rodar migration local**

```bash
bun run migrate
```

Expected output:

```
Migration complete.
```

Expected: arquivo `local.db` criado na raiz do projeto.

- [ ] **Step 5: Commit**

```bash
git add src/core/db/
git commit -m "feat: add core db layer with libSQL client and migrations"
```

---

## Task 3: Task Types

**Files:**

- Create: `src/features/tasks/types.ts`

- [ ] **Step 1: Criar src/features/tasks/types.ts**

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

export function listId(parentId: number | null): string {
  return parentId === null ? "task-list-root" : `task-children-${parentId}`;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/features/tasks/types.ts
git commit -m "feat: add task types and listId helper"
```

---

## Task 4: Task Repository

**Files:**

- Create: `src/features/tasks/repository.ts`
- Create: `src/features/tasks/repository.test.ts`

- [ ] **Step 1: Escrever o teste que falha**

Criar `src/features/tasks/repository.test.ts`:

```ts
import { test, expect, beforeEach } from "bun:test";
import { createClient } from "@libsql/client";
import { createTaskRepository } from "./repository";
import type { AppContext } from "../../core/db/context";

const SCHEMA = `CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parent_id INTEGER REFERENCES tasks(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  done INTEGER NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);`;

let ctx: AppContext;

beforeEach(async () => {
  const db = createClient({ url: ":memory:" });
  await db.execute(SCHEMA);
  ctx = { db };
});

test("findByParentId returns empty list when no tasks", async () => {
  const repo = createTaskRepository(ctx);
  const tasks = await repo.findByParentId(null);
  expect(tasks).toEqual([]);
});

test("insert and findByParentId return inserted task", async () => {
  const repo = createTaskRepository(ctx);
  await repo.insert("Buy milk", "", null);
  const tasks = await repo.findByParentId(null);
  expect(tasks).toHaveLength(1);
  expect(tasks[0]?.title).toBe("Buy milk");
  expect(tasks[0]?.parent_id).toBeNull();
});

test("findById returns null when not found", async () => {
  const repo = createTaskRepository(ctx);
  const task = await repo.findById(999);
  expect(task).toBeNull();
});

test("findById returns task when found", async () => {
  const repo = createTaskRepository(ctx);
  await repo.insert("Buy milk", "from the store", null);
  const tasks = await repo.findByParentId(null);
  const id = tasks[0]!.id;
  const task = await repo.findById(id);
  expect(task?.title).toBe("Buy milk");
  expect(task?.description).toBe("from the store");
});

test("toggleDone flips done state", async () => {
  const repo = createTaskRepository(ctx);
  await repo.insert("Buy milk", "", null);
  const [task] = await repo.findByParentId(null);
  expect(task!.done).toBe(false);

  await repo.toggleDone(task!.id);
  const [toggled] = await repo.findByParentId(null);
  expect(toggled!.done).toBe(true);

  await repo.toggleDone(task!.id);
  const [toggledBack] = await repo.findByParentId(null);
  expect(toggledBack!.done).toBe(false);
});

test("deleteWithDescendants removes task and all children", async () => {
  const repo = createTaskRepository(ctx);
  await repo.insert("Parent", "", null);
  const [parent] = await repo.findByParentId(null);
  await repo.insert("Child", "", parent!.id);
  await repo.insert("Child 2", "", parent!.id);

  await repo.deleteWithDescendants(parent!.id);
  const remaining = await repo.findByParentId(null);
  expect(remaining).toHaveLength(0);

  const children = await repo.findByParentId(parent!.id);
  expect(children).toHaveLength(0);
});
```

- [ ] **Step 2: Rodar testes para confirmar que falham**

```bash
bun test src/features/tasks/repository.test.ts
```

Expected: FAIL — `Cannot find module './repository'`

- [ ] **Step 3: Criar src/features/tasks/repository.ts**

```ts
import type { AppContext } from "../../core/db/context";
import type { Task } from "./types";

export interface TaskRepository {
  findByParentId(parentId: number | null): Promise<Task[]>;
  findById(id: number): Promise<Task | null>;
  insert(title: string, description: string, parentId: number | null): Promise<void>;
  toggleDone(id: number): Promise<void>;
  deleteWithDescendants(id: number): Promise<void>;
}

export function createTaskRepository(ctx: AppContext): TaskRepository {
  const { db } = ctx;

  return {
    async findByParentId(parentId) {
      const result = await db.execute({
        sql: "SELECT * FROM tasks WHERE parent_id IS ? ORDER BY created_at ASC",
        args: [parentId],
      });
      return result.rows.map((row) => ({
        id: row["id"] as number,
        parent_id: row["parent_id"] as number | null,
        title: row["title"] as string,
        description: row["description"] as string,
        done: Boolean(row["done"]),
        created_at: row["created_at"] as string,
      }));
    },

    async findById(id) {
      const result = await db.execute({
        sql: "SELECT * FROM tasks WHERE id = ?",
        args: [id],
      });
      const row = result.rows[0];
      if (!row) return null;
      return {
        id: row["id"] as number,
        parent_id: row["parent_id"] as number | null,
        title: row["title"] as string,
        description: row["description"] as string,
        done: Boolean(row["done"]),
        created_at: row["created_at"] as string,
      };
    },

    async insert(title, description, parentId) {
      await db.execute({
        sql: "INSERT INTO tasks (title, description, parent_id) VALUES (?, ?, ?)",
        args: [title, description, parentId],
      });
    },

    async toggleDone(id) {
      await db.execute({
        sql: "UPDATE tasks SET done = CASE WHEN done = 0 THEN 1 ELSE 0 END WHERE id = ?",
        args: [id],
      });
    },

    async deleteWithDescendants(id) {
      await db.execute({
        sql: `WITH RECURSIVE tree(id) AS (
          SELECT ?
          UNION ALL
          SELECT t.id FROM tasks t JOIN tree ON t.parent_id = tree.id
        )
        DELETE FROM tasks WHERE id IN (SELECT id FROM tree)`,
        args: [id],
      });
    },
  };
}
```

- [ ] **Step 4: Rodar testes para confirmar que passam**

```bash
bun test src/features/tasks/repository.test.ts
```

Expected: 6 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/features/tasks/repository.ts src/features/tasks/repository.test.ts
git commit -m "feat: add task repository with libSQL"
```

---

## Task 5: Task Service

**Files:**

- Create: `src/features/tasks/service.ts`
- Create: `src/features/tasks/service.test.ts`

- [ ] **Step 1: Escrever o teste que falha**

Criar `src/features/tasks/service.test.ts`:

```ts
import { test, expect } from "bun:test";
import { createTaskService } from "./service";
import type { TaskRepository } from "./repository";
import type { Task } from "./types";

function makeRepo(initial: Task[] = []): TaskRepository {
  const store: Task[] = [...initial];
  let nextId = initial.length + 1;

  return {
    async findByParentId(parentId) {
      return store.filter((t) => t.parent_id === parentId);
    },
    async findById(id) {
      return store.find((t) => t.id === id) ?? null;
    },
    async insert(title, description, parentId) {
      store.push({
        id: nextId++,
        parent_id: parentId,
        title,
        description,
        done: false,
        created_at: new Date().toISOString(),
      });
    },
    async toggleDone(id) {
      const t = store.find((t) => t.id === id);
      if (t) t.done = !t.done;
    },
    async deleteWithDescendants(id) {
      const toDelete = new Set<number>();
      const queue = [id];
      while (queue.length) {
        const cur = queue.shift()!;
        toDelete.add(cur);
        store.filter((t) => t.parent_id === cur).forEach((t) => queue.push(t.id));
      }
      store.splice(0, store.length, ...store.filter((t) => !toDelete.has(t.id)));
    },
  };
}

test("getTree returns empty array when no tasks", async () => {
  const service = createTaskService(makeRepo());
  expect(await service.getTree()).toEqual([]);
});

test("getTree returns TaskView with computed fields", async () => {
  const repo = makeRepo();
  const service = createTaskService(repo);
  await service.create("Buy milk", "", null);
  const [task] = await service.getTree();
  expect(task!.done_class).toBe("");
  expect(task!.done_js).toBe("false");
  expect(task!.parent_list_id).toBe("task-list-root");
  expect(task!.parent_id_str).toBe("");
  expect(task!.children).toEqual([]);
  expect(task!.children_count).toBe(0);
  expect(task!.done_children).toBe(0);
});

test("getTree nests children under parent", async () => {
  const repo = makeRepo([
    { id: 1, parent_id: null, title: "Parent", description: "", done: false, created_at: "" },
    { id: 2, parent_id: 1, title: "Child", description: "", done: false, created_at: "" },
  ]);
  const service = createTaskService(repo);
  const tree = await service.getTree();
  expect(tree).toHaveLength(1);
  expect(tree[0]!.children).toHaveLength(1);
  expect(tree[0]!.children[0]!.title).toBe("Child");
  expect(tree[0]!.children_count).toBe(1);
});

test("getTree counts done children", async () => {
  const repo = makeRepo([
    { id: 1, parent_id: null, title: "Parent", description: "", done: false, created_at: "" },
    { id: 2, parent_id: 1, title: "Done child", description: "", done: true, created_at: "" },
    { id: 3, parent_id: 1, title: "Undone child", description: "", done: false, created_at: "" },
  ]);
  const service = createTaskService(repo);
  const [parent] = await service.getTree();
  expect(parent!.done_children).toBe(1);
  expect(parent!.children_count).toBe(2);
});

test("done task has done_class and done_js set", async () => {
  const repo = makeRepo([
    { id: 1, parent_id: null, title: "Task", description: "", done: true, created_at: "" },
  ]);
  const service = createTaskService(repo);
  const [task] = await service.getTree();
  expect(task!.done_class).toBe("is-done");
  expect(task!.done_js).toBe("true");
});

test("getById returns null when not found", async () => {
  const service = createTaskService(makeRepo());
  expect(await service.getById(99)).toBeNull();
});

test("toggle delegates to repository", async () => {
  const repo = makeRepo([
    { id: 1, parent_id: null, title: "Task", description: "", done: false, created_at: "" },
  ]);
  const service = createTaskService(repo);
  await service.toggle(1);
  expect((await service.getById(1))!.done).toBe(true);
});

test("remove deletes task and descendants", async () => {
  const repo = makeRepo([
    { id: 1, parent_id: null, title: "Parent", description: "", done: false, created_at: "" },
    { id: 2, parent_id: 1, title: "Child", description: "", done: false, created_at: "" },
  ]);
  const service = createTaskService(repo);
  await service.remove(1);
  expect(await service.getTree()).toHaveLength(0);
});
```

- [ ] **Step 2: Rodar testes para confirmar que falham**

```bash
bun test src/features/tasks/service.test.ts
```

Expected: FAIL — `Cannot find module './service'`

- [ ] **Step 3: Criar src/features/tasks/service.ts**

```ts
import type { Task, TaskView } from "./types";
import { listId } from "./types";
import type { TaskRepository } from "./repository";

export interface TaskService {
  getTree(parentId?: number | null): Promise<TaskView[]>;
  getById(id: number): Promise<Task | null>;
  create(title: string, description: string, parentId: number | null): Promise<void>;
  toggle(id: number): Promise<void>;
  remove(id: number): Promise<void>;
}

export function createTaskService(repo: TaskRepository): TaskService {
  async function buildTree(parentId: number | null): Promise<TaskView[]> {
    const tasks = await repo.findByParentId(parentId);
    return Promise.all(
      tasks.map(async (task): Promise<TaskView> => {
        const children = await buildTree(task.id);
        const count = children.length;
        const doneCount = children.filter((c) => c.done).length;
        return {
          ...task,
          done: Boolean(task.done),
          done_class: task.done ? "is-done" : "",
          done_js: task.done ? "true" : "false",
          parent_list_id: listId(parentId),
          parent_id_str: parentId !== null ? String(parentId) : "",
          children,
          children_count: count,
          done_children: doneCount,
        };
      }),
    );
  }

  return {
    getTree: (parentId = null) => buildTree(parentId),
    getById: (id) => repo.findById(id),
    create: (title, description, parentId) => repo.insert(title, description, parentId),
    toggle: (id) => repo.toggleDone(id),
    remove: (id) => repo.deleteWithDescendants(id),
  };
}
```

- [ ] **Step 4: Rodar testes para confirmar que passam**

```bash
bun test src/features/tasks/service.test.ts
```

Expected: 8 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/features/tasks/service.ts src/features/tasks/service.test.ts
git commit -m "feat: add task service with recursive tree builder"
```

---

## Task 6: Shared Render

**Files:**

- Create: `src/shared/render.ts`
- Create: `src/shared/render.test.ts`

- [ ] **Step 1: Escrever o teste que falha**

Criar `src/shared/render.test.ts`:

```ts
import { test, expect } from "bun:test";
import { renderFragment } from "./render";

test("renderFragment renders template with data", () => {
  const result = renderFragment("Hello {{name}}!", { name: "World" });
  expect(result).toBe("Hello World!");
});

test("renderFragment resolves extra partials", () => {
  const result = renderFragment(
    "{{> greeting}} {{name}}!",
    { name: "World" },
    { greeting: "Hello" },
  );
  expect(result).toBe("Hello World!");
});

test("renderFragment escapes HTML in data by default", () => {
  const result = renderFragment("{{value}}", { value: "<b>bold</b>" });
  expect(result).toBe("&lt;b&gt;bold&lt;/b&gt;");
});

test("renderFragment renders unescaped HTML with triple mustache", () => {
  const result = renderFragment("{{{value}}}", { value: "<b>bold</b>" });
  expect(result).toBe("<b>bold</b>");
});
```

- [ ] **Step 2: Rodar testes para confirmar que falham**

```bash
bun test src/shared/render.test.ts
```

Expected: FAIL — `Cannot find module './render'`

- [ ] **Step 3: Criar src/shared/render.ts**

```ts
import Mustache from "mustache";

import shell from "../core/layout/shell.mustache" with { type: "text" };
import sidebar from "../core/layout/sidebar.mustache" with { type: "text" };
import progressBar from "./components/progress-bar.mustache" with { type: "text" };
import inlineForm from "./components/inline-form.mustache" with { type: "text" };

const SHARED_PARTIALS: Record<string, string> = {
  sidebar,
  progress_bar: progressBar,
  inline_form: inlineForm,
};

export function renderFragment(
  template: string,
  data: object,
  partials: Record<string, string> = {},
): string {
  return Mustache.render(template, data, { ...SHARED_PARTIALS, ...partials });
}

export function renderPage(
  template: string,
  data: object,
  pageTitle: string,
  partials: Record<string, string> = {},
): string {
  const content = renderFragment(template, data, partials);
  return Mustache.render(
    shell,
    { page_title: pageTitle, content },
    { ...SHARED_PARTIALS, ...partials },
  );
}
```

**Nota:** os arquivos `.mustache` e `.css` referenciados aqui ainda não existem — serão criados nas Tasks 7 e 8. Os testes de `render.test.ts` não importam esses arquivos, então funcionarão mesmo antes deles existirem.

- [ ] **Step 4: Rodar testes para confirmar que passam**

```bash
bun test src/shared/render.test.ts
```

Expected: 4 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/shared/render.ts src/shared/render.test.ts
git commit -m "feat: add shared render functions"
```

---

## Task 7: Core Layout Files

**Files:**

- Create: `src/core/layout/shell.mustache`
- Create: `src/core/layout/sidebar.mustache`
- Create: `src/core/layout/theme.css`
- Create: `src/core/layout/app.css`

- [ ] **Step 1: Criar src/core/layout/shell.mustache**

```mustache
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{{page_title}} — Tarefas</title>
  <script src="https://unpkg.com/htmx.org@2.0.4/dist/htmx.min.js"></script>
  <script defer src="https://cdn.jsdelivr.net/npm/alpinejs@3.14.1/dist/cdn.min.js"></script>
  <link rel="stylesheet" href="/theme.css">
  <link rel="stylesheet" href="/app.css">
</head>
<body>
  <div class="app">
    <aside class="sidebar">
      {{> sidebar}}
    </aside>
    <main class="main">
      <div class="main-header">
        <h1>{{page_title}}</h1>
      </div>
      <div class="main-body">
        {{{content}}}
      </div>
    </main>
  </div>
</body>
</html>
```

- [ ] **Step 2: Criar src/core/layout/sidebar.mustache**

```mustache
<div class="brand">
  <div class="brand-icon">✓</div>
  Tarefas
</div>
<nav class="sidebar-nav">
  <a href="/" class="nav-link active">Todas as tarefas</a>
</nav>
```

- [ ] **Step 3: Criar src/core/layout/theme.css**

```css
:root {
  --color-primary: #3b82f6;
  --color-primary-hover: #2563eb;
  --color-bg: #fff;
  --color-surface: #f8fafc;
  --color-border: #e2e8f0;
  --color-border-light: #f1f5f9;
  --color-text: #0f172a;
  --color-muted: #64748b;
  --color-subtle: #94a3b8;
  --color-danger: #ef4444;
  --color-success: #22c55e;
  --color-primary-bg: #eff6ff;
  --color-primary-border: #dbeafe;

  --radius-xs: 4px;
  --radius-sm: 6px;
  --radius-md: 7px;
  --radius-lg: 10px;
  --radius-full: 999px;

  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-7: 28px;
  --space-8: 32px;
  --space-10: 40px;

  --font-xs: 11px;
  --font-sm: 12px;
  --font-base: 13px;
  --font-md: 14px;
  --font-lg: 15px;
  --font-xl: 18px;
}
```

- [ ] **Step 4: Criar src/core/layout/app.css**

```css
*,
*::before,
*::after {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif;
  background: var(--color-bg);
  color: var(--color-text);
  font-size: var(--font-md);
  line-height: 1.5;
}

[x-cloak] {
  display: none !important;
}

/* Alpine transitions — subtree expand/collapse */
.subtree-enter,
.subtree-leave {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease,
    max-height 0.25s ease;
  overflow: hidden;
}
.subtree-enter-start,
.subtree-leave-end {
  opacity: 0;
  transform: translateY(-6px);
}
.subtree-enter-end,
.subtree-leave-start {
  opacity: 1;
  transform: translateY(0);
}

/* Alpine transitions — inline forms */
.form-enter,
.form-leave {
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}
.form-enter-start,
.form-leave-end {
  opacity: 0;
  transform: translateY(-4px);
}
.form-enter-end,
.form-leave-start {
  opacity: 1;
  transform: translateY(0);
}

/* HTMX — new items appear */
@keyframes taskIn {
  from {
    opacity: 0;
    transform: translateX(-6px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}
.task-item {
  animation: taskIn 0.18s ease-out both;
}

/* Checkbox check icon transition */
.check-enter,
.check-leave {
  transition:
    opacity 0.12s ease,
    transform 0.12s ease;
}
.check-enter-start,
.check-leave-end {
  opacity: 0;
  transform: scale(0.4);
}
.check-enter-end,
.check-leave-start {
  opacity: 1;
  transform: scale(1);
}

/* Checkbox bounce on check */
@keyframes checkBounce {
  0% {
    transform: scale(1);
  }
  35% {
    transform: scale(1.3);
  }
  65% {
    transform: scale(0.88);
  }
  100% {
    transform: scale(1);
  }
}
.btn-check.bounce {
  animation: checkBounce 0.28s cubic-bezier(0.34, 1.56, 0.64, 1);
}

/* Layout */
.app {
  display: flex;
  min-height: 100vh;
}

.sidebar {
  width: 224px;
  flex-shrink: 0;
  background: var(--color-surface);
  border-right: 1px solid var(--color-border);
  padding: var(--space-7) 0 var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

.brand {
  padding: 0 var(--space-5);
  font-size: var(--font-lg);
  font-weight: 700;
  color: var(--color-text);
  display: flex;
  align-items: center;
  gap: var(--space-2);
  letter-spacing: -0.02em;
}

.brand-icon {
  width: 28px;
  height: 28px;
  background: var(--color-primary);
  border-radius: 7px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: var(--font-md);
}

.sidebar-nav {
  padding: 0 var(--space-2);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nav-link {
  display: block;
  padding: 6px var(--space-3);
  border-radius: var(--radius-sm);
  color: var(--color-muted);
  text-decoration: none;
  font-size: var(--font-base);
  font-weight: 500;
}
.nav-link:hover {
  background: var(--color-border-light);
  color: var(--color-text);
}
.nav-link.active {
  background: var(--color-primary-bg);
  color: var(--color-primary);
}

.main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.main-header {
  padding: var(--space-7) var(--space-10) var(--space-5);
  border-bottom: 1px solid var(--color-border-light);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.main-header h1 {
  margin: 0;
  font-size: var(--font-xl);
  font-weight: 600;
  color: var(--color-text);
  letter-spacing: -0.02em;
}

.main-body {
  padding: var(--space-6) var(--space-10);
  flex: 1;
}

/* Buttons */
.btn-primary {
  background: var(--color-primary);
  color: #fff;
  border: none;
  padding: 6px 14px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: var(--font-base);
  font-weight: 500;
}
.btn-primary:hover {
  background: var(--color-primary-hover);
}

.btn-ghost {
  background: none;
  color: var(--color-muted);
  border: 1px solid var(--color-border);
  padding: 6px 14px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: var(--font-base);
}
.btn-ghost:hover {
  background: var(--color-border-light);
}

.btn-icon {
  background: none;
  border: none;
  cursor: pointer;
  color: var(--color-subtle);
  padding: var(--space-1) 6px;
  border-radius: var(--radius-xs);
  display: flex;
  align-items: center;
}
.btn-icon:hover {
  background: var(--color-border-light);
  color: #334155;
}
.btn-danger:hover {
  color: var(--color-danger) !important;
}

.btn-add-root {
  display: flex;
  align-items: center;
  gap: 6px;
  background: none;
  border: 1.5px dashed var(--color-border);
  color: var(--color-muted);
  padding: 7px 14px;
  border-radius: var(--radius-lg);
  cursor: pointer;
  font-size: var(--font-base);
  margin-bottom: var(--space-5);
}
.btn-add-root:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
  background: var(--color-primary-bg);
}

/* Forms */
.form-btns {
  display: flex;
  gap: var(--space-2);
  margin-top: var(--space-2);
}

.root-form,
.inline-form {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.root-form {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-4);
  margin-bottom: var(--space-5);
}
.inline-form {
  padding: 10px 0 var(--space-1) var(--space-1);
}
.root-form input[type="text"],
.inline-form input[type="text"] {
  width: 100%;
  padding: 7px 10px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  font-size: var(--font-base);
  color: var(--color-text);
  outline: none;
  background: var(--color-bg);
}
.root-form input:focus,
.inline-form input:focus {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px var(--color-primary-border);
}

/* Task list & items */
.task-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.task-item {
  position: relative;
}

.task-row {
  display: flex;
  align-items: flex-start;
  gap: var(--space-1);
  padding: 5px 6px;
  border-radius: var(--radius-md);
  cursor: pointer;
  user-select: none;
}
.task-row:active {
  background: var(--color-border-light);
}
.btn-expand,
.btn-check {
  margin-top: 1px;
}
.btn-expand-placeholder {
  width: 24px;
  flex-shrink: 0;
}
.task-row:hover {
  background: var(--color-surface);
}
.task-row:hover .task-actions {
  opacity: 1;
}

.btn-expand {
  background: none;
  border: none;
  cursor: pointer;
  color: var(--color-subtle);
  padding: 1px 5px;
  font-size: var(--font-lg);
  line-height: 1;
  transition:
    transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1),
    background 0.1s;
  flex-shrink: 0;
  border-radius: var(--radius-xs);
}
.btn-expand.rotated {
  transform: rotate(90deg);
}
.btn-expand:hover {
  background: var(--color-border-light);
  color: #334155;
}

.btn-check {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  border-radius: 50%;
  border: 2px solid var(--color-border);
  background: var(--color-bg);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  transition:
    background 0.15s ease,
    border-color 0.15s ease,
    transform 0.1s ease;
}
.btn-check:disabled {
  cursor: wait;
  opacity: 0.7;
}
.btn-check.is-checked {
  background: var(--color-primary);
  border-color: var(--color-primary);
}
.btn-check:not(.is-checked):hover {
  border-color: var(--color-primary);
  transform: scale(1.1);
}

.task-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
  overflow: hidden;
}
.task-title {
  font-size: var(--font-md);
  color: var(--color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition:
    color 0.2s,
    text-decoration 0.2s;
}
.task-desc {
  font-size: var(--font-sm);
  color: var(--color-subtle);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.is-done .task-title {
  text-decoration: line-through;
  color: var(--color-subtle);
}

/* Progress row */
.task-progress-row {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: 3px 6px 5px calc(8px + 18px + 18px + 8px);
}
.subtask-count {
  font-size: var(--font-xs);
  font-weight: 500;
  color: var(--color-primary);
  background: var(--color-primary-bg);
  padding: 1px var(--space-2);
  border-radius: var(--radius-full);
  white-space: nowrap;
  flex-shrink: 0;
}
.progress-bar {
  flex: 1;
  height: 4px;
  background: var(--color-border);
  border-radius: var(--radius-full);
  overflow: hidden;
  max-width: 180px;
}
.progress-fill {
  height: 100%;
  background: var(--color-primary);
  border-radius: var(--radius-full);
  transition:
    width 0.45s cubic-bezier(0.34, 1.2, 0.64, 1),
    background 0.4s ease;
  min-width: 0;
}
.progress-fill.is-complete {
  background: var(--color-success);
}

.task-actions {
  display: flex;
  align-items: center;
  gap: 1px;
  opacity: 0;
  transition: opacity 0.1s;
  flex-shrink: 0;
}

.task-subtree {
  padding-left: 22px;
  margin-left: 18px;
  border-left: 1.5px solid var(--color-border-light);
}

.empty-state {
  text-align: center;
  padding: 48px 0;
  color: var(--color-subtle);
}
.empty-state svg {
  margin-bottom: var(--space-3);
  opacity: 0.4;
}
.empty-state p {
  margin: 0;
  font-size: var(--font-md);
}
```

- [ ] **Step 5: Commit**

```bash
git add src/core/layout/
git commit -m "feat: add layout shell, sidebar, theme and app styles"
```

---

## Task 8: Shared Component Partials

**Files:**

- Create: `src/shared/components/progress-bar.mustache`
- Create: `src/shared/components/inline-form.mustache`

- [ ] **Step 1: Criar src/shared/components/progress-bar.mustache**

```mustache
<div class="task-progress-row" x-show="open && totalCount > 0" x-cloak
     x-transition:enter="form-enter" x-transition:enter-start="form-enter-start" x-transition:enter-end="form-enter-end"
     x-transition:leave="form-leave" x-transition:leave-start="form-leave-start" x-transition:leave-end="form-leave-end">
  <span class="subtask-count" x-text="totalCount === 1 ? '1 subtarefa' : totalCount + ' subtarefas'"></span>
  <div class="progress-bar">
    <div class="progress-fill" :style="'width: ' + progress + '%'" :class="{ 'is-complete': progress === 100 }"></div>
  </div>
</div>
```

- [ ] **Step 2: Criar src/shared/components/inline-form.mustache**

```mustache
<form x-show="showForm" x-cloak method="POST" action="/tasks"
      x-transition:enter="form-enter" x-transition:enter-start="form-enter-start" x-transition:enter-end="form-enter-end"
      x-transition:leave="form-leave" x-transition:leave-start="form-leave-start" x-transition:leave-end="form-leave-end"
      @keydown.escape="showForm = false"
      hx-post="/tasks" hx-target="#task-children-{{id}}" hx-swap="outerHTML"
      hx-on::after-request="if(event.detail.successful){ this.reset(); showForm = false; window.dispatchEvent(new CustomEvent('subtask-changed', { detail: { parentId: '{{id}}', delta: 1, doneDelta: 0 } })); }"
      class="inline-form">
  <input type="hidden" name="parent_id" value="{{id}}">
  <input type="text" name="title" placeholder="Título da subtarefa..." required autocomplete="off">
  <input type="text" name="description" placeholder="Descrição (opcional)" autocomplete="off">
  <div class="form-btns">
    <button type="submit" class="btn-primary">Adicionar</button>
    <button type="button" class="btn-ghost" @click="showForm = false">Cancelar</button>
  </div>
</form>
```

- [ ] **Step 3: Commit**

```bash
git add src/shared/components/
git commit -m "feat: add shared component partials"
```

---

## Task 9: Task Templates

**Files:**

- Create: `src/features/tasks/templates/task-item.mustache`
- Create: `src/features/tasks/templates/task-list.mustache`
- Create: `src/features/tasks/templates/page.mustache`

- [ ] **Step 1: Criar src/features/tasks/templates/task-item.mustache**

```mustache
<li id="task-{{id}}"
    class="task-item {{done_class}}"
    data-done="{{done_js}}"
    x-data="{
      open: true,
      showForm: false,
      toggling: false,
      done: {{done_js}},
      doneCount: {{done_children}},
      totalCount: {{children_count}},
      get progress() { return this.totalCount > 0 ? Math.round(this.doneCount / this.totalCount * 100) : 0; },
      async toggle(id) {
        this.toggling = true;
        try {
          window.dispatchEvent(new CustomEvent('task-toggled', { detail: { parentId: '{{parent_id_str}}', isDone: this.done } }));
          await fetch('/tasks/' + id + '/toggle', { method: 'POST' });
        } finally {
          this.toggling = false;
        }
      }
    }"
    :class="{ 'is-done': done }"
    :data-done="String(done)"
    @task-toggled.window="if ($event.detail.parentId === '{{id}}') { doneCount = Math.max(0, Math.min(totalCount, doneCount + ($event.detail.isDone ? 1 : -1))); }"
    @subtask-changed.window="if ($event.detail.parentId === '{{id}}') { totalCount = Math.max(0, totalCount + $event.detail.delta); doneCount = Math.max(0, Math.min(totalCount, doneCount + ($event.detail.doneDelta || 0))); }">

  <div class="task-row" @click="open = !open">
    <button type="button" class="btn-expand" :class="{ 'rotated': open }" :aria-expanded="open"
            x-show="totalCount > 0"
            @click.stop="open = !open">›</button>
    <span class="btn-expand-placeholder" x-show="totalCount === 0"></span>

    <button type="button" class="btn-check" :class="{ 'is-checked': done }"
            :disabled="toggling"
            @click.stop="
              if (toggling) return;
              done = !done;
              if (done) { $el.classList.remove('bounce'); void $el.offsetWidth; $el.classList.add('bounce'); }
              toggle({{id}});
            ">
      <svg x-show="done" width="10" height="8" viewBox="0 0 10 8" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
           x-transition:enter="check-enter" x-transition:enter-start="check-enter-start" x-transition:enter-end="check-enter-end"
           x-transition:leave="check-leave" x-transition:leave-start="check-leave-start" x-transition:leave-end="check-leave-end">
        <polyline points="1,4 4,7 9,1"/>
      </svg>
    </button>

    <div class="task-body">
      <span class="task-title">{{title}}</span>
      {{#description}}<span class="task-desc">{{description}}</span>{{/description}}
    </div>

    <div class="task-actions" @click.stop>
      <button type="button" class="btn-icon" title="Adicionar subtarefa"
              @click="showForm = !showForm; open = true; $nextTick(() => showForm && $el.closest('.task-item').querySelector('input[name=title]')?.focus())">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="7" y1="1" x2="7" y2="13"/><line x1="1" y1="7" x2="13" y2="7"/>
        </svg>
      </button>
      <button type="button" class="btn-icon btn-danger" title="Excluir"
              @click="
                if (!confirm('Excluir esta tarefa e todas as subtarefas?')) return;
                const wasDone = $el.closest('.task-item').dataset.done === 'true';
                htmx.ajax('POST', '/tasks/{{id}}/delete', {
                  target: '#{{parent_list_id}}',
                  swap: 'outerHTML',
                  values: {}
                }).then(() => {
                  window.dispatchEvent(new CustomEvent('subtask-changed', { detail: { parentId: '{{parent_id_str}}', delta: -1, doneDelta: wasDone ? -1 : 0 } }));
                });
              ">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="2" y1="2" x2="12" y2="12"/><line x1="12" y1="2" x2="2" y2="12"/>
        </svg>
      </button>
    </div>
  </div>

  {{> progress_bar}}

  <div x-show="open" x-cloak class="task-subtree"
       x-transition:enter="subtree-enter" x-transition:enter-start="subtree-enter-start" x-transition:enter-end="subtree-enter-end"
       x-transition:leave="subtree-leave" x-transition:leave-start="subtree-leave-start" x-transition:leave-end="subtree-leave-end">
    <ul id="task-children-{{id}}" class="task-list">
      {{#children}}{{> task_item}}{{/children}}
    </ul>
    {{> inline_form}}
  </div>
</li>
```

- [ ] **Step 2: Criar src/features/tasks/templates/task-list.mustache**

```mustache
<ul id="{{list_id}}" class="task-list">
  {{#tasks}}{{> task_item}}{{/tasks}}
</ul>
```

- [ ] **Step 3: Criar src/features/tasks/templates/page.mustache**

```mustache
<div x-data="{ showAdd: false }">
  <button type="button" class="btn-add-root" @click="showAdd = true" x-show="!showAdd">
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" stroke-width="2">
      <line x1="6.5" y1="0.5" x2="6.5" y2="12.5"/>
      <line x1="0.5" y1="6.5" x2="12.5" y2="6.5"/>
    </svg>
    Nova tarefa
  </button>

  <form x-show="showAdd" x-cloak method="POST" action="/tasks"
        x-transition:enter="form-enter"
        x-transition:enter-start="form-enter-start"
        x-transition:enter-end="form-enter-end"
        x-transition:leave="form-leave"
        x-transition:leave-start="form-leave-start"
        x-transition:leave-end="form-leave-end"
        @keydown.escape="showAdd = false"
        hx-post="/tasks" hx-target="#task-list-root" hx-swap="outerHTML"
        hx-on::after-request="if(event.detail.successful){ this.reset(); showAdd = false }"
        class="root-form">
    <input type="hidden" name="parent_id" value="">
    <input type="text" name="title" placeholder="Título da tarefa..." required autocomplete="off">
    <input type="text" name="description" placeholder="Descrição (opcional)" autocomplete="off">
    <div class="form-btns">
      <button type="submit" class="btn-primary">Adicionar</button>
      <button type="button" class="btn-ghost" @click="showAdd = false">Cancelar</button>
    </div>
  </form>

  {{{task_list_html}}}
</div>
```

- [ ] **Step 4: Commit**

```bash
git add src/features/tasks/templates/
git commit -m "feat: add task mustache templates"
```

---

## Task 10: Task Routes

**Files:**

- Create: `src/features/tasks/routes.ts`

- [ ] **Step 1: Criar src/features/tasks/routes.ts**

```ts
import { Hono } from "hono";
import type { TaskService } from "./service";
import { listId } from "./types";
import { renderFragment, renderPage } from "../../shared/render";

import pageTemplate from "./templates/page.mustache" with { type: "text" };
import taskListTemplate from "./templates/task-list.mustache" with { type: "text" };
import taskItemTemplate from "./templates/task-item.mustache" with { type: "text" };

const TASK_PARTIALS = { task_item: taskItemTemplate };

function renderTaskList(parentId: number | null, tasks: object[]): string {
  return renderFragment(taskListTemplate, { list_id: listId(parentId), tasks }, TASK_PARTIALS);
}

export function registerTaskRoutes(app: Hono, service: TaskService): void {
  app.get("/", async (c) => {
    const tasks = await service.getTree();
    const taskListHtml = renderTaskList(null, tasks);
    return c.html(
      renderPage(pageTemplate, { task_list_html: taskListHtml }, "Tarefas", TASK_PARTIALS),
    );
  });

  app.post("/tasks", async (c) => {
    const body = await c.req.parseBody();
    const title = String(body["title"] ?? "").trim();
    const description = String(body["description"] ?? "").trim();
    const rawParentId = body["parent_id"];
    const parentId = rawParentId ? Number(rawParentId) : null;

    if (!title) return c.text("Title required", 400);

    await service.create(title, description, parentId);
    const tasks = await service.getTree(parentId);
    return c.html(renderTaskList(parentId, tasks));
  });

  app.post("/tasks/:id/toggle", async (c) => {
    const id = Number(c.req.param("id"));
    await service.toggle(id);
    return c.text("", 200);
  });

  app.post("/tasks/:id/delete", async (c) => {
    const id = Number(c.req.param("id"));
    const task = await service.getById(id);
    if (!task) return c.text("Not found", 404);

    const parentId = task.parent_id;
    await service.remove(id);
    const siblings = await service.getTree(parentId);
    return c.html(renderTaskList(parentId, siblings));
  });
}
```

- [ ] **Step 2: Commit**

```bash
git add src/features/tasks/routes.ts
git commit -m "feat: add task routes"
```

---

## Task 11: Wire index.ts

**Files:**

- Modify: `index.ts`
- Delete: `src/db.ts`, `src/templates.ts`

- [ ] **Step 1: Reescrever index.ts**

```ts
import { Hono } from "hono";
import { createDbClient } from "./src/core/db/client";
import type { AppContext } from "./src/core/db/context";
import { createTaskRepository } from "./src/features/tasks/repository";
import { createTaskService } from "./src/features/tasks/service";
import { registerTaskRoutes } from "./src/features/tasks/routes";

import themeCSS from "./src/core/layout/theme.css" with { type: "text" };
import appCSS from "./src/core/layout/app.css" with { type: "text" };

const app = new Hono();

app.get("/theme.css", (c) => new Response(themeCSS, { headers: { "Content-Type": "text/css" } }));
app.get("/app.css", (c) => new Response(appCSS, { headers: { "Content-Type": "text/css" } }));

const ctx: AppContext = { db: createDbClient() };
const repo = createTaskRepository(ctx);
const service = createTaskService(repo);

registerTaskRoutes(app, service);

export default app;

if (import.meta.main) {
  Bun.serve({ fetch: app.fetch, port: 3000 });
  console.log("Server running at http://localhost:3000");
}
```

- [ ] **Step 2: Deletar arquivos antigos**

```bash
git rm src/db.ts src/templates.ts
```

- [ ] **Step 3: Rodar o servidor localmente e verificar que funciona**

```bash
bun run dev
```

Abrir `http://localhost:3000` e verificar:

- Página carrega com sidebar e layout corretos
- CSS de tema e app são servidos em `/theme.css` e `/app.css`
- É possível criar uma tarefa root
- É possível criar subtarefas
- Toggle de done funciona
- Delete funciona
- Barra de progresso aparece e atualiza

- [ ] **Step 4: Rodar todos os testes**

```bash
bun test
```

Expected: todos os testes passam.

- [ ] **Step 5: Commit**

```bash
git add index.ts
git commit -m "feat: wire up feature modules and remove legacy files"
```

---

## Task 12: Technical Decisions Record

**Files:**

- Create: `docs/RECORD-OF-TECHNICAL-DECISIONS.md`

- [ ] **Step 1: Criar docs/RECORD-OF-TECHNICAL-DECISIONS.md**

```markdown
# Record of Technical Decisions

| #   | Decisão                                                                                                      | Alternativa considerada                              | Motivo da escolha                                                                                                                                                                                                                                                                                       | Impacto                                                                                                           |
| --- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 1   | **Import estático de templates Mustache** com `import template from './file.mustache' with { type: 'text' }` | `Bun.file('./file.mustache').text()` lido no startup | O Bun inlina o conteúdo do arquivo como string diretamente no bundle em **build time** — zero I/O em runtime. `Bun.file()` é lazy e envolve leitura de disco mesmo com cache do OS. Para templates que nunca mudam em runtime, o import estático elimina completamente a latência de disco por request. | Templates disponíveis instantaneamente, sem overhead de I/O por request. Bundle maior, mas sem custo em produção. |
| 2   | **`export default app`** sem adapter ou `@hono/node-server`                                                  | `@hono/node-server`, `@hono/vercel` adapter          | Vercel com runtime Bun segue o padrão WinterTC (fetch handler). Hono implementa essa interface nativamente — `app.fetch` é um handler `(Request) => Response`. Nenhum adapter necessário.                                                                                                               | Menos dependências, deploy mais simples, startup mais rápido.                                                     |
| 3   | **libSQL / Turso** em vez de D1                                                                              | Cloudflare D1                                        | Migração para Vercel + Bun elimina o acesso ao D1 (ligado ao Cloudflare Workers). libSQL é compatível com SQLite, suporta arquivo local em dev e URL remota em produção sem mudar o código.                                                                                                             | Desenvolvimento local com arquivo `.db` real, sem emulação. Produção via Turso.                                   |
| 4   | **Vercel + Bun** em vez de Cloudflare Workers                                                                | Cloudflare Workers                                   | Workers tem filesystem restrito (impede leitura de `.mustache` em runtime) e usa runtime próprio (sem Bun). Vercel + Bun permite filesystem nativo, import estático de templates e `bun test` para testes.                                                                                              | Arquitetura mais simples, melhor DX, suporte a bun:test.                                                          |
| 5   | **AppContext como objeto nomeado** (`{ db, kv? }`) em vez de parâmetros posicionais                          | `createRepository(db, kv, cache)`                    | Parâmetros posicionais quebram a assinatura toda vez que um novo store é adicionado. O objeto `AppContext` cresce sem breaking changes — adicionar `kv` não exige tocar em nenhum repositório que não o usa.                                                                                            | Extensível sem refatoração ao adicionar Redis, KV ou outros stores.                                               |
| 6   | **CSS custom properties** (variáveis) em vez de valores hardcoded                                            | Valores fixos como `#3b82f6` espalhados no CSS       | Um único arquivo `theme.css` define todos os tokens. Mudar o tema inteiro (cores, espaçamentos, raios) requer editar apenas as variáveis — sem busca global no CSS. Prepara o terreno para modo escuro ou temas alternativos.                                                                           | Consistência visual garantida, mudança de tema em um lugar só.                                                    |
```

- [ ] **Step 2: Commit**

```bash
git add docs/RECORD-OF-TECHNICAL-DECISIONS.md
git commit -m "docs: add record of technical decisions"
```

---

## Self-Review

**Cobertura da spec:**

- ✅ Estrutura de pastas feature modules — Tasks 1–12
- ✅ Migração Vercel + Bun — Task 1
- ✅ libSQL client + migrations — Task 2
- ✅ Types com listId helper — Task 3
- ✅ Repository com interface — Task 4
- ✅ Service com buildTree — Task 5
- ✅ renderFragment + renderPage — Task 6
- ✅ Shell, sidebar, theme.css, app.css — Task 7
- ✅ Shared components (progress-bar, inline-form) — Task 8
- ✅ Task templates separados — Task 9
- ✅ Routes com HTMX swap map — Task 10
- ✅ Wiring DI + CSS estático + export default — Task 11
- ✅ RECORD-OF-TECHNICAL-DECISIONS.md — Task 12
- ✅ .gitignore com \*.db e .env.local — Task 1
- ✅ Remoção de wrangler — Task 1
- ✅ CSS com custom properties — Task 7

**Consistência de tipos:**

- `listId(parentId)` definido em `types.ts` (Task 3) e usado em `routes.ts` (Task 10) ✅
- `AppContext` definido em `context.ts` (Task 2) e usado em `repository.ts` (Task 4) e `index.ts` (Task 11) ✅
- `TaskService` interface definida em `service.ts` (Task 5) e consumida em `routes.ts` (Task 10) ✅
- `TaskRepository` interface definida em `repository.ts` (Task 4) e consumida em `service.ts` (Task 5) ✅
- `renderFragment` / `renderPage` definidos em `render.ts` (Task 6) e usados em `routes.ts` (Task 10) ✅
- Partials `progress_bar` e `inline_form` registrados em `render.ts` (Task 6) e referenciados como `{{> progress_bar}}` / `{{> inline_form}}` em `task-item.mustache` (Task 9) ✅
