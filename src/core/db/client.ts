import { createClient } from '@libsql/client';
import type { Client } from '@libsql/client';

export function createDbClient(): Client {
  const url = process.env['DATABASE_URL'];
  if (!url) throw new Error('DATABASE_URL is not set');

  const authToken = process.env['DATABASE_AUTH_TOKEN'];
  return createClient({ url, authToken });
}
