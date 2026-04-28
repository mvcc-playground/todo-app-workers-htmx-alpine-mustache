export interface Env {
  DB: D1Database;
  KV: KVNamespace;
}

export default {
  async fetch(_request: Request, env: Env): Promise<Response> {
    const status = await env.DB.prepare("SELECT 'ok' AS status").first<{ status: string }>();
    await env.KV.put("last_status", status?.status ?? "missing");

    return Response.json({
      status: status?.status ?? "missing",
      source: "local-d1-kv",
    });
  },
};
