-- Le site vitrine (salons.html, salon-detail.html) affiche désormais de
-- vraies données Supabase pour les visiteurs non connectés (clé anon,
-- publique par nature). Or la policy `salons_select_public` (migration 0009)
-- autorisait jusqu'ici `anon` à lire TOUTES les colonnes de `salons`, y
-- compris adresse/téléphone/site web — et `prestations_select_public`
-- laissait lire les prix. Ça n'avait jamais posé de problème tant que seule
-- l'app (toujours connectée, jamais "anon" en pratique) consommait ces
-- tables ; ça en pose un maintenant qu'un vrai visiteur anonyme du site peut
-- interroger l'API REST publique directement avec la clé anon. On corrige :
-- `anon` n'a plus accès direct aux tables (RLS restreinte à `authenticated`),
-- et deux vues dédiées, sans les colonnes sensibles, sont exposées à `anon`
-- à la place — la règle « inscription nécessaire pour les tarifs et les
-- coordonnées » est ainsi appliquée par la base, pas seulement visuellement
-- par un flou CSS contournable.

alter policy "salons_select_public" on public.salons to authenticated;
alter policy "prestations_select_public" on public.prestations to authenticated;

create or replace view public.salons_annuaire_public as
select id, nom, ville, statut, note_moyenne, nombre_avis, logo_url, description, horaires
from public.salons;

grant select on public.salons_annuaire_public to anon, authenticated;

create or replace view public.prestations_annuaire_public as
select id, salon_id, nom, duree_minutes
from public.prestations
where actif = true;

grant select on public.prestations_annuaire_public to anon, authenticated;
