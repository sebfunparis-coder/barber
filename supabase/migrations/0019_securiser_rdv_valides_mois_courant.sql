-- T02 (audit technique 2026-07-27) : `rdv_valides_mois_courant` était `security
-- definer`, prenait un `p_salon_id` arbitraire sans vérifier que l'appelant en
-- est propriétaire, et était accordée à `anon` — n'importe qui pouvait dumper
-- le volume d'activité mensuel exact de n'importe quel salon (donnée
-- commerciale sensible). On restreint la fonction détaillée au propriétaire,
-- et on introduit une version booléenne (`palier_atteint`) sans donnée
-- chiffrée, utilisable par un client lors du calcul de commission d'une
-- réservation (`services/supabase/monetisation.ts::calculerCommission`).

create or replace function public.rdv_valides_mois_courant(p_salon_id uuid)
returns integer
language plpgsql
stable
security definer set search_path = public
as $$
declare
  v_est_proprietaire boolean;
begin
  v_est_proprietaire := exists (
    select 1 from public.salons where id = p_salon_id and owner_id = auth.uid()
  );
  if not v_est_proprietaire then
    return null;
  end if;

  return (
    select count(*)::integer
    from public.reservations
    where salon_id = p_salon_id
      and statut = 'terminee'
      and date_trunc('month', debut) = date_trunc('month', now())
  );
end;
$$;

revoke execute on function public.rdv_valides_mois_courant(uuid) from anon;
grant execute on function public.rdv_valides_mois_courant(uuid) to authenticated;

-- Version sans donnée chiffrée : dit seulement si le palier est atteint,
-- exploitable par n'importe quel client authentifié au moment de réserver
-- (il n'a pas besoin de connaître le volume exact, juste la commission qui en
-- résulte).
create or replace function public.palier_atteint(p_salon_id uuid)
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select count(*) >= public.seuil_palier_partenaire()
  from public.reservations
  where salon_id = p_salon_id
    and statut = 'terminee'
    and date_trunc('month', debut) = date_trunc('month', now());
$$;

grant execute on function public.palier_atteint(uuid) to authenticated;
