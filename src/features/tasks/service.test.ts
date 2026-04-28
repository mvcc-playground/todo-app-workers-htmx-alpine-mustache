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
