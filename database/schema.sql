-- Executar a PostgreSQL de Supabase. Les dades inicials es carreguen a part.
begin;
create schema yqea_priv;
revoke all on schema yqea_priv from public;
grant usage on schema yqea_priv to authenticated, anon;

create table public.grups (
  id uuid primary key default gen_random_uuid(),
  codi text not null unique check (codi ~ '^[A-Z0-9-]{1,20}$'),
  nom text not null check (length(btrim(nom)) between 1 and 100)
);
create table public.perfils (
  id uuid primary key references auth.users(id) on delete restrict,
  nom text not null check (length(btrim(nom)) between 1 and 100)
);
create table public.membres_grup (
  id uuid primary key default gen_random_uuid(),
  grup_id uuid not null references public.grups,
  user_id uuid not null references public.perfils,
  rol text not null check (rol in ('administrador','lector')),
  unique (grup_id,user_id)
);
create index membres_usuari_idx on public.membres_grup(user_id);
create table public.ubicacions (
  id uuid primary key default gen_random_uuid(),
  grup_id uuid not null references public.grups,
  nom text not null check (length(btrim(nom)) between 1 and 120),
  unique (grup_id,nom), unique (id,grup_id)
);
create table public.tipus_dispositiu (
  id uuid primary key default gen_random_uuid(),
  prefix text not null unique check (prefix ~ '^[A-Z]{2,8}$'),
  nom text not null unique check (length(btrim(nom)) between 1 and 80),
  familia text not null check (familia in ('ordinador','xarxa','altres'))
);
create table public.categories_component (
  id uuid primary key default gen_random_uuid(),
  nom text not null unique check (length(btrim(nom)) between 1 and 80)
);
create table yqea_priv.comptadors (
  tipus_id uuid primary key references public.tipus_dispositiu,
  ultim bigint not null check (ultim > 0)
);
create table public.dispositius (
  id uuid primary key default gen_random_uuid(),
  codi text not null unique check (codi ~ '^YQEA-[A-Z]{2,8}-[0-9]{3,}$'),
  qr_token uuid not null default gen_random_uuid() unique,
  sace text check (length(btrim(sace)) between 1 and 64),
  tipus_id uuid not null references public.tipus_dispositiu,
  grup_id uuid not null references public.grups,
  ubicacio_id uuid,
  marca text check (length(btrim(marca)) between 1 and 100),
  model text check (length(btrim(model)) between 1 and 120),
  serie text check (length(btrim(serie)) between 1 and 120),
  estat text not null default 'Pendent de revisar' check (estat in ('Pendent de revisar','Operatiu','Requereix revisió','En reparació','Obsolet','Retirat')),
  us_recomanat text check (us_recomanat in ('Muntatge i manteniment','Administració de sistemes','Administració de xarxes','Reutilització','Reparació','Aprofitament de components','Retirada','Altres')),
  justificacio text check (length(justificacio) <= 4000),
  observacions text check (length(observacions) <= 4000),
  estat_fisic text check (length(estat_fisic) <= 1500),
  sistema_operatiu text check (length(sistema_operatiu) <= 200),
  arxivat_el timestamptz,
  creat timestamptz not null default now(),
  modificat timestamptz not null default now(),
  creat_per uuid references public.perfils,
  modificat_per uuid references public.perfils,
  foreign key (ubicacio_id,grup_id) references public.ubicacions(id,grup_id),
  unique (id,grup_id)
);
create unique index dispositius_sace_idx on public.dispositius(lower(btrim(sace))) where sace is not null;
create unique index dispositius_serie_idx on public.dispositius(lower(btrim(marca)),lower(btrim(serie))) where marca is not null and serie is not null;
create index dispositius_grup_idx on public.dispositius(grup_id,arxivat_el,estat,codi);
create index dispositius_ubicacio_idx on public.dispositius(ubicacio_id,grup_id);
create index dispositius_tipus_idx on public.dispositius(tipus_id);

