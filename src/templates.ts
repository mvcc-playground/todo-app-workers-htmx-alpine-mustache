import Mustache from 'mustache';
import type { TaskView } from './db';

// Recursive partial — renders a single <li> and all its descendants
const TASK_ITEM = `
<li id="task-{{id}}" class="task-item {{done_class}}" x-data="{ open: true, showForm: false }">
  <div class="task-row">
    <button type="button" class="btn-expand" @click="open = !open" :class="{ 'rotated': open }">›</button>

    <form method="POST" action="/tasks/{{id}}/toggle"
          hx-post="/tasks/{{id}}/toggle" hx-target="#task-{{id}}" hx-swap="outerHTML"
          class="form-inline">
      <button type="submit" class="btn-check {{done_class}}">{{#done}}✓{{/done}}</button>
    </form>

    <div class="task-body">
      <span class="task-title">{{title}}</span>
      {{#description}}<span class="task-desc">{{description}}</span>{{/description}}
    </div>

    <div class="task-actions">
      <button type="button" class="btn-icon" @click="showForm = !showForm" title="Adicionar subtarefa">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="7" y1="1" x2="7" y2="13"/><line x1="1" y1="7" x2="13" y2="7"/>
        </svg>
      </button>
      <form method="POST" action="/tasks/{{id}}/delete"
            hx-post="/tasks/{{id}}/delete" hx-target="#{{parent_list_id}}" hx-swap="outerHTML"
            class="form-inline">
        <button type="submit" class="btn-icon btn-danger" title="Excluir">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="2" y1="2" x2="12" y2="12"/><line x1="12" y1="2" x2="2" y2="12"/>
          </svg>
        </button>
      </form>
    </div>
  </div>

  <div x-show="open" x-cloak class="task-subtree"
       x-transition:enter="subtree-enter"
       x-transition:enter-start="subtree-enter-start"
       x-transition:enter-end="subtree-enter-end"
       x-transition:leave="subtree-leave"
       x-transition:leave-start="subtree-leave-start"
       x-transition:leave-end="subtree-leave-end">
    <ul id="task-children-{{id}}" class="task-list">
      {{#children}}{{> task_item}}{{/children}}
    </ul>

    <form x-show="showForm" x-cloak method="POST" action="/tasks"
          x-transition:enter="form-enter"
          x-transition:enter-start="form-enter-start"
          x-transition:enter-end="form-enter-end"
          x-transition:leave="form-leave"
          x-transition:leave-start="form-leave-start"
          x-transition:leave-end="form-leave-end"
          hx-post="/tasks" hx-target="#task-children-{{id}}" hx-swap="outerHTML"
          hx-on::after-request="if(event.detail.successful){ this.reset(); showForm = false }"
          class="inline-form">
      <input type="hidden" name="parent_id" value="{{id}}">
      <input type="text" name="title" placeholder="Título da subtarefa..." required autocomplete="off">
      <input type="text" name="description" placeholder="Descrição (opcional)" autocomplete="off">
      <div class="form-btns">
        <button type="submit" class="btn-primary">Adicionar</button>
        <button type="button" class="btn-ghost" @click="showForm = false">Cancelar</button>
      </div>
    </form>
  </div>
</li>
`.trim();

const PARTIALS = { task_item: TASK_ITEM };

function taskList(listId: string, tasks: TaskView[]): string {
  return Mustache.render(
    `<ul id="{{list_id}}" class="task-list">{{#tasks}}{{> task_item}}{{/tasks}}</ul>`,
    { list_id: listId, tasks },
    PARTIALS
  );
}

function taskItem(task: TaskView): string {
  return Mustache.render(TASK_ITEM, task, PARTIALS);
}

