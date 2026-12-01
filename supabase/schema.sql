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

-- Resumen de asistencia (visible solo desde el panel de Supabase).
create or replace view public.resumen_asistencia
  with (security_invoker = true) as
select evento,
       count(*)                                as registros,
       count(acompanante)                      as acompanantes,
       count(*) + count(acompanante)           as total_personas
from public.registros_eventos
group by evento;

-- Clave privada de cada evento. Va en el enlace del QR y nunca en este repositorio.
-- El esquema "privado" no se expone en la API.
create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;
create table if not exists privado.claves_evento (
  evento text primary key,
  clave  text not null check (char_length(clave) >= 24)
);
alter table privado.claves_evento enable row level security;
revoke all on privado.claves_evento from public, anon, authenticated;

create or replace function public.clave_valida(p_evento text, p_clave text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from privado.claves_evento c where c.evento = p_evento and c.clave = p_clave)
$$;

-- Única forma de registrarse desde la página: exige la clave del evento.
create or replace function public.registrar_asistencia(p_evento text, p_clave text, p_nombre text, p_acompanante text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.clave_valida(p_evento, p_clave) then
    raise exception 'clave no valida' using errcode = '42501';
  end if;
  insert into public.registros_eventos (evento, nombre, acompanante)
  values (p_evento, p_nombre, p_acompanante);
end
$$;

revoke all on function public.clave_valida(text, text) from public, anon, authenticated;
revoke all on function public.registrar_asistencia(text, text, text, text) from public, anon, authenticated;
grant execute on function public.clave_valida(text, text) to anon;
grant execute on function public.registrar_asistencia(text, text, text, text) to anon;

-- Se crea una clave aleatoria si el evento aún no tiene una.
insert into privado.claves_evento (evento, clave)
values ('christmas-party-2026', replace(gen_random_uuid()::text, '-', ''))
on conflict (evento) do nothing;

-- Nadie puede leer, añadir, editar ni borrar en la tabla con la clave pública.
alter table public.registros_eventos enable row level security;
revoke all on public.registros_eventos from anon, authenticated;
revoke all on public.resumen_asistencia from anon, authenticated;

-- Enlace para el QR.
select 'https://larrealcreativestudios.github.io/registro-cfag/#k=' || clave as enlace_qr
from privado.claves_evento where evento = 'christmas-party-2026';
