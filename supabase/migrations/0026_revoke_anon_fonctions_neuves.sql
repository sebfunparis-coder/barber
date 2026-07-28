-- Correctif du correctif (0025) : le vrai mécanisme, confirmé en interrogeant
-- pg_proc.proacl, n'est pas un accès `PUBLIC` implicite mais des privilèges
-- par défaut du projet Supabase (`alter default privileges ... grant execute
-- on functions to anon, authenticated` sur le schéma `public`) : toute
-- fonction *nouvellement créée* dans `public` reçoit automatiquement
-- `anon=X` dans son ACL, qu'on l'ait demandé ou non. `palier_atteint` et
-- `salons_recherche_nom` sont des fonctions neuves (migrations 0019/0023) —
-- contrairement à `rdv_valides_mois_courant`/`salons_dans_rayon`, qui
-- existaient déjà et dont l'ACL (avec l'ancien `anon` explicite de leur
-- création d'origine) a été correctement modifiée par un simple
-- `revoke ... from anon` dans 0019/0022. Il suffit donc de faire pareil ici.

revoke execute on function public.palier_atteint(uuid) from anon;
revoke execute on function public.salons_recherche_nom(double precision, double precision, text, double precision)
  from anon;
