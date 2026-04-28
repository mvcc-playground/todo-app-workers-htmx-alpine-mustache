import type { Client } from "@libsql/client";

export interface AppContext {
  db: Client;
}
