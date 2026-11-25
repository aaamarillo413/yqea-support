begin;

create function yqea_priv.te_grup(p_grup uuid, p_admin boolean default false)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membres_grup m
    where m.grup_id=p_grup and m.user_id=(select auth.uid())
    and (not p_admin or m.rol='administrador'));
$$;
create function yqea_priv.te_equip(p_equip uuid, p_admin boolean default false)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.dispositius d
    where d.id=p_equip and yqea_priv.te_grup(d.grup_id,p_admin)
    and (not p_admin or d.arxivat_el is null));
$$;
create function yqea_priv.comparteix_grup(p_usuari uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_usuari=(select auth.uid()) or exists (
    select 1 from public.membres_grup m where m.user_id=p_usuari and yqea_priv.te_grup(m.grup_id));
$$;

create function yqea_priv.nou_codi() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_num bigint; v_prefix text;
begin
  if new.codi is null then
    select prefix into strict v_prefix from public.tipus_dispositiu where id=new.tipus_id;
    insert into yqea_priv.comptadors (tipus_id, ultim) values (new.tipus_id,1)
    on conflict (tipus_id) do update set ultim=yqea_priv.comptadors.ultim+1
    returning ultim into v_num;
    new.codi := 'YQEA-' || v_prefix || '-' || lpad(v_num::text,greatest(3,length(v_num::text)),'0');
  end if;
  new.creat_per := auth.uid();
  new.modificat_per := auth.uid();
  return new;
end $$;
create trigger dispositiu_identitat before insert on public.dispositius
for each row execute function yqea_priv.nou_codi();

create function yqea_priv.blinda_equip() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.id,new.codi,new.qr_token,new.tipus_id,new.grup_id,new.creat,new.creat_per)
     is distinct from (old.id,old.codi,old.qr_token,old.tipus_id,old.grup_id,old.creat,old.creat_per) then
    raise exception 'La identitat del dispositiu és permanent.' using errcode='23514';
  end if;
  new.modificat_per := auth.uid();
  return new;
end $$;
create trigger dispositiu_immutable before update on public.dispositius
for each row execute function yqea_priv.blinda_equip();

create function yqea_priv.valida_operatiu() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.estat='Operatiu' and not exists (
    select 1 from public.revisions r where r.dispositiu_id=new.id and r.resultat='Correcte') then
    raise exception 'Cal registrar una revisió amb resultat correcte.' using errcode='23514';
  end if;
  return new;
end $$;
create trigger dispositiu_operatiu before insert or update of estat on public.dispositius
for each row execute function yqea_priv.valida_operatiu();

create function yqea_priv.data_modificacio() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.modificat := now();
  return new;
end $$;
create function yqea_priv.atribueix() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.responsable := auth.uid();
  return new;
end $$;
create trigger revisio_autoria before insert on public.revisions for each row execute function yqea_priv.atribueix();
create trigger fotografia_autoria before insert on public.fotografies for each row execute function yqea_priv.atribueix();

