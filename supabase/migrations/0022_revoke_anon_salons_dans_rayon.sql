-- T10 (audit technique 2026-07-27) : depuis la migration 0018, `anon` n'a
-- plus accès direct à la table `salons` (RLS restreinte à `authenticated` +
-- vues publiques dédiées). `salons_dans_rayon` (sécurité "invoker", pas
-- "definer") reste pourtant accordée à `anon` et sélectionne `adresse` —
-- permission fantôme aujourd'hui sans effet (RLS bloque tout pour `anon`),
-- mais qui redeviendrait dangereuse au moindre changement futur de policy sur
-- `salons`. Le site vitrine utilise les vues dédiées (`salons_annuaire_public`,
-- migration 0018), jamais cette fonction.

revoke execute on function public.salons_dans_rayon(double precision, double precision, double precision, integer)
  from anon;
