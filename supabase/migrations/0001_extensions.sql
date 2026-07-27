-- Extensions PostgreSQL nécessaires au projet.

-- Coordonnées géographiques et requêtes de distance / rayon.
create extension if not exists postgis;

-- gen_random_uuid(), utilisé comme valeur par défaut des clés primaires.
create extension if not exists pgcrypto;

-- Permet la contrainte d'exclusion anti-chevauchement sur les réservations
-- (index gist combinant une égalité classique et un chevauchement de plage).
create extension if not exists btree_gist;
