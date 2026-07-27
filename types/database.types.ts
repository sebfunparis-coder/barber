// Types TypeScript reflétant le schéma SQL (supabase/migrations/).
// Écrits à la main tant que le CLI Supabase n'est pas relié au projet distant.
// Une fois relié, ils peuvent être régénérés avec :
//   npx supabase gen types typescript --project-id <ref> --schema public > types/database.types.ts

export type RoleUtilisateur = 'client' | 'salon_owner';
export type StatutSalon = 'affiche' | 'reservable';
export type StatutAbonnement = 'gratuit' | 'actif' | 'expire';
export type SourceSalon = 'osm_import' | 'manuel' | 'auto_inscription';
export type StatutReservation = 'en_attente' | 'confirmee' | 'annulee' | 'refusee' | 'terminee';

export interface Profile {
  id: string;
  role: RoleUtilisateur;
  nom_complet: string | null;
  telephone: string | null;
  avatar_url: string | null;
  expo_push_token: string | null;
  created_at: string;
  updated_at: string;
}

export interface Salon {
  id: string;
  owner_id: string | null;
  nom: string;
  description: string | null;
  adresse: string | null;
  ville: string | null;
  code_postal: string | null;
  telephone: string | null;
  site_web: string | null;
  // Stocké en PostGIS geography(Point, 4326) ; exposé côté client via la
  // fonction salons_dans_rayon (latitude/longitude déjà extraites).
  statut: StatutSalon;
  statut_abonnement: StatutAbonnement;
  date_fin_abonnement: string | null;
  /** @deprecated remplacé par commission_fixe (migration 0011) */
  taux_commission: number;
  /** Montant fixe (€) prélevé par réservation prise via l'app. */
  commission_fixe: number;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  source: SourceSalon;
  osm_id: number | null;
  horaires: Record<string, unknown> | null;
  photo_couverture_url: string | null;
  logo_url: string | null;
  note_moyenne: number;
  nombre_avis: number;
  created_at: string;
  updated_at: string;
}

export interface PhotoSalon {
  id: string;
  salon_id: string;
  url: string;
  created_at: string;
}

export interface Prestation {
  id: string;
  salon_id: string;
  nom: string;
  description: string | null;
  duree_minutes: number;
  prix: number;
  actif: boolean;
  created_at: string;
  updated_at: string;
}

export interface Disponibilite {
  id: string;
  salon_id: string;
  /** 0 = lundi ... 6 = dimanche */
  jour_semaine: number;
  heure_debut: string;
  heure_fin: string;
  created_at: string;
}

export interface Blocage {
  id: string;
  salon_id: string;
  debut: string;
  fin: string;
  motif: string | null;
  created_at: string;
}

export interface Reservation {
  id: string;
  client_id: string;
  salon_id: string;
  prestation_id: string | null;
  prestation_nom: string;
  prix: number;
  debut: string;
  fin: string;
  statut: StatutReservation;
  /** @deprecated remplacé par montant_commission fixe (migration 0011) */
  taux_commission: number | null;
  montant_commission: number;
  notes_client: string | null;
  created_at: string;
  updated_at: string;
}

export interface Avis {
  id: string;
  salon_id: string;
  client_id: string;
  reservation_id: string | null;
  note: number;
  commentaire: string | null;
  created_at: string;
}

export interface RecompenseFidelite {
  id: string;
  client_id: string;
  seuil: number;
  obtenue_le: string;
  reclamee: boolean;
  reclamee_le: string | null;
}

/** Retour de la fonction SQL ma_progression_fidelite(). */
export interface ProgressionFidelite {
  total_termine: number;
  restant_avant_prochain: number;
}

/** Ligne retournée par la fonction SQL salons_dans_rayon(lat, lng, rayon_km). */
export interface SalonProche {
  id: string;
  nom: string;
  adresse: string | null;
  ville: string | null;
  statut: StatutSalon;
  note_moyenne: number;
  nombre_avis: number;
  photo_couverture_url: string | null;
  logo_url: string | null;
  latitude: number;
  longitude: number;
  distance_km: number;
}
