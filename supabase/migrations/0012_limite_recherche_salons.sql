-- Performance : en zone dense (861 salons importés sur Paris 11e), un rayon
-- de quelques km peut retourner des centaines de résultats — inutile pour
-- l'utilisateur (personne ne fait défiler 800 salons) et coûteux à rendre
-- côté app. On ajoute une limite, par défaut 60, triée par distance donc les
-- plus proches restent toujours inclus.
-- On ajoute un paramètre : PostgreSQL traiterait sinon ceci comme une
-- fonction surchargée distincte (signature différente) plutôt qu'un vrai
-- remplacement, laissant les deux versions coexister en base.
drop function if exists public.salons_dans_rayon(double precision, double precision, double precision);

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
