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
