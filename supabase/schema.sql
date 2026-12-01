-- Registro de asistencia para eventos de CFAG.

create table if not exists public.registros_eventos (
  id          uuid primary key default gen_random_uuid(),
  evento      text not null check (evento ~ '^[a-z0-9-]{3,60}$'),
  nombre      text not null check (char_length(btrim(nombre)) between 2 and 80 and char_length(nombre) <= 80),
  acompanante text check (acompanante is null or (char_length(btrim(acompanante)) between 2 and 80 and char_length(acompanante) <= 80)),
  creado_en   timestamptz not null default now()
);

-- Un mismo nombre solo cuenta una vez por evento.
create unique index if not exists registros_eventos_sin_duplicados
  on public.registros_eventos (evento, lower(regexp_replace(btrim(nombre), '\s+', ' ', 'g')));

-- Seguridad: desde la página pública solo se puede AÑADIR un registro.
-- Nadie puede leer, editar ni borrar la lista con la clave pública.
alter table public.registros_eventos enable row level security;

revoke all on public.registros_eventos from anon, authenticated;
grant insert (evento, nombre, acompanante) on public.registros_eventos to anon;

drop policy if exists "registro publico" on public.registros_eventos;
create policy "registro publico"
  on public.registros_eventos for insert to anon
  with check (evento = 'christmas-party-2026');

-- Resumen de asistencia (visible solo desde el panel de Supabase).
create or replace view public.resumen_asistencia
  with (security_invoker = true) as
select evento,
       count(*)                                as registros,
       count(acompanante)                      as acompanantes,
       count(*) + count(acompanante)           as total_personas
from public.registros_eventos
group by evento;

revoke all on public.resumen_asistencia from anon, authenticated;