const CSS = `
*, *::before, *::after { box-sizing: border-box; }
body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', sans-serif;
  background: #fff;
  color: #0f172a;
  font-size: 14px;
  line-height: 1.5;
}
[x-cloak] { display: none !important; }

/* Alpine transitions — subtree expand/collapse */
.subtree-enter, .subtree-leave { transition: opacity 0.2s ease, transform 0.2s ease, max-height 0.25s ease; overflow: hidden; }
.subtree-enter-start, .subtree-leave-end { opacity: 0; transform: translateY(-6px); }
.subtree-enter-end, .subtree-leave-start { opacity: 1; transform: translateY(0); }

/* Alpine transitions — inline forms */
.form-enter, .form-leave { transition: opacity 0.15s ease, transform 0.15s ease; }
.form-enter-start, .form-leave-end { opacity: 0; transform: translateY(-4px); }
.form-enter-end, .form-leave-start { opacity: 1; transform: translateY(0); }

/* HTMX — new items appear */
@keyframes taskIn {
  from { opacity: 0; transform: translateX(-6px); }
  to   { opacity: 1; transform: translateX(0); }
}
.task-item { animation: taskIn 0.18s ease-out both; }

/* Checkbox bounce on check */
@keyframes checkBounce {
  0%   { transform: scale(1); }
  40%  { transform: scale(1.25); }
  70%  { transform: scale(0.9); }
  100% { transform: scale(1); }
}
.btn-check.is-done { animation: checkBounce 0.3s ease-out; }

/* Layout */
.app { display: flex; min-height: 100vh; }

.sidebar {
  width: 224px;
  flex-shrink: 0;
  background: #f8fafc;
  border-right: 1px solid #e2e8f0;
  padding: 28px 0 16px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.brand {
  padding: 0 20px;
  font-size: 15px;
  font-weight: 700;
  color: #0f172a;
  display: flex;
  align-items: center;
  gap: 8px;
  letter-spacing: -0.02em;
}
.brand-icon {
  width: 28px; height: 28px;
  background: #3b82f6;
  border-radius: 7px;
  display: flex; align-items: center; justify-content: center;
  color: #fff;
  font-size: 14px;
}
.sidebar-nav { padding: 0 8px; display: flex; flex-direction: column; gap: 2px; }
.nav-link {
  display: block;
  padding: 6px 12px;
  border-radius: 6px;
  color: #64748b;
  text-decoration: none;
  font-size: 13px;
  font-weight: 500;
}
.nav-link:hover { background: #f1f5f9; color: #0f172a; }
.nav-link.active { background: #eff6ff; color: #3b82f6; }

.main { flex: 1; display: flex; flex-direction: column; min-width: 0; }

.main-header {
  padding: 28px 40px 20px;
  border-bottom: 1px solid #f1f5f9;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.main-header h1 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #0f172a;
  letter-spacing: -0.02em;
}

.main-body { padding: 24px 40px; flex: 1; }

/* Buttons */
.btn-primary {
  background: #3b82f6; color: #fff;
  border: none; padding: 6px 14px;
  border-radius: 6px; cursor: pointer;
  font-size: 13px; font-weight: 500;
}
.btn-primary:hover { background: #2563eb; }

.btn-ghost {
  background: none; color: #64748b;
  border: 1px solid #e2e8f0;
  padding: 6px 14px; border-radius: 6px;
  cursor: pointer; font-size: 13px;
}
.btn-ghost:hover { background: #f1f5f9; }

.btn-icon {
  background: none; border: none;
  cursor: pointer; color: #94a3b8;
  padding: 4px 6px; border-radius: 4px;
  display: flex; align-items: center;
}
.btn-icon:hover { background: #f1f5f9; color: #334155; }
.btn-danger:hover { color: #ef4444 !important; }

.btn-add-root {
  display: flex; align-items: center; gap: 6px;
  background: none;
  border: 1.5px dashed #cbd5e1;
  color: #64748b;
  padding: 7px 14px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  margin-bottom: 20px;
}
.btn-add-root:hover { border-color: #3b82f6; color: #3b82f6; background: #eff6ff; }

/* Forms */
.form-inline { display: inline; }
.form-btns { display: flex; gap: 8px; margin-top: 8px; }

.root-form, .inline-form {
  display: flex; flex-direction: column; gap: 6px;
}
.root-form {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 16px;
  margin-bottom: 20px;
}
.inline-form {
  padding: 10px 0 4px 4px;
}
.root-form input[type="text"],
.inline-form input[type="text"] {
  width: 100%;
  padding: 7px 10px;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  font-size: 13px;
  color: #0f172a;
  outline: none;
  background: #fff;
}
.root-form input:focus,
.inline-form input:focus {
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px #dbeafe;
}

/* Task list & items */
.task-list { list-style: none; margin: 0; padding: 0; }

.task-item { position: relative; }

.task-row {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px 6px;
  border-radius: 7px;
}
.task-row:hover { background: #f8fafc; }
.task-row:hover .task-actions { opacity: 1; }

.btn-expand {
  background: none; border: none;
  cursor: pointer; color: #94a3b8;
  padding: 1px 5px;
  font-size: 15px;
  line-height: 1;
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.1s;
  flex-shrink: 0;
  border-radius: 4px;
}
.btn-expand.rotated { transform: rotate(90deg); }
.btn-expand:hover { background: #f1f5f9; color: #334155; }

.btn-check {
  width: 18px; height: 18px;
  flex-shrink: 0;
  border-radius: 50%;
  border: 2px solid #cbd5e1;
  background: #fff;
  cursor: pointer;
  color: #fff;
  font-size: 10px;
  display: flex; align-items: center; justify-content: center;
  padding: 0;
  transition: all 0.1s;
}
.btn-check.is-done { background: #3b82f6; border-color: #3b82f6; }
.btn-check:hover { border-color: #3b82f6; }

.task-body { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.task-title { font-size: 14px; color: #0f172a; }
.task-desc { font-size: 12px; color: #94a3b8; margin-top: 1px; }
.is-done .task-title { text-decoration: line-through; color: #94a3b8; }

.task-actions {
  display: flex; align-items: center; gap: 1px;
  opacity: 0;
  transition: opacity 0.1s;
  flex-shrink: 0;
}

.task-subtree {
  padding-left: 22px;
  margin-left: 18px;
  border-left: 1.5px solid #f1f5f9;
}

/* Empty state */
.empty-state {
  text-align: center;
  padding: 48px 0;
  color: #94a3b8;
}
.empty-state svg { margin-bottom: 12px; opacity: 0.4; }
.empty-state p { margin: 0; font-size: 14px; }
`;

