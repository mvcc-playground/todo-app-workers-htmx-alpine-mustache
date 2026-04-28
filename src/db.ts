export interface Task {
  id: number;
  parent_id: number | null;
  title: string;
  description: string;
  done: boolean;
  created_at: string;
}

export interface TaskView extends Task {
  done_class: string;
  parent_list_id: string;
  children: TaskView[];
}

export async function getTaskTree(db: D1Database, parentId: number | null = null): Promise<TaskView[]> {
  const rows = await db
    .prepare('SELECT * FROM tasks WHERE parent_id IS ? ORDER BY created_at ASC')
    .bind(parentId)
    .all<Task>();

  return Promise.all(
    rows.results.map(async (task): Promise<TaskView> => ({
      ...task,
      done: Boolean(task.done),
      done_class: task.done ? 'is-done' : '',
      parent_list_id: parentId === null ? 'task-list-root' : `task-children-${parentId}`,
      children: await getTaskTree(db, task.id),
    }))
  );
}

export async function getTask(db: D1Database, id: number): Promise<Task | null> {
  return db.prepare('SELECT * FROM tasks WHERE id = ?').bind(id).first<Task>();
}

export async function createTask(
  db: D1Database,
  title: string,
  description: string,
  parentId: number | null
): Promise<void> {
  await db
    .prepare('INSERT INTO tasks (title, description, parent_id) VALUES (?, ?, ?)')
    .bind(title, description, parentId)
    .run();
}

export async function toggleTask(db: D1Database, id: number): Promise<void> {
  await db
    .prepare('UPDATE tasks SET done = CASE WHEN done = 0 THEN 1 ELSE 0 END WHERE id = ?')
    .bind(id)
    .run();
}

export async function deleteTask(db: D1Database, id: number): Promise<void> {
  // Recursive CTE deletes the task and all its descendants
  await db
    .prepare(
      `WITH RECURSIVE tree(id) AS (
        SELECT ?
        UNION ALL
        SELECT t.id FROM tasks t JOIN tree ON t.parent_id = tree.id
      )
      DELETE FROM tasks WHERE id IN (SELECT id FROM tree)`
    )
    .bind(id)
    .run();
}
