-- Phase 7 — Monétisation : le modèle passe d'une commission en pourcentage à
-- un montant FIXE de 1 € par réservation prise via l'app, en plus de
-- l'abonnement salon (5 €/mois) qui débloque le statut "réservable".
-- Le référencement (fiche + visibilité carte) reste gratuit dans tous les cas.

-- Montant de commission fixe appliqué aux nouvelles réservations de ce salon,
-- et identifiants Stripe nécessaires pour relier le salon à son abonnement.
alter table public.salons
  add column if not exists commission_fixe numeric(10, 2) not null default 1.00,
  add column if not exists stripe_customer_id text,
  add column if not exists stripe_subscription_id text;

-- montant_commission n'est plus une colonne générée à partir d'un pourcentage :
-- c'est désormais une valeur figée au moment de la réservation, comme prix et
-- prestation_nom (permet un montant fixe, indépendant du prix de la prestation).
alter table public.reservations
  drop column if exists montant_commission;

alter table public.reservations
  add column montant_commission numeric(10, 2) not null default 1.00;

-- taux_commission (pourcentage) n'est plus utilisé par le nouveau modèle.
-- On le laisse en base pour ne pas casser les lignes déjà insérées, mais il
-- devient optionnel pour les nouvelles réservations.
alter table public.reservations
  alter column taux_commission drop not null;

-- Le trigger d'immutabilité (migration 0007) vérifiait taux_commission ; on le
-- fait désormais porter sur montant_commission, qui est la valeur qui compte
-- réellement dans le nouveau modèle.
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
    or new.montant_commission <> old.montant_commission
  then
    raise exception
      'Les informations de la réservation (client, salon, prestation, créneau, prix, commission) ne peuvent pas être modifiées après sa création.';
  end if;
  return new;
end;
$$;
