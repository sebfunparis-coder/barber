-- Expose logo_url dans salons_dans_rayon pour afficher le vrai logo (au lieu
-- de l'initiale du nom) sur la carte, la recherche et les cartes salon.
drop function if exists public.salons_dans_rayon(double precision, double precision, double precision, integer);

create or replace function public.salons_dans_rayon(
  lat double precision,
  lng double precision,
  rayon_km double precision default 10,
  limite integer default 60
)
returns table (
  id uuid,
  nom text,
  adresse text,
  ville text,
  statut text,
  note_moyenne numeric,
  nombre_avis integer,
  photo_couverture_url text,
  logo_url text,
  latitude double precision,
  longitude double precision,
  distance_km double precision
)
language sql
stable
as $$
  select
    s.id,
    s.nom,
    s.adresse,
    s.ville,
    s.statut,
    s.note_moyenne,
    s.nombre_avis,
    s.photo_couverture_url,
    s.logo_url,
    st_y(s.location::geometry) as latitude,
    st_x(s.location::geometry) as longitude,
    st_distance(s.location, st_makepoint(lng, lat)::geography) / 1000 as distance_km
  from public.salons s
  where st_dwithin(s.location, st_makepoint(lng, lat)::geography, rayon_km * 1000)
  order by distance_km asc
  limit limite;
$$;

grant execute on function public.salons_dans_rayon(double precision, double precision, double precision, integer)
  to anon, authenticated;
