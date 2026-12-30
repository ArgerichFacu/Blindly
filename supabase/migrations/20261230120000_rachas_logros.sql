begin;
-- Rachas y logros: sólo hechos ya registrados de partidas completas.
-- Sin azar ni premios: un logro no da puntos ni ventajas. La racha no se guarda,
-- se calcula leyendo partidas. Idempotente: se puede correr más de una vez.

create table if not exists private.logros_jugador (
 user_id uuid not null references auth.users(id) on delete cascade,
 logro text not null check (logro in ('primera_mesa','primera_victoria','tres_al_hilo','mesa_grande','noche_larga','revancha','diez_noches','racha_4')),
 liga_id uuid references public.ligas(id) on delete cascade,
 sala_id uuid not null,
 obtenido_en timestamptz not null,
 check ((logro in ('diez_noches','racha_4')) = (liga_id is not null))
);
create unique index if not exists logros_jugador_unico
 on private.logros_jugador(user_id,logro,coalesce(liga_id,'00000000-0000-0000-0000-000000000000'::uuid));
create index if not exists logros_jugador_sala_idx on private.logros_jugador(user_id,sala_id);
alter table private.logros_jugador enable row level security;
revoke all on table private.logros_jugador from public,anon,authenticated;

-- Semana de lunes a domingo en hora de Argentina (Brasil comparte el huso).
create or replace function private.semana_ar(p_momento timestamptz) returns date
language sql stable set search_path='' as $$
 select pg_catalog.date_trunc('week',p_momento at time zone 'America/Argentina/Buenos_Aires')::date
$$;

-- Misma regla que ranking y MVP: todas las posiciones cerradas y, si es de club, el torneo terminado.
create or replace function private.partida_completa(p_sala uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.puntuacion_partidas where sala_id=p_sala)
  and not exists(select 1 from public.puntuacion_partidas where sala_id=p_sala and (finalizada_en is null or puesto is null))
  and not exists(select 1 from public.liga_partidas where sala_id=p_sala and finalizada_en is null)
$$;

create or replace function private.club_de_sala(p_sala uuid) returns uuid
language sql stable security definer set search_path='' as $$
 select t.liga_id from public.liga_partidas lp join public.liga_temporadas t on t.id=lp.temporada_id where lp.sala_id=p_sala
$$;

-- p_semanas: lunes distintos y ordenados. Una semana sin jugar no corta la racha; dos seguidas sí.
create or replace function private.racha_semanas(p_semanas date[],p_hoy date) returns jsonb
language plpgsql immutable set search_path='' as $$
declare w date; previa date; n integer:=0; mejor integer:=0; begin
 foreach w in array coalesce(p_semanas,'{}'::date[]) loop
  if previa is null or w-previa>14 then n:=1; else n:=n+1; end if;
  mejor:=greatest(mejor,n); previa:=w;
 end loop;
 if previa is null or p_hoy-previa>14 then n:=0; end if;
 return jsonb_build_object('actual',n,'mejor',mejor,
  'vence',case when n>0 then previa+20 end,
  'en_riesgo',n>0 and p_hoy-previa=14,
  'jugada_esta_semana',previa is not null and previa=p_hoy);
end; $$;