const PAGE = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Tarefas</title>
  <script src="https://unpkg.com/htmx.org@2.0.4/dist/htmx.min.js"></script>
  <script defer src="https://cdn.jsdelivr.net/npm/alpinejs@3.14.1/dist/cdn.min.js"></script>
  <style>${CSS}</style>
</head>
<body>
  <div class="app">
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-icon">✓</div>
        Tarefas
      </div>
      <nav class="sidebar-nav">
        <a href="/" class="nav-link active">Todas as tarefas</a>
      </nav>
    </aside>

    <main class="main">
      <div class="main-header">
        <h1>Tarefas</h1>
      </div>

      <div class="main-body" x-data="{ showAdd: false }">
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
              hx-post="/tasks" hx-target="#task-list-root" hx-swap="outerHTML"
              hx-on::after-request="if(event.detail.successful){ this.reset(); showAdd = false }"
              class="root-form">
          <input type="hidden" name="parent_id" value="">
          <input type="text" name="title" placeholder="Título da tarefa..." required autocomplete="off" x-ref="rootTitle">
          <input type="text" name="description" placeholder="Descrição (opcional)" autocomplete="off">
          <div class="form-btns">
            <button type="submit" class="btn-primary">Adicionar</button>
            <button type="button" class="btn-ghost" @click="showAdd = false">Cancelar</button>
          </div>
        </form>

        {{{task_list_html}}}
      </div>
    </main>
  </div>
</body>
</html>`;

export function renderPage(tasks: TaskView[]): string {
  const taskListHtml = taskList('task-list-root', tasks);
  return Mustache.render(PAGE, { task_list_html: taskListHtml });
}

export function renderTaskList(listId: string, tasks: TaskView[]): string {
  return taskList(listId, tasks);
}

export function renderTaskItem(task: TaskView): string {
  return taskItem(task);
}
