-- Notifications serveur (push) : jusqu'ici, seul le rappel de RDV était
-- programmé en local sur l'appareil (aucune notification n'informait le
-- salon d'une nouvelle réservation, ni le client d'une confirmation/refus —
-- il fallait rouvrir l'app pour le découvrir). On utilise le service de push
-- gratuit d'Expo (https://exp.host, sans clé ni coût), appelé directement
-- depuis un trigger Postgres via `pg_net` (extension standard Supabase) :
-- pas besoin de déployer une Edge Function séparée.

create extension if not exists pg_net;

alter table public.profiles
  add column if not exists expo_push_token text;

create or replace function public.envoyer_notification_push(p_profile_id uuid, p_titre text, p_corps text)
returns void
language plpgsql
security definer set search_path = public, net
as $$
declare
  v_token text;
begin
  select expo_push_token into v_token from public.profiles where id = p_profile_id;
  if v_token is null then
    return;
  end if;

  perform net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := jsonb_build_object('to', v_token, 'title', p_titre, 'body', p_corps, 'sound', 'default')
  );
end;
$$;

-- Nouvelle réservation : prévient le salon.
create or replace function public.notifier_nouvelle_reservation()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_owner_id uuid;
  v_nom_salon text;
begin
  select owner_id, nom into v_owner_id, v_nom_salon from public.salons where id = new.salon_id;
  if v_owner_id is not null then
    perform public.envoyer_notification_push(
      v_owner_id,
      'Nouvelle réservation',
      new.prestation_nom || ' le ' || to_char(new.debut, 'DD/MM à HH24:MI')
    );
  end if;
  return null;
end;
$$;

create trigger reservations_notifier_creation
  after insert on public.reservations
  for each row execute function public.notifier_nouvelle_reservation();

-- Changement de statut : prévient le client (confirmée / refusée).
create or replace function public.notifier_changement_statut_reservation()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_nom_salon text;
  v_titre text;
  v_corps text;
begin
  if new.statut = old.statut then
    return null;
  end if;

  select nom into v_nom_salon from public.salons where id = new.salon_id;

  case new.statut
    when 'confirmee' then
      v_titre := 'Rendez-vous confirmé';
      v_corps := v_nom_salon || ' a confirmé votre RDV du ' || to_char(new.debut, 'DD/MM à HH24:MI');
    when 'refusee' then
      v_titre := 'Rendez-vous refusé';
      v_corps := v_nom_salon || ' n''a pas pu confirmer ce créneau. Essayez un autre horaire.';
    else
      return null;
  end case;

  perform public.envoyer_notification_push(new.client_id, v_titre, v_corps);
  return null;
end;
$$;

create trigger reservations_notifier_changement_statut
  after update of statut on public.reservations
  for each row execute function public.notifier_changement_statut_reservation();