create table public.components (
  id uuid primary key default gen_random_uuid(),
  dispositiu_id uuid not null references public.dispositius,
  categoria_id uuid not null references public.categories_component,
  marca text check (length(marca) <= 100),
  model text check (length(model) <= 120),
  especificacio text check (length(especificacio) <= 1500),
  capacitat_gb numeric(12,2) check (capacitat_gb > 0),
  observacions text check (length(observacions) <= 4000),
  creat timestamptz not null default now(),
  modificat timestamptz not null default now()
);
create table public.caracteristiques_xarxa (
  id uuid primary key default gen_random_uuid(),
  dispositiu_id uuid not null unique references public.dispositius,
  ports smallint check (ports >= 0),
  ports_wan smallint check (ports_wan >= 0),
  ports_lan smallint check (ports_lan >= 0),
  tipus_ports text check (length(tipus_ports) <= 200),
  velocitat text check (length(velocitat) <= 200),
  poe boolean,
  wifi text check (length(wifi) <= 200),
  bandes text check (length(bandes) <= 200),
  firmware text check (length(firmware) <= 200),
  no_aplica text[] not null default '{}' check (no_aplica <@ array['ports','ports_wan','ports_lan','tipus_ports','velocitat','poe','wifi','bandes','firmware']),
  creat timestamptz not null default now(),
  modificat timestamptz not null default now(),
  check (ports is null or coalesce(ports_wan,0) + coalesce(ports_lan,0) <= ports)
);
create table public.incidencies (
  id uuid primary key default gen_random_uuid(),
  dispositiu_id uuid not null references public.dispositius,
  grup_id uuid not null references public.grups,
  responsable uuid,
  titol text not null check (length(btrim(titol)) between 1 and 160),
  descripcio text not null check (length(btrim(descripcio)) between 1 and 4000),
  prioritat text not null check (prioritat in ('Baixa','Mitjana','Alta','Crítica')),
  estat text not null default 'Oberta' check (estat in ('Oberta','En curs','Resolta')),
  resolucio text check (length(resolucio) <= 4000),
  data date not null default current_date,
  creat timestamptz not null default now(),
  modificat timestamptz not null default now(),
  foreign key (dispositiu_id,grup_id) references public.dispositius(id,grup_id),
  foreign key (grup_id,responsable) references public.membres_grup(grup_id,user_id),
  check (estat <> 'Resolta' or coalesce(length(btrim(resolucio)),0) > 0)
);
create table public.millores (
  id uuid primary key default gen_random_uuid(),
  dispositiu_id uuid not null references public.dispositius,
  titol text not null check (length(btrim(titol)) between 1 and 160),
  justificacio text not null check (length(btrim(justificacio)) between 1 and 4000),
  prioritat text not null check (prioritat in ('Baixa','Mitjana','Alta','Crítica')),
  estat text not null default 'Proposada' check (estat in ('Proposada','En curs','Aplicada','Descartada')),
  resultat text check (length(resultat) <= 4000),
  creat timestamptz not null default now(),
  modificat timestamptz not null default now()
);
create table public.revisions (
  id uuid primary key default gen_random_uuid(),
  dispositiu_id uuid not null references public.dispositius,
  responsable uuid references public.perfils,
  data date not null default current_date,
  comprovacio text not null check (length(btrim(comprovacio)) between 1 and 4000),
  resultat text not null check (resultat in ('Correcte','Amb incidències','Incorrecte','No concloent')),
  connectivitat text check (length(connectivitat) <= 1500),
  funcionament text check (length(funcionament) <= 1500),
  restabliment text check (restabliment in ('Fet','Pendent','No aplicable')),
  creat timestamptz not null default now()
);
create table public.fotografies (
  id uuid primary key default gen_random_uuid(),
  dispositiu_id uuid not null references public.dispositius,
  ruta text not null unique,
  descripcio text check (length(descripcio) <= 1000),
  categoria text not null check (categoria in ('Equip','Component','Avaria','Diagnosi','Manteniment','Revisió')),
  responsable uuid references public.perfils,
  creat timestamptz not null default now(),
  modificat timestamptz not null default now(),
  check (split_part(ruta,'/',1) = dispositiu_id::text and split_part(ruta,'/',2) = id::text || '.jpg' and split_part(ruta,'/',3) = '')
);
create table public.auditoria (
  id uuid primary key default gen_random_uuid(),
  dispositiu_id uuid not null references public.dispositius,
  grup_id uuid not null references public.grups,
  registre_id uuid not null,
  actor uuid references public.perfils,
  taula text not null,
  operacio text not null check (operacio in ('INSERT','UPDATE','DELETE')),
  abans jsonb,
  despres jsonb,
  data timestamptz not null default now()
);
create index auditoria_grup_data_idx on public.auditoria(grup_id,data desc);
create index auditoria_equip_data_idx on public.auditoria(dispositiu_id,data desc);
create index auditoria_actor_idx on public.auditoria(actor,data desc);
create index revisions_equip_data_idx on public.revisions(dispositiu_id,data desc);
create index components_equip_idx on public.components(dispositiu_id,categoria_id);
create index incidencies_equip_idx on public.incidencies(dispositiu_id,estat);
create index incidencies_responsable_idx on public.incidencies(grup_id,responsable);
create index millores_equip_idx on public.millores(dispositiu_id,estat);
create index fotografies_equip_idx on public.fotografies(dispositiu_id);
-- Índices de soporte para todas las claves foráneas usadas por el inventario.
create index if not exists components_categoria_idx on public.components(categoria_id);
create index if not exists dispositius_creat_per_idx on public.dispositius(creat_per);
create index if not exists dispositius_modificat_per_idx on public.dispositius(modificat_per);
create index if not exists fotografies_responsable_idx on public.fotografies(responsable);
create index if not exists incidencies_dispositiu_grup_fk_idx on public.incidencies(dispositiu_id,grup_id);
create index if not exists revisions_responsable_idx on public.revisions(responsable);
commit;
