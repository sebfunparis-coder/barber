-- Palier partenaire (promis sur le site vitrine, jamais implémenté) : dès 40
-- RDV pris via la plateforme et validés (terminés) sur le mois en cours pour
-- un salon donné, la commission de ce salon est réduite de moitié. On compte
-- sur le mois de la date du rendez-vous (`debut`), pas la date à laquelle il
-- a été marqué "terminee" — c'est le volume d'activité du mois qui compte.

create or replace function public.rdv_valides_mois_courant(p_salon_id uuid)
returns integer
language sql
stable
security definer set search_path = public
as $$
  select count(*)::integer
  from public.reservations
  where salon_id = p_salon_id
    and statut = 'terminee'
    and date_trunc('month', debut) = date_trunc('month', now());
$$;

grant execute on function public.rdv_valides_mois_courant(uuid) to authenticated, anon;

-- Seuil de déclenchement du palier, centralisé pour rester cohérent entre
-- le calcul de la commission et l'affichage de la progression dans l'app.
create or replace function public.seuil_palier_partenaire()
returns integer
language sql
immutable
as $$
  select 40;
$$;

grant execute on function public.seuil_palier_partenaire() to authenticated, anon;
