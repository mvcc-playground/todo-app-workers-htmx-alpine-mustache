import type { AppContext } from '../../core/db/context';
import type { Task } from './types';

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
        sql: 'SELECT * FROM tasks WHERE parent_id IS ? ORDER BY created_at ASC',
        args: [parentId],
      });
      return result.rows.map((row) => ({
        id: row['id'] as number,
        parent_id: row['parent_id'] as number | null,
        title: row['title'] as string,
        description: row['description'] as string,
        done: Boolean(row['done']),
        created_at: row['created_at'] as string,
      }));
    },

    async findById(id) {
      const result = await db.execute({
        sql: 'SELECT * FROM tasks WHERE id = ?',
        args: [id],
      });
      const row = result.rows[0];
      if (!row) return null;
      return {
        id: row['id'] as number,
        parent_id: row['parent_id'] as number | null,
        title: row['title'] as string,
        description: row['description'] as string,
        done: Boolean(row['done']),
        created_at: row['created_at'] as string,
      };
    },

    async insert(title, description, parentId) {
      await db.execute({
        sql: 'INSERT INTO tasks (title, description, parent_id) VALUES (?, ?, ?)',
        args: [title, description, parentId],
      });
    },

    async toggleDone(id) {
      await db.execute({
        sql: 'UPDATE tasks SET done = CASE WHEN done = 0 THEN 1 ELSE 0 END WHERE id = ?',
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