create function yqea_priv.audita() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_registre jsonb; v_equip uuid; v_grup uuid;
begin
  v_registre := case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
  v_equip := coalesce((v_registre->>'dispositiu_id')::uuid,(v_registre->>'id')::uuid);
  select grup_id into strict v_grup from public.dispositius where id=v_equip;
  insert into public.auditoria(dispositiu_id,grup_id,registre_id,actor,taula,operacio,abans,despres)
  values (v_equip,v_grup,(v_registre->>'id')::uuid,auth.uid(),tg_table_name,tg_op,
    case when tg_op<>'INSERT' then to_jsonb(old)-'qr_token' end,
    case when tg_op<>'DELETE' then to_jsonb(new)-'qr_token' end);
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['grups','perfils','membres_grup','ubicacions','tipus_dispositiu','categories_component','dispositius','components','caracteristiques_xarxa','incidencies','millores','revisions','fotografies','auditoria'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated',t);
  end loop;
  foreach t in array array['dispositius','components','caracteristiques_xarxa','incidencies','millores','fotografies'] loop
    execute format('create trigger data_modificacio before update on public.%I for each row execute function yqea_priv.data_modificacio()',t);
  end loop;
  foreach t in array array['dispositius','components','caracteristiques_xarxa','incidencies','millores','revisions','fotografies'] loop
    execute format('create trigger historial after insert or update or delete on public.%I for each row execute function yqea_priv.audita()',t);
  end loop;
  foreach t in array array['components','caracteristiques_xarxa','incidencies','millores','revisions','fotografies'] loop
    execute format('create policy lectura on public.%I for select to authenticated using (yqea_priv.te_equip(dispositiu_id,false))',t);
    execute format('create policy alta on public.%I for insert to authenticated with check (yqea_priv.te_equip(dispositiu_id,true))',t);
  end loop;
  foreach t in array array['components','caracteristiques_xarxa','incidencies','millores','fotografies'] loop
    execute format('create policy edicio on public.%I for update to authenticated using (yqea_priv.te_equip(dispositiu_id,true)) with check (yqea_priv.te_equip(dispositiu_id,true))',t);
  end loop;
end $$;

create policy lectura on public.grups for select to authenticated using (yqea_priv.te_grup(id));
create policy lectura on public.perfils for select to authenticated using (yqea_priv.comparteix_grup(id));
create policy lectura on public.membres_grup for select to authenticated using (yqea_priv.te_grup(grup_id));
create policy lectura on public.ubicacions for select to authenticated using (yqea_priv.te_grup(grup_id));
create policy lectura on public.tipus_dispositiu for select to authenticated using (exists (select 1 from public.membres_grup where user_id=(select auth.uid())));
create policy lectura on public.categories_component for select to authenticated using (exists (select 1 from public.membres_grup where user_id=(select auth.uid())));
create policy lectura on public.dispositius for select to authenticated using (yqea_priv.te_grup(grup_id));
create policy alta on public.dispositius for insert to authenticated with check (yqea_priv.te_grup(grup_id,true));
create policy edicio on public.dispositius for update to authenticated using (yqea_priv.te_grup(grup_id,true)) with check (yqea_priv.te_grup(grup_id,true));
create policy lectura on public.auditoria for select to authenticated using (yqea_priv.te_grup(grup_id,true));
create policy esborra on public.fotografies for delete to authenticated using (yqea_priv.te_equip(dispositiu_id,true));

grant insert (sace,tipus_id,grup_id,ubicacio_id,marca,model,serie,estat,us_recomanat,justificacio,observacions,estat_fisic,sistema_operatiu)
  on public.dispositius to authenticated;
grant update (sace,ubicacio_id,marca,model,serie,estat,us_recomanat,justificacio,observacions,estat_fisic,sistema_operatiu,arxivat_el)
  on public.dispositius to authenticated;
grant insert (dispositiu_id,categoria_id,marca,model,especificacio,capacitat_gb,observacions),
      update (categoria_id,marca,model,especificacio,capacitat_gb,observacions) on public.components to authenticated;
grant insert (dispositiu_id,ports,ports_wan,ports_lan,tipus_ports,velocitat,poe,wifi,bandes,firmware,no_aplica),
      update (ports,ports_wan,ports_lan,tipus_ports,velocitat,poe,wifi,bandes,firmware,no_aplica) on public.caracteristiques_xarxa to authenticated;
grant insert (dispositiu_id,grup_id,responsable,titol,descripcio,prioritat,estat,resolucio,data),
      update (responsable,titol,descripcio,prioritat,estat,resolucio,data) on public.incidencies to authenticated;
grant insert (dispositiu_id,titol,justificacio,prioritat,estat,resultat),
      update (titol,justificacio,prioritat,estat,resultat) on public.millores to authenticated;
grant insert (dispositiu_id,data,comprovacio,resultat,connectivitat,funcionament,restabliment) on public.revisions to authenticated;
grant insert (id,dispositiu_id,ruta,descripcio,categoria),
      update (descripcio,categoria), delete on public.fotografies to authenticated;

-- El Data API només pot invocar l'embolcall. La funció privada projecta cinc camps.
create function yqea_priv.fitxa_qr(p_token uuid)
returns table(codi text, tipus text, marca text, model text, estat text)
language sql stable security definer set search_path = '' as $$
  select d.codi,t.nom,d.marca,d.model,d.estat
    from public.dispositius d inner join public.tipus_dispositiu t on t.id=d.tipus_id
    where d.qr_token=p_token;
$$;
create function public.fitxa_qr(p_token uuid)
returns table(codi text, tipus text, marca text, model text, estat text)
language sql stable set search_path = '' as $$
  select * from yqea_priv.fitxa_qr(p_token);
$$;
revoke all on function public.fitxa_qr(uuid) from public, anon, authenticated;
revoke all on all functions in schema yqea_priv from public, anon, authenticated;
grant execute on function public.fitxa_qr(uuid), yqea_priv.fitxa_qr(uuid) to anon, authenticated;
grant execute on function yqea_priv.te_grup(uuid,boolean), yqea_priv.te_equip(uuid,boolean), yqea_priv.comparteix_grup(uuid) to authenticated;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('yqea-evidencies','yqea-evidencies',false,2097152,array['image/jpeg']);

create function yqea_priv.pot_foto(p_ruta text, p_admin boolean)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.fotografies f
                where f.ruta=p_ruta and yqea_priv.te_equip(f.dispositiu_id,p_admin));
$$;
revoke all on function yqea_priv.pot_foto(text,boolean) from public, anon, authenticated;
grant execute on function yqea_priv.pot_foto(text,boolean) to authenticated;
create policy yqea_foto_llegir on storage.objects for select to authenticated
using (bucket_id='yqea-evidencies' and yqea_priv.pot_foto(name,false));
create policy yqea_foto_pujar on storage.objects for insert to authenticated
with check (bucket_id='yqea-evidencies' and yqea_priv.pot_foto(name,true));
create policy yqea_foto_esborrar on storage.objects for delete to authenticated
using (bucket_id='yqea-evidencies' and yqea_priv.pot_foto(name,true));

commit;
