-- Table prestations : services proposés par un salon (nom, durée, prix).
create table public.prestations (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id) on delete cascade,
  nom text not null,
  description text,
  duree_minutes integer not null check (duree_minutes > 0),
  prix numeric(10, 2) not null check (prix >= 0),
  -- Permet de masquer une prestation sans la supprimer, pour ne pas casser
  -- l'historique des réservations passées qui la référencent.
  actif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index prestations_salon_id_idx on public.prestations (salon_id);

create trigger prestations_set_updated_at
  before update on public.prestations
  for each row execute function public.set_updated_at();
