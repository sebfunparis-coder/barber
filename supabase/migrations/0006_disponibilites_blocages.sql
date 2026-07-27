-- Table disponibilites : règles d'ouverture hebdomadaires récurrentes par salon.
-- jour_semaine : 0 = lundi ... 6 = dimanche.
create table public.disponibilites (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id) on delete cascade,
  jour_semaine smallint not null check (jour_semaine between 0 and 6),
  heure_debut time not null,
  heure_fin time not null,
  created_at timestamptz not null default now(),
  constraint disponibilites_horaires_valides check (heure_fin > heure_debut)
);

create index disponibilites_salon_id_idx on public.disponibilites (salon_id);

-- Table blocages : exceptions ponctuelles (congés, fermeture exceptionnelle,
-- blocage manuel d'un créneau) qui viennent en déduction des disponibilites.
create table public.blocages (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id) on delete cascade,
  debut timestamptz not null,
  fin timestamptz not null,
  motif text,
  created_at timestamptz not null default now(),
  constraint blocages_periode_valide check (fin > debut)
);

create index blocages_salon_id_idx on public.blocages (salon_id);
