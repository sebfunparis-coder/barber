-- Table avis : notes et commentaires. Chaque avis est rattaché à une réservation
-- réelle (reservation_id) pour empêcher un client de noter un salon sans y être
-- jamais allé.
create table public.avis (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id) on delete cascade,
  client_id uuid not null references public.profiles (id) on delete cascade,
  reservation_id uuid references public.reservations (id) on delete set null,
  note smallint not null check (note between 1 and 5),
  commentaire text,
  created_at timestamptz not null default now(),
  unique (client_id, reservation_id)
);

create index avis_salon_id_idx on public.avis (salon_id);

-- Maintient salons.note_moyenne et salons.nombre_avis à jour automatiquement,
-- pour éviter de recalculer une agrégation à chaque affichage de la liste
-- des salons proches.
create or replace function public.recalculer_notes_salon()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_salon_id uuid := coalesce(new.salon_id, old.salon_id);
begin
  update public.salons
  set
    nombre_avis = (select count(*) from public.avis where salon_id = v_salon_id),
    note_moyenne = coalesce(
      (select round(avg(note)::numeric, 1) from public.avis where salon_id = v_salon_id),
      0
    )
  where id = v_salon_id;
  return null;
end;
$$;

create trigger avis_recalculer_notes
  after insert or update or delete on public.avis
  for each row execute function public.recalculer_notes_salon();

-- La policy RLS (migration 0009) autorise un client à modifier SON propre
-- avis, mais ne contrôle que la ligne, pas les colonnes : sans garde-fou, ce
-- même client pourrait changer salon_id/reservation_id d'un avis existant
-- pour fabriquer un faux avis sur un salon jamais visité. Seuls note et
-- commentaire restent modifiables après la création.
create or replace function public.proteger_champs_immuables_avis()
returns trigger
language plpgsql
as $$
begin
  if new.salon_id <> old.salon_id
    or new.client_id <> old.client_id
    or new.reservation_id is distinct from old.reservation_id
  then
    raise exception 'Le salon, le client et la réservation liés à un avis ne peuvent pas être modifiés après sa création.';
  end if;
  return new;
end;
$$;

create trigger avis_proteger_champs_immuables
  before update on public.avis
  for each row execute function public.proteger_champs_immuables_avis();
