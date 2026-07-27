-- Table profiles : étend auth.users avec les informations métier (rôle, coordonnées).
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('client', 'salon_owner')),
  nom_complet text,
  telephone text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Crée automatiquement une ligne profiles à chaque inscription Supabase Auth.
-- Le rôle est lu dans les métadonnées passées à supabase.auth.signUp() :
--   supabase.auth.signUp({ email, password, options: { data: { role: 'client', nom_complet: '...' } } })
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, role, nom_complet)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'role', 'client'),
    new.raw_user_meta_data ->> 'nom_complet'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