create or replace function private.racha_club(p_liga uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare hoy date:=private.semana_ar(pg_catalog.now()); begin
 return jsonb_build_object(
  'club',private.racha_semanas(array(
    select distinct private.semana_ar(lp.finalizada_en) from public.liga_partidas lp
    join public.liga_temporadas t on t.id=lp.temporada_id
    where t.liga_id=p_liga and lp.finalizada_en is not null order by 1),hoy),
  'mia',private.racha_semanas(array(
    select distinct private.semana_ar(lp.finalizada_en) from public.liga_partidas lp
    join public.liga_temporadas t on t.id=lp.temporada_id and t.liga_id=p_liga
    join public.puntuacion_partidas p on p.sala_id=lp.sala_id and p.user_id=auth.uid() and p.finalizada_en is not null
    where lp.finalizada_en is not null order by 1),hoy));
end; $$;

create or replace function private.otorgar_logros_sala(p_sala uuid) returns void
language plpgsql security definer set search_path='' as $$
declare club uuid; fin_club timestamptz; r record; begin
 if not private.partida_completa(p_sala) then return; end if;
 club:=private.club_de_sala(p_sala);
 select finalizada_en into fin_club from public.liga_partidas where sala_id=p_sala;
 for r in select p.user_id,p.puesto,p.jugadores,p.finalizada_en,coalesce(p.duracion_ms,lp.duracion_ms) as duracion
   from public.puntuacion_partidas p left join public.liga_partidas lp on lp.sala_id=p.sala_id
   where p.sala_id=p_sala loop
  insert into private.logros_jugador(user_id,logro,sala_id,obtenido_en) values(r.user_id,'primera_mesa',p_sala,r.finalizada_en) on conflict do nothing;
  if r.duracion>=10800000 then
   insert into private.logros_jugador(user_id,logro,sala_id,obtenido_en) values(r.user_id,'noche_larga',p_sala,r.finalizada_en) on conflict do nothing;
  end if;
  -- Con dos jugadores es fácil sumar victorias con dos celulares: no cuentan.
  if r.puesto=1 and r.jugadores>=3 then
   insert into private.logros_jugador(user_id,logro,sala_id,obtenido_en) values(r.user_id,'primera_victoria',p_sala,r.finalizada_en) on conflict do nothing;
   if r.jugadores>=7 then
    insert into private.logros_jugador(user_id,logro,sala_id,obtenido_en) values(r.user_id,'mesa_grande',p_sala,r.finalizada_en) on conflict do nothing;
   end if;
   if (select count(*)=3 and bool_and(x.puesto=1) from (
     select p.puesto from public.puntuacion_partidas p
     where p.user_id=r.user_id and p.jugadores>=3 and p.finalizada_en is not null
       and (p.finalizada_en,p.sala_id)<=(r.finalizada_en,p_sala) and private.partida_completa(p.sala_id)
     order by p.finalizada_en desc,p.sala_id desc limit 3) x) then
    insert into private.logros_jugador(user_id,logro,sala_id,obtenido_en) values(r.user_id,'tres_al_hilo',p_sala,r.finalizada_en) on conflict do nothing;
   end if;
  end if;
  if club is not null and exists(select 1 from public.liga_miembros where liga_id=club and user_id=r.user_id and activo) then
   if (select count(*) from public.puntuacion_partidas p
     join public.liga_partidas lp on lp.sala_id=p.sala_id and lp.finalizada_en is not null
     join public.liga_temporadas t on t.id=lp.temporada_id and t.liga_id=club
     where p.user_id=r.user_id and p.finalizada_en is not null and (lp.finalizada_en,lp.sala_id)<=(fin_club,p_sala))>=10 then
    insert into private.logros_jugador(user_id,logro,liga_id,sala_id,obtenido_en) values(r.user_id,'diez_noches',club,p_sala,r.finalizada_en) on conflict do nothing;
   end if;
   if (private.racha_semanas(array(
     select distinct private.semana_ar(lp.finalizada_en) from public.puntuacion_partidas p
     join public.liga_partidas lp on lp.sala_id=p.sala_id and lp.finalizada_en is not null
     join public.liga_temporadas t on t.id=lp.temporada_id and t.liga_id=club
     where p.user_id=r.user_id and p.finalizada_en is not null and (lp.finalizada_en,lp.sala_id)<=(fin_club,p_sala) order by 1),
     private.semana_ar(fin_club))->>'actual')::integer>=4 then
    insert into private.logros_jugador(user_id,logro,liga_id,sala_id,obtenido_en) values(r.user_id,'racha_4',club,p_sala,r.finalizada_en) on conflict do nothing;
   end if;
   -- Revancha: mismo filtro que rivalidades (socios activos con cuenta). No se guarda el rival.
   if r.jugadores>=3 and exists(
     select 1 from public.puntuacion_partidas v
     join auth.users u on u.id=v.user_id and u.is_anonymous is false
     join public.liga_miembros m on m.liga_id=club and m.user_id=v.user_id and m.activo
     where v.sala_id=p_sala and v.user_id<>r.user_id and r.puesto<v.puesto
       and (select count(*)=3 and bool_and(previas.rival<previas.propio) from (
         select pv.puesto as rival,pu.puesto as propio from public.puntuacion_partidas pu
         join public.puntuacion_partidas pv on pv.sala_id=pu.sala_id and pv.user_id=v.user_id and pv.finalizada_en is not null
         join public.liga_partidas lp on lp.sala_id=pu.sala_id and lp.finalizada_en is not null
         join public.liga_temporadas t on t.id=lp.temporada_id and t.liga_id=club
         where pu.user_id=r.user_id and pu.finalizada_en is not null and (lp.finalizada_en,lp.sala_id)<(fin_club,p_sala)
         order by lp.finalizada_en desc,lp.sala_id desc limit 3) previas)) then
    insert into private.logros_jugador(user_id,logro,sala_id,obtenido_en) values(r.user_id,'revancha',p_sala,r.finalizada_en) on conflict do nothing;
   end if;
  end if;
 end loop;
end; $$;

-- Corre al final de la transacción que cierra la partida, sin tocar accion_mesa.
-- Un error acá nunca puede impedir que una partida termine.
create or replace function private.logros_al_finalizar() returns trigger
language plpgsql security definer set search_path='' as $$ begin
 begin
  perform private.otorgar_logros_sala(new.sala_id);
 exception when others then
  raise warning 'LOGROS_NO_OTORGADOS %: %',new.sala_id,sqlerrm;
 end;
 return null;
end; $$;
drop trigger if exists logros_puntuacion on public.puntuacion_partidas;
create constraint trigger logros_puntuacion after insert or update of finalizada_en,puesto on public.puntuacion_partidas
 deferrable initially deferred for each row when (new.finalizada_en is not null) execute function private.logros_al_finalizar();
drop trigger if exists logros_liga_partida on public.liga_partidas;
create constraint trigger logros_liga_partida after insert or update of finalizada_en on public.liga_partidas
 deferrable initially deferred for each row when (new.finalizada_en is not null) execute function private.logros_al_finalizar();

revoke all on function private.semana_ar(timestamptz),private.partida_completa(uuid),private.club_de_sala(uuid),
 private.racha_semanas(date[],date),private.racha_club(uuid),private.otorgar_logros_sala(uuid),private.logros_al_finalizar()
 from public,anon,authenticated;

create or replace function public.mis_logros() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare yo uuid:=auth.uid(); begin
 if yo is null then raise exception 'SESION_REQUERIDA'; end if;
 return jsonb_build_object(
  'personales',coalesce((select jsonb_agg(jsonb_build_object('id',g.logro,'obtenido_en',g.obtenido_en) order by g.obtenido_en,g.logro)
    from private.logros_jugador g where g.user_id=yo and g.liga_id is null),'[]'::jsonb),
  'clubes',coalesce((select jsonb_agg(jsonb_build_object('liga_id',l.id,'nombre',l.nombre,
    'noches',(select count(*) from public.puntuacion_partidas p
      join public.liga_partidas lp on lp.sala_id=p.sala_id and lp.finalizada_en is not null
      join public.liga_temporadas t on t.id=lp.temporada_id and t.liga_id=l.id
      where p.user_id=yo and p.finalizada_en is not null),
    'racha',private.racha_club(l.id)->'mia',
    'logros',coalesce((select jsonb_agg(jsonb_build_object('id',g.logro,'obtenido_en',g.obtenido_en) order by g.obtenido_en,g.logro)
      from private.logros_jugador g where g.user_id=yo and g.liga_id=l.id),'[]'::jsonb)) order by l.nombre,l.id)
   from public.ligas l where l.estado='activa'
    and exists(select 1 from public.liga_miembros m where m.liga_id=l.id and m.user_id=yo and m.activo)),'[]'::jsonb));
end; $$;
revoke all on function public.mis_logros() from public,anon;
grant execute on function public.mis_logros() to authenticated;

-- Envoltorios (mismo patrón que rivalidades y feed), protegidos para poder re-ejecutar.
do $$ begin
 if to_regprocedure('private.detalle_liga_sin_rachas(uuid,uuid)') is null then
  alter function public.detalle_liga(uuid,uuid) set schema private;
  alter function private.detalle_liga(uuid,uuid) rename to detalle_liga_sin_rachas;
 end if;
 if to_regprocedure('private.recap_partida_sin_logros(uuid)') is null then
  alter function public.recap_partida(uuid) set schema private;
  alter function private.recap_partida(uuid) rename to recap_partida_sin_logros;
 end if;
end $$;
revoke all on function private.detalle_liga_sin_rachas(uuid,uuid),private.recap_partida_sin_logros(uuid) from public,anon,authenticated;

create or replace function public.detalle_liga(p_liga uuid,p_temporada uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare resultado jsonb; begin
 resultado:=private.detalle_liga_sin_rachas(p_liga,p_temporada);
 return resultado||jsonb_build_object('racha',private.racha_club(p_liga));
end; $$;
revoke all on function public.detalle_liga(uuid,uuid) from public,anon;
grant execute on function public.detalle_liga(uuid,uuid) to authenticated;

create or replace function public.recap_partida(p_sala uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r jsonb; club uuid; logros jsonb; racha jsonb; begin
 r:=private.recap_partida_sin_logros(p_sala);
 select coalesce(jsonb_agg(jsonb_build_object('id',g.logro,'liga_id',g.liga_id) order by g.logro),'[]'::jsonb) into logros
  from private.logros_jugador g where g.user_id=auth.uid() and g.sala_id=p_sala;
 club:=private.club_de_sala(p_sala);
 if club is not null and private.puede_ver_liga(club) then
  racha:=private.racha_club(club)||jsonb_build_object('liga_id',club,'nombre',(select nombre from public.ligas where id=club));
 end if;
 return r||jsonb_build_object('logros_nuevos',logros,'racha',racha);
end; $$;
revoke all on function public.recap_partida(uuid) from public,anon;
grant execute on function public.recap_partida(uuid) to authenticated;

-- Una sola vez: los veteranos reciben sus logros con la fecha real (en orden, para que "primera" sea la primera).
do $$ declare s record; begin
 for s in select sala_id from public.puntuacion_partidas where finalizada_en is not null
   group by sala_id order by max(finalizada_en),sala_id loop
  perform private.otorgar_logros_sala(s.sala_id);
 end loop;
end $$;
commit;
notify pgrst, 'reload schema';
