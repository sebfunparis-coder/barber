-- Table salons : cœur du projet. Le champ "statut" porte la distinction
-- affiché (importé OSM, non réservable) / réservable (onboardé, bouton Réserver actif).
create table public.salons (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles (id) on delete set null,
  nom text not null,
  description text,
  adresse text,
  ville text,
  code_postal text,
  telephone text,
  site_web text,
  location geography(Point, 4326) not null,
  statut text not null default 'affiche' check (statut in ('affiche', 'reservable')),
  statut_abonnement text not null default 'gratuit' check (statut_abonnement in ('gratuit', 'actif', 'expire')),
  date_fin_abonnement timestamptz,
  taux_commission numeric(5, 2) not null default 10.00,
  source text not null default 'manuel' check (source in ('osm_import', 'manuel', 'auto_inscription')),
  osm_id bigint unique,
  horaires jsonb,
  photo_couverture_url text,
  note_moyenne numeric(2, 1) not null default 0,
  nombre_avis integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Règle d'or du projet : un salon "réservable" doit obligatoirement avoir un
  -- propriétaire. Un salon importé OSM sans propriétaire ne peut donc jamais
  -- passer réservable par erreur.
  constraint salons_reservable_a_un_proprietaire
    check (statut = 'affiche' or owner_id is not null)
);

-- Index géospatial : indispensable pour que la recherche "salons dans un rayon
-- de X km" (fonction salons_dans_rayon, migration 0010) reste performante.
create index salons_location_idx on public.salons using gist (location);
create index salons_statut_idx on public.salons (statut);
create index salons_owner_id_idx on public.salons (owner_id);

create trigger salons_set_updated_at
  before update on public.salons
  for each row execute function public.set_updated_at();
