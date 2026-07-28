-- T11 (audit technique 2026-07-27) : `salons_dans_rayon` tronque à 60
-- résultats (migration 0012, pour la carte). Or `recherche.tsx` filtre par
-- nom *après coup*, uniquement parmi ces 60 résultats déjà tronqués — un
-- salon existant mais situé au-delà des 60 plus proches (zone dense) ne
-- remonte jamais dans une recherche par nom, même en tapant son nom exact.
-- Nouvelle fonction dédiée, même périmètre géographique (rayon_km) mais sans
-- la troncature à 60 : utilisée uniquement quand le champ recherche n'est pas
-- vide (voir services/supabase/salons.ts::rechercherSalonsParNom).

create or replace function public.salons_recherche_nom(
  lat double precision,
  lng double precision,
  nom_recherche text,
  rayon_km double precision default 10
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
    and s.nom ilike '%' || nom_recherche || '%'
  order by distance_km asc;
$$;

grant execute on function public.salons_recherche_nom(double precision, double precision, text, double precision)
  to authenticated;
