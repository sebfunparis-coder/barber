-- T03 (audit technique 2026-07-27) : la migration 0018 a restreint la lecture
-- publique (`anon`) sur `salons`/`prestations` mais a oublié `disponibilites`
-- et `blocages` — n'importe qui avec la clé anon publique pouvait lire tous
-- les horaires d'ouverture et surtout `blocages.motif` (champ libre rempli
-- par les gérants, jamais pensé pour être public). Vérifié : le site vitrine
-- n'appelle jamais ces deux tables.

alter policy "disponibilites_select_public"
  on public.disponibilites
  to authenticated
  using (true);

alter policy "blocages_select_public"
  on public.blocages
  to authenticated
  using (true);
