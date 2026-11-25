-- Executar al SQL Editor amb un compte d'administració autoritzat.
-- Exportar el resultat a una ubicació privada. L'instant és coherent per a totes les taules.
select jsonb_build_object(
  'versio',1,
  'exportat',statement_timestamp(),
  'grups',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.grups t),
  'perfils',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.perfils t),
  'membres_grup',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.membres_grup t),
  'ubicacions',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.ubicacions t),
  'tipus_dispositiu',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.tipus_dispositiu t),
  'categories_component',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.categories_component t),
  'dispositius',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.dispositius t),
  'components',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.components t),
  'caracteristiques_xarxa',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.caracteristiques_xarxa t),
  'incidencies',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.incidencies t),
  'millores',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.millores t),
  'revisions',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.revisions t),
  'fotografies',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.fotografies t),
  'auditoria',(select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]') from public.auditoria t),
  'comptadors',(select coalesce(jsonb_agg(to_jsonb(t) order by tipus_id),'[]') from yqea_priv.comptadors t)
) as copia_privada;
