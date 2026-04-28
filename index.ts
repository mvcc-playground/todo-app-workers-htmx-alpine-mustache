import { Hono } from "hono";
import { createDbClient } from "./src/core/db/client";
import type { AppContext } from "./src/core/db/context";
import { createTaskRepository } from "./src/features/tasks/repository";
import { createTaskService } from "./src/features/tasks/service";
import { registerTaskRoutes } from "./src/features/tasks/routes";

import themeCSS from "./src/core/layout/theme.css" with { type: "text" };
import appCSS from "./src/core/layout/app.css" with { type: "text" };

const app = new Hono();

app.get("/theme.css", () => new Response(themeCSS, { headers: { "Content-Type": "text/css" } }));
app.get("/app.css", () => new Response(appCSS, { headers: { "Content-Type": "text/css" } }));

const ctx: AppContext = { db: createDbClient() };
const repo = createTaskRepository(ctx);
const service = createTaskService(repo);

registerTaskRoutes(app, service);

export default app;
