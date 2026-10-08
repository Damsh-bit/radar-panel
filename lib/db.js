// Base de datos compartida: Postgres en Supabase, por el pooler en modo sesión (puerto 5432).
// No usar el modo transacción (6543): ahí las consultas en paralelo después de una transacción se quedan colgadas.
import postgres from 'postgres';

let sql = null;

export function db() {
  if (!process.env.DATABASE_URL) return null;
  sql ??= postgres(process.env.DATABASE_URL, { prepare: false, ssl: 'require', max: 3, idle_timeout: 20, connect_timeout: 10 });
  return sql;
}
