import { Hono } from 'hono';
import { getTaskTree, getTask, createTask, toggleTask, deleteTask } from './src/db';
import { renderPage, renderTaskList, renderTaskItem } from './src/templates';

const app = new Hono<{ Bindings: Env }>();

app.get('/', async (c) => {
  const tasks = await getTaskTree(c.env.DB);
  return c.html(renderPage(tasks));
});

app.post('/tasks', async (c) => {
  const body = await c.req.parseBody();
  const title = String(body.title ?? '').trim();
  const description = String(body.description ?? '').trim();
  const rawParentId = body.parent_id;
  const parentId = rawParentId ? Number(rawParentId) : null;

  if (!title) return c.text('Title required', 400);

  await createTask(c.env.DB, title, description, parentId);

  const children = await getTaskTree(c.env.DB, parentId);
  const listId = parentId === null ? 'task-list-root' : `task-children-${parentId}`;
  return c.html(renderTaskList(listId, children));
});

app.post('/tasks/:id/toggle', async (c) => {
  const id = Number(c.req.param('id'));
  await toggleTask(c.env.DB, id);

  const task = await getTask(c.env.DB, id);
  if (!task) return c.text('Not found', 404);

  const children = await getTaskTree(c.env.DB, id);
  const taskView = {
    ...task,
    done: Boolean(task.done),
    done_class: task.done ? 'is-done' : '',
    parent_list_id: task.parent_id === null ? 'task-list-root' : `task-children-${task.parent_id}`,
    children,
  };
  return c.html(renderTaskItem(taskView));
});

app.post('/tasks/:id/delete', async (c) => {
  const id = Number(c.req.param('id'));
  const task = await getTask(c.env.DB, id);
  if (!task) return c.text('Not found', 404);

  const parentId = task.parent_id;
  await deleteTask(c.env.DB, id);

  const siblings = await getTaskTree(c.env.DB, parentId);
  const listId = parentId === null ? 'task-list-root' : `task-children-${parentId}`;
  return c.html(renderTaskList(listId, siblings));
});

export default app;
