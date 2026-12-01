-- Panel de asistencia en vivo (solo lectura). Ejecutar después de schema.sql.

-- Clave del panel: distinta a la del QR y nunca en este repositorio.
create table if not exists privado.claves_panel (
  evento text primary key,
  clave  text not null check (char_length(clave) >= 24)
);

-- Lista de invitados, para saber quién falta por registrarse. Se carga desde Supabase.
create table if not exists privado.invitados (
  id     bigint generated always as identity primary key,
  evento text not null,
  nombre text not null check (char_length(btrim(nombre)) between 2 and 120),
  unique (evento, nombre)
);

alter table privado.claves_panel enable row level security;
alter table privado.invitados enable row level security;
revoke all on privado.claves_panel, privado.invitados from public, anon, authenticated;

create or replace function public.ver_asistencia(p_evento text, p_clave text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from privado.claves_panel c where c.evento = p_evento and c.clave = p_clave) then
    raise exception 'clave no valida' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'registros', coalesce((
      select jsonb_agg(jsonb_build_object('nombre', r.nombre, 'acompanante', r.acompanante, 'creado_en', r.creado_en) order by r.creado_en desc)
      from public.registros_eventos r where r.evento = p_evento), '[]'::jsonb),
    'invitados', coalesce((
      select jsonb_agg(i.nombre order by i.nombre)
      from privado.invitados i where i.evento = p_evento), '[]'::jsonb)
  );
end
$$;

revoke all on function public.ver_asistencia(text, text) from public, anon, authenticated;
grant execute on function public.ver_asistencia(text, text) to anon;

insert into privado.claves_panel (evento, clave)
values ('christmas-party-2026', replace(gen_random_uuid()::text, '-', ''))
on conflict (evento) do nothing;

-- Enlace del panel.
select 'https://larrealcreativestudios.github.io/registro-cfag/panel.html#k=' || clave as enlace_panel
from privado.claves_panel where evento = 'christmas-party-2026';
