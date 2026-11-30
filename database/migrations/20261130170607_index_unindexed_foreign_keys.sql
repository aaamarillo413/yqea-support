-- Índices de soporte para las claves foráneas detectadas por Database Advisor.
-- Cambio aditivo: no modifica registros ni políticas.
create index if not exists components_categoria_idx on public.components(categoria_id);
create index if not exists dispositius_creat_per_idx on public.dispositius(creat_per);
create index if not exists dispositius_modificat_per_idx on public.dispositius(modificat_per);
create index if not exists fotografies_responsable_idx on public.fotografies(responsable);
create index if not exists incidencies_dispositiu_grup_fk_idx on public.incidencies(dispositiu_id,grup_id);
create index if not exists revisions_responsable_idx on public.revisions(responsable);
