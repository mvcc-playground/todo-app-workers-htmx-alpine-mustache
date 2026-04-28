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
