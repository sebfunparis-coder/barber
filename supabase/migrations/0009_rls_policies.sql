-- Row Level Security : active la protection sur toutes les tables métier,
-- puis définit qui peut lire/écrire quoi selon le rôle (client / salon_owner).

alter table public.profiles enable row level security;
alter table public.salons enable row level security;
alter table public.prestations enable row level security;
alter table public.disponibilites enable row level security;
alter table public.blocages enable row level security;
alter table public.reservations enable row level security;
alter table public.avis enable row level security;

-- ============================================================
-- profiles
-- ============================================================

-- Chacun voit son propre profil.
create policy "profiles_select_self"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

-- Un salon_owner peut voir le profil (nom, téléphone) d'un client qui a
-- réservé dans l'un de ses salons, pour pouvoir le contacter si besoin.
create policy "profiles_select_par_salon_owner"
  on public.profiles for select
  to authenticated
  using (
    exists (
      select 1
      from public.reservations r
      join public.salons s on s.id = r.salon_id
      where r.client_id = profiles.id
        and s.owner_id = auth.uid()
    )
  );

-- Chacun ne peut modifier que son propre profil.
create policy "profiles_update_self"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- (Aucune policy insert : la ligne profiles est créée par le trigger
-- on_auth_user_created, qui s'exécute avec les droits du propriétaire de la
-- table et n'est donc pas soumis à RLS.)

-- ============================================================
-- salons
-- ============================================================

-- Lecture publique : la carte doit fonctionner pour un visiteur non connecté.
create policy "salons_select_public"
  on public.salons for select
  to anon, authenticated
  using (true);

-- Un utilisateur connecté peut créer un salon dont il est le propriétaire
-- (auto-inscription). L'import OSM se fait via la clé service_role, qui
-- contourne RLS et n'a donc pas besoin de policy dédiée.
create policy "salons_insert_owner"
  on public.salons for insert
  to authenticated
  with check (owner_id = auth.uid());

create policy "salons_update_owner"
  on public.salons for update
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy "salons_delete_owner"
  on public.salons for delete
  to authenticated
  using (owner_id = auth.uid());

-- ============================================================
-- prestations
-- ============================================================

create policy "prestations_select_public"
  on public.prestations for select
  to anon, authenticated
  using (true);

create policy "prestations_gestion_owner"
  on public.prestations for all
  to authenticated
  using (
    exists (select 1 from public.salons s where s.id = prestations.salon_id and s.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.salons s where s.id = prestations.salon_id and s.owner_id = auth.uid())
  );

-- ============================================================
-- disponibilites
-- ============================================================

create policy "disponibilites_select_public"
  on public.disponibilites for select
  to anon, authenticated
  using (true);

create policy "disponibilites_gestion_owner"
  on public.disponibilites for all
  to authenticated
  using (
    exists (select 1 from public.salons s where s.id = disponibilites.salon_id and s.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.salons s where s.id = disponibilites.salon_id and s.owner_id = auth.uid())
  );

-- ============================================================
-- blocages
-- ============================================================

create policy "blocages_select_public"
  on public.blocages for select
  to anon, authenticated
  using (true);

create policy "blocages_gestion_owner"
  on public.blocages for all
  to authenticated
  using (
    exists (select 1 from public.salons s where s.id = blocages.salon_id and s.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.salons s where s.id = blocages.salon_id and s.owner_id = auth.uid())
  );

-- ============================================================
-- reservations
-- ============================================================

create policy "reservations_select_client"
  on public.reservations for select
  to authenticated
  using (client_id = auth.uid());

create policy "reservations_select_owner"
  on public.reservations for select
  to authenticated
  using (
    exists (select 1 from public.salons s where s.id = reservations.salon_id and s.owner_id = auth.uid())
  );

-- Un client ne peut réserver que pour lui-même, et uniquement sur un salon
-- "reservable" : c'est ici que la règle d'or du projet ("jamais réserver un
-- salon non partenaire") est appliquée au niveau base de données.
create policy "reservations_insert_client"
  on public.reservations for insert
  to authenticated
  with check (
    client_id = auth.uid()
    and exists (
      select 1 from public.salons s
      where s.id = reservations.salon_id
        and s.statut = 'reservable'
    )
  );

create policy "reservations_update_client"
  on public.reservations for update
  to authenticated
  using (client_id = auth.uid())
  with check (client_id = auth.uid());

create policy "reservations_update_owner"
  on public.reservations for update
  to authenticated
  using (
    exists (select 1 from public.salons s where s.id = reservations.salon_id and s.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.salons s where s.id = reservations.salon_id and s.owner_id = auth.uid())
  );

-- ============================================================
-- avis
-- ============================================================

create policy "avis_select_public"
  on public.avis for select
  to anon, authenticated
  using (true);

-- Un client ne peut laisser un avis que sur une réservation qui lui
-- appartient, rattachée au bon salon, et déjà marquée "terminee".
create policy "avis_insert_client"
  on public.avis for insert
  to authenticated
  with check (
    client_id = auth.uid()
    and exists (
      select 1 from public.reservations r
      where r.id = avis.reservation_id
        and r.client_id = auth.uid()
        and r.salon_id = avis.salon_id
        and r.statut = 'terminee'
    )
  );

create policy "avis_update_client"
  on public.avis for update
  to authenticated
  using (client_id = auth.uid())
  with check (client_id = auth.uid());

create policy "avis_delete_client"
  on public.avis for delete
  to authenticated
  using (client_id = auth.uid());
