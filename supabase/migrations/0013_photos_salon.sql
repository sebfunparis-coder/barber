-- Logo + galerie de photos par salon (Supabase Storage, gratuit — voir guide
-- section 7.4). Un salon possède un logo unique (salons.logo_url) et une
-- galerie de photos (table photos_salon), toutes gérables uniquement par son
-- propriétaire, lisibles publiquement.

alter table public.salons
  add column if not exists logo_url text;

create table public.photos_salon (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id) on delete cascade,
  url text not null,
  created_at timestamptz not null default now()
);

create index photos_salon_salon_id_idx on public.photos_salon (salon_id);

alter table public.photos_salon enable row level security;

create policy "photos_salon_select_public"
  on public.photos_salon for select
  to anon, authenticated
  using (true);

create policy "photos_salon_gestion_owner"
  on public.photos_salon for all
  to authenticated
  using (
    exists (select 1 from public.salons s where s.id = photos_salon.salon_id and s.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.salons s where s.id = photos_salon.salon_id and s.owner_id = auth.uid())
  );

-- Bucket Storage : un dossier par salon (salons/{salon_id}/...), lecture
-- publique, écriture réservée au propriétaire du salon concerné.
insert into storage.buckets (id, name, public)
values ('salons', 'salons', true)
on conflict (id) do nothing;

create policy "salons_storage_lecture_publique"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'salons');

create policy "salons_storage_gestion_owner"
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'salons'
    and exists (
      select 1 from public.salons s
      where s.id::text = (storage.foldername(name))[1]
        and s.owner_id = auth.uid()
    )
  )
  with check (
    bucket_id = 'salons'
    and exists (
      select 1 from public.salons s
      where s.id::text = (storage.foldername(name))[1]
        and s.owner_id = auth.uid()
    )
  );
