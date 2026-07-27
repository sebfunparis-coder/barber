-- Programme de fidélité client (promis sur le site vitrine, jamais implémenté
-- côté base tant qu'aucun client n'atteint le seuil) : tous les 20 RDV
-- terminés (tous salons confondus), un pot de cire est offert par The Barbs.

create table public.recompenses_fidelite (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete cascade,
  seuil integer not null,
  obtenue_le timestamptz not null default now(),
  reclamee boolean not null default false,
  reclamee_le timestamptz,
  unique (client_id, seuil)
);

create index recompenses_fidelite_client_id_idx on public.recompenses_fidelite (client_id);

alter table public.recompenses_fidelite enable row level security;

create policy "recompenses_fidelite_select_owner"
  on public.recompenses_fidelite for select
  to authenticated
  using (client_id = auth.uid());

-- Retrait en salon, déclaratif (pas de circuit de paiement à valider ici) :
-- le client marque lui-même sa récompense comme utilisée.
create policy "recompenses_fidelite_reclamer_owner"
  on public.recompenses_fidelite for update
  to authenticated
  using (client_id = auth.uid())
  with check (client_id = auth.uid());

create or replace function public.proteger_champs_immuables_recompense()
returns trigger
language plpgsql
as $$
begin
  if new.client_id <> old.client_id or new.seuil <> old.seuil then
    raise exception 'Le client et le seuil d''une récompense ne peuvent pas être modifiés.';
  end if;
  if old.reclamee and not new.reclamee then
    raise exception 'Une récompense déjà réclamée ne peut pas être annulée.';
  end if;
  return new;
end;
$$;

create trigger recompenses_fidelite_proteger_champs
  before update on public.recompenses_fidelite
  for each row execute function public.proteger_champs_immuables_recompense();

-- Attribution automatique : quand une réservation passe à "terminee", on
-- recompte les RDV terminés du client (tous salons confondus) ; si ce total
-- est un multiple de 20, une récompense est créée. `security definer` est
-- nécessaire ici : c'est le salon (pas le client) qui déclenche ce trigger
-- en marquant la réservation "terminee", et il n'a pas de droit d'écriture
-- sur recompenses_fidelite d'un client — même pattern que
-- `recalculer_notes_salon` (migration 0008). `on conflict do nothing`
-- protège contre un double déclenchement.
create or replace function public.attribuer_recompense_fidelite()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_total integer;
begin
  if new.statut = 'terminee' and (old.statut is distinct from 'terminee') then
    select count(*) into v_total
    from public.reservations
    where client_id = new.client_id and statut = 'terminee';

    if v_total > 0 and v_total % 20 = 0 then
      insert into public.recompenses_fidelite (client_id, seuil)
      values (new.client_id, v_total)
      on conflict (client_id, seuil) do nothing;
    end if;
  end if;
  return null;
end;
$$;

create trigger reservations_attribuer_fidelite
  after update of statut on public.reservations
  for each row execute function public.attribuer_recompense_fidelite();

-- Progression du client connecté vers sa prochaine récompense (utilisé par
-- l'écran Profil). `security definer` + usage de `auth.uid()` en interne
-- (pas de paramètre) : impossible de consulter la progression d'un autre
-- client.
create or replace function public.ma_progression_fidelite()
returns table (total_termine integer, restant_avant_prochain integer)
language sql
stable
security definer set search_path = public
as $$
  select
    count(*)::integer as total_termine,
    (20 - (count(*) % 20))::integer as restant_avant_prochain
  from public.reservations
  where client_id = auth.uid() and statut = 'terminee';
$$;

grant execute on function public.ma_progression_fidelite() to authenticated;
