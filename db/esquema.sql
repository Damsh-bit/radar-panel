-- Base de datos de Radar (Postgres en Supabase, proyecto radar-panel).
-- Las tablas viven en el esquema "radar", que la API pública de Supabase no expone: solo entra el panel
-- (api/datos.js) con el usuario radar_app por el pooler.

create schema if not exists radar;

-- Un negocio por fila. "datos" es el objeto completo del panel (búsqueda, auditoría, análisis y seguimiento).
-- Al borrar queda la fila sin datos, así los otros navegadores se enteran y lo borran también.
create table if not exists radar.leads (
  id text primary key,
  datos jsonb,
  actualizado timestamptz not null default now(),
  quien text,
  borrado timestamptz
);
create index if not exists leads_actualizado on radar.leads (actualizado, id);

-- Historial de actividad (lo que se ve en Inicio y en la hoja Actividad de Google Sheets).
create table if not exists radar.eventos (
  id bigint generated always as identity primary key,
  fecha timestamptz not null,
  quien text,
  texto text not null,
  creado timestamptz not null default now(),
  unique (fecha, texto)
);
create index if not exists eventos_creado on radar.eventos (creado);

-- Batches de análisis enviados a Claude.
create table if not exists radar.batches (
  id text primary key,
  datos jsonb not null,
  actualizado timestamptz not null default now()
);

-- Ajustes de cada uno (firma, marca, umbral, tamaño del lote).
create table if not exists radar.ajustes (
  quien text primary key,
  datos jsonb not null,
  actualizado timestamptz not null default now()
);

-- Uso de las APIs con cupo (Google Places), contado para todos los que usan el panel (lib/uso.js).
-- dia: fecha del Pacífico, que es cuando Google reinicia el cupo diario.
create table if not exists radar.uso (
  dia date not null,
  servicio text not null,
  llamadas integer not null default 0,
  primary key (dia, servicio)
);

-- Plantillas de demo por rubro (api/plantillas.js). "datos": nombre, idioma, rubros, categorías, países, datos del
-- negocio de ejemplo y color principal; "html": la página. Al eliminar queda "borrado" y la página sigue respondiendo,
-- así las demos que ya se mandaron no se rompen.
create table if not exists radar.plantillas (
  id text primary key,
  datos jsonb not null,
  html text not null,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  quien text,
  borrado timestamptz
);

-- Links cortos de las demos (api/demos.js): /d/<nombre>-<id>. "datos": lo que necesita la demo (datosDemo en app.js).
-- El id sale del contenido, así un link ya mandado no cambia nunca. vistas: cuántas veces la abrió el negocio (las
-- vistas previas del panel no cuentan).
create table if not exists radar.demos (
  id text primary key,
  lead text,
  datos jsonb not null,
  quien text,
  creado timestamptz not null default now(),
  vistas integer not null default 0,
  primera_vista timestamptz,
  ultima_vista timestamptz
);
create index if not exists demos_lead on radar.demos (lead);

-- Usuario del panel (la contraseña se crea aparte y va en DATABASE_URL, en Vercel):
--   create role radar_app login password '...';
grant usage on schema radar to radar_app;
grant select, insert, update, delete on all tables in schema radar to radar_app;
alter default privileges in schema radar grant select, insert, update, delete on tables to radar_app;
