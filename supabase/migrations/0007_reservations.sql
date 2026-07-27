-- Table reservations : cœur du tunnel de réservation.
-- prestation_nom et prix sont une copie figée au moment de la réservation :
-- si le salon modifie plus tard son tarif, l'historique des réservations passées
-- reste exact.
create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete cascade,
  salon_id uuid not null references public.salons (id) on delete cascade,
  prestation_id uuid references public.prestations (id) on delete set null,
  prestation_nom text not null,
  prix numeric(10, 2) not null check (prix >= 0),
  debut timestamptz not null,
  fin timestamptz not null,
  statut text not null default 'en_attente'
    check (statut in ('en_attente', 'confirmee', 'annulee', 'refusee', 'terminee')),
  -- Copie figée du taux de commission du salon au moment de la réservation.
  taux_commission numeric(5, 2) not null,
  montant_commission numeric(10, 2) generated always as (round(prix * taux_commission / 100, 2)) stored,
  notes_client text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reservations_periode_valide check (fin > debut)
);

create index reservations_salon_id_idx on public.reservations (salon_id);
create index reservations_client_id_idx on public.reservations (client_id);

create trigger reservations_set_updated_at
  before update on public.reservations
  for each row execute function public.set_updated_at();

-- Empêche en base deux réservations actives (en_attente ou confirmee) qui se
-- chevauchent sur un même salon : le double-booking est bloqué au niveau
-- données, pas seulement côté application.
alter table public.reservations
  add constraint reservations_pas_de_chevauchement
  exclude using gist (
    salon_id with =,
    tstzrange(debut, fin) with &&
  )
  where (statut in ('en_attente', 'confirmee'));

-- Les policies RLS (migration 0009) autorisent un client à modifier SA propre
-- ligne de réservation. RLS ne contrôle que la ligne, pas les colonnes : sans
-- garde-fou supplémentaire, ce même client pourrait aussi bien changer son
-- statut en "confirmee"/"terminee" ou modifier le prix. Les deux triggers
-- ci-dessous verrouillent ça au niveau base de données.

-- 1) Les champs figés à la création (montant, créneau, prestation...) ne
--    peuvent plus être modifiés ensuite, ni par le client ni par le salon.
create or replace function public.proteger_champs_immuables_reservation()
returns trigger
language plpgsql
as $$
begin
  if new.client_id <> old.client_id
    or new.salon_id <> old.salon_id
    or new.prestation_id is distinct from old.prestation_id
    or new.prestation_nom <> old.prestation_nom
    or new.prix <> old.prix
    or new.debut <> old.debut
    or new.fin <> old.fin
    or new.taux_commission <> old.taux_commission
  then
    raise exception
      'Les informations de la réservation (client, salon, prestation, créneau, prix, commission) ne peuvent pas être modifiées après sa création.';
  end if;
  return new;
end;
$$;

create trigger reservations_proteger_champs_immuables
  before update on public.reservations
  for each row execute function public.proteger_champs_immuables_reservation();

-- 2) Seules certaines transitions de statut sont autorisées, et seulement par
--    la bonne personne : le salon confirme/refuse/termine/annule, le client
--    ne peut qu'annuler sa propre réservation tant qu'elle n'est pas déjà
--    terminée/refusée/annulée.
create or replace function public.controler_transition_statut_reservation()
returns trigger
language plpgsql
as $$
declare
  v_est_proprietaire boolean;
begin
  if new.statut = old.statut then
    return new;
  end if;

  v_est_proprietaire := exists (
    select 1 from public.salons s
    where s.id = new.salon_id and s.owner_id = auth.uid()
  );

  if v_est_proprietaire then
    if new.statut not in ('confirmee', 'refusee', 'terminee', 'annulee') then
      raise exception 'Transition de statut invalide pour un salon : %', new.statut;
    end if;
  elsif auth.uid() = new.client_id then
    if new.statut <> 'annulee' or old.statut not in ('en_attente', 'confirmee') then
      raise exception 'Un client ne peut qu''annuler une réservation en attente ou confirmée.';
    end if;
  end if;

  return new;
end;
$$;

create trigger reservations_controler_transition_statut
  before update on public.reservations
  for each row execute function public.controler_transition_statut_reservation();
