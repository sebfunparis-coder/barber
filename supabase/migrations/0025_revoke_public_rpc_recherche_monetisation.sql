-- Correctif suite à vérification post-migrations 0019/0022/0023 (T02/T10/T11) :
-- `CREATE FUNCTION` accorde `EXECUTE` à `PUBLIC` par défaut sur ce projet
-- (l'hypothèse inverse, mentionnée dans le ticket T09, s'est révélée fausse à
-- la vérification — seul un `revoke ... from public` explicite bloque
-- vraiment un rôle, `revoke ... from anon` seul ne suffit pas tant que
-- `public` reste accordé). Confirmé par test direct : `anon` pouvait encore
-- appeler `rdv_valides_mois_courant`/`salons_dans_rayon`/`salons_recherche_nom`
-- après les migrations précédentes (RLS empêchait la fuite de données réelles,
-- mais le droit d'exécution fantôme restait).

revoke execute on function public.rdv_valides_mois_courant(uuid) from public;
revoke execute on function public.palier_atteint(uuid) from public;
revoke execute on function public.salons_dans_rayon(double precision, double precision, double precision, integer)
  from public;
revoke execute on function public.salons_recherche_nom(double precision, double precision, text, double precision)
  from public;

grant execute on function public.rdv_valides_mois_courant(uuid) to authenticated;
grant execute on function public.palier_atteint(uuid) to authenticated;
grant execute on function public.salons_dans_rayon(double precision, double precision, double precision, integer)
  to authenticated;
grant execute on function public.salons_recherche_nom(double precision, double precision, text, double precision)
  to authenticated;
