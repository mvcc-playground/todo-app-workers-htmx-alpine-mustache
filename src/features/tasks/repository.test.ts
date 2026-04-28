import { test, expect, beforeEach } from 'bun:test';
import { createClient } from '@libsql/client';
import { createTaskRepository } from './repository';
import type { AppContext } from '../../core/db/context';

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
  const db = createClient({ url: ':memory:' });
  await db.execute(SCHEMA);
  ctx = { db };
});

test('findByParentId returns empty list when no tasks', async () => {
  const repo = createTaskRepository(ctx);
  const tasks = await repo.findByParentId(null);
  expect(tasks).toEqual([]);
});

test('insert and findByParentId return inserted task', async () => {
  const repo = createTaskRepository(ctx);
  await repo.insert('Buy milk', '', null);
  const tasks = await repo.findByParentId(null);
  expect(tasks).toHaveLength(1);
  expect(tasks[0]?.title).toBe('Buy milk');
  expect(tasks[0]?.parent_id).toBeNull();
});

test('findById returns null when not found', async () => {
  const repo = createTaskRepository(ctx);
  const task = await repo.findById(999);
  expect(task).toBeNull();
});

test('findById returns task when found', async () => {
  const repo = createTaskRepository(ctx);
  await repo.insert('Buy milk', 'from the store', null);
  const tasks = await repo.findByParentId(null);
  const id = tasks[0]!.id;
  const task = await repo.findById(id);
  expect(task?.title).toBe('Buy milk');
  expect(task?.description).toBe('from the store');
});

test('toggleDone flips done state', async () => {
  const repo = createTaskRepository(ctx);
  await repo.insert('Buy milk', '', null);
  const [task] = await repo.findByParentId(null);
  expect(task!.done).toBe(false);

  await repo.toggleDone(task!.id);
  const [toggled] = await repo.findByParentId(null);
  expect(toggled!.done).toBe(true);

  await repo.toggleDone(task!.id);
  const [toggledBack] = await repo.findByParentId(null);
  expect(toggledBack!.done).toBe(false);
});

test('deleteWithDescendants removes task and all children', async () => {
  const repo = createTaskRepository(ctx);
  await repo.insert('Parent', '', null);
  const [parent] = await repo.findByParentId(null);
  await repo.insert('Child', '', parent!.id);
  await repo.insert('Child 2', '', parent!.id);

  await repo.deleteWithDescendants(parent!.id);
  const remaining = await repo.findByParentId(null);
  expect(remaining).toHaveLength(0);

  const children = await repo.findByParentId(parent!.id);
  expect(children).toHaveLength(0);
});
