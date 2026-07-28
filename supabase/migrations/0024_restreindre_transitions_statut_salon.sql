-- T12 (audit technique 2026-07-27) : pour un salon propriétaire, la fonction
-- autorisait n'importe quelle transition vers confirmee/refusee/terminee/
-- annulee sans vérifier le statut de départ (ex. repasser une réservation
-- "annulee" à "terminee"). Combiné à un compte client complice, ça pourrait
-- en théorie gonfler artificiellement le palier partenaire ou la fidélité.
-- On restreint désormais aux transitions métier réelles : "en_attente" est le
-- seul état de départ qui autorise confirmee/refusee ; "confirmee" est le
-- seul qui autorise terminee/annulee ; terminee/refusee/annulee sont des
-- états finaux. Compatible avec l'existant : le bouton "Marquer comme
-- terminé" ne part que de "confirmee" (app/(salon)/(tabs)/reservations.tsx).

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
    if old.statut in ('terminee', 'refusee', 'annulee') then
      raise exception 'Cette réservation est dans un état final ("%"), aucune transition n''est plus possible.', old.statut;
    elsif old.statut = 'en_attente' and new.statut not in ('confirmee', 'refusee') then
      raise exception 'Depuis "en_attente", un salon ne peut passer une réservation qu''à "confirmee" ou "refusee".';
    elsif old.statut = 'confirmee' and new.statut not in ('terminee', 'annulee') then
      raise exception 'Depuis "confirmee", un salon ne peut passer une réservation qu''à "terminee" ou "annulee".';
    end if;
  elsif auth.uid() = new.client_id then
    if new.statut <> 'annulee' or old.statut not in ('en_attente', 'confirmee') then
      raise exception 'Un client ne peut qu''annuler une réservation en attente ou confirmée.';
    end if;
  end if;

  return new;
end;
$$;
