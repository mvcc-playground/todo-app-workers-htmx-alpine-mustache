# Todo List — Mustache

App de lista de tarefas com suporte a subtarefas infinitamente aninhadas (estrutura em árvore). Roda na edge via Cloudflare Workers.

## Stack

| Camada               | Tecnologia                                                              |
| -------------------- | ----------------------------------------------------------------------- |
| Runtime              | [Cloudflare Workers](https://developers.cloudflare.com/workers/)        |
| Roteamento           | [Hono](https://hono.dev/) `v4`                                          |
| Templating           | [Mustache.js](https://github.com/janl/mustache.js) `v4`                 |
| Banco de dados       | [Cloudflare D1](https://developers.cloudflare.com/d1/) (SQLite na edge) |
| Interatividade       | [Alpine.js](https://alpinejs.dev/) `v3`                                 |
| Requisições parciais | [HTMX](https://htmx.org/) `v2`                                          |
| Linguagem            | TypeScript `v5`                                                         |
| Bundler / Dev server | [Wrangler](https://developers.cloudflare.com/workers/wrangler/) `v4`    |

## Funcionalidades

- Criar tarefas com título e descrição opcional
- Subtarefas infinitamente aninhadas (tree recursivo via partial Mustache)
- Marcar tarefa como concluída (toggle otimista com Alpine, persiste via fetch em background)
- Barra de progresso por nível mostrando subtarefas concluídas
- Expandir / recolher árvore clicando na linha ou no chevron
- Excluir tarefa e todos os descendentes (cascata via CTE recursivo no SQLite)
- Animações: expand/collapse, check bounce, fade nos formulários, slide em novos itens

## Estrutura

```
index.ts                  # Hono app + handler do Worker
src/
  db.ts                   # Queries D1 e construtor de árvore recursivo
  templates.ts            # Templates Mustache (layout, partials, CSS inline)
migrations/
  0001_schema.sql         # Schema da tabela tasks
wrangler.jsonc            # Configuração do Worker (D1, KV)
```

## Desenvolvimento

```bash
# Instalar dependências
bun install

# Aplicar migration local
bunx wrangler d1 execute mustache-local-db --local --file=migrations/0001_schema.sql

# Subir dev server
bun run dev
# → http://localhost:8787
```
