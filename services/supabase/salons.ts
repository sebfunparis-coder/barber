import { supabase } from './client';
import type { Salon, SalonProche } from '../../types/database.types';

export async function rechercherSalonsProches(
  lat: number,
  lng: number,
  rayonKm: number
): Promise<SalonProche[]> {
  const { data, error } = await supabase.rpc('salons_dans_rayon', { lat, lng, rayon_km: rayonKm });
  if (error) throw error;
  return data ?? [];
}

/**
 * Contrairement à `rechercherSalonsProches`, ne tronque pas à 60 résultats
 * (migration 0012) : `recherche.tsx` filtrait sinon un nom déjà tronqué par la
 * distance, ce qui cachait des salons existants en zone dense (audit T11).
 * Même rayon géographique, juste sans la limite pensée pour l'affichage carte.
 */
export async function rechercherSalonsParNom(
  lat: number,
  lng: number,
  nomRecherche: string,
  rayonKm: number
): Promise<SalonProche[]> {
  const { data, error } = await supabase.rpc('salons_recherche_nom', {
    lat,
    lng,
    nom_recherche: nomRecherche,
    rayon_km: rayonKm,
  });
  if (error) throw error;
  return data ?? [];
}

export async function obtenirSalon(id: string): Promise<Salon | null> {
  const { data, error } = await supabase.from('salons').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

/** Le salon géré par ce propriétaire, s'il en a déjà créé un. */
export async function obtenirSalonDuProprietaire(ownerId: string): Promise<Salon | null> {
  const { data, error } = await supabase.from('salons').select('*').eq('owner_id', ownerId).maybeSingle();
  if (error) throw error;
  return data;
}

type ChampsSalonModifiables = Pick<Salon, 'nom' | 'description' | 'adresse' | 'horaires'> & {
  location?: string;
};

/** Crée le salon du propriétaire s'il n'existe pas encore, sinon le met à jour. */
export async function enregistrerSalonProprietaire(
  ownerId: string,
  salonExistantId: string | null,
  champs: Partial<ChampsSalonModifiables>
): Promise<Salon> {
  if (salonExistantId) {
    const { data, error } = await supabase
      .from('salons')
      .update(champs)
      .eq('id', salonExistantId)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  if (!champs.location) {
    throw new Error('Les coordonnées (location) sont obligatoires pour créer un salon.');
  }

  const { data, error } = await supabase
    .from('salons')
    .insert({ owner_id: ownerId, source: 'auto_inscription', ...champs })
    .select()
    .single();
  if (error) throw error;
  return data;
}

// Auto-passage "réservable" sans paiement réel — provisoire, en attendant le
// branchement Stripe (abonnement 5 €/mois). Le jour où Stripe est branché,
// c'est le webhook de paiement qui appellera cette même mise à jour.
export async function activerAbonnement(salonId: string): Promise<Salon> {
  const { data, error } = await supabase
    .from('salons')
    .update({ statut: 'reservable', statut_abonnement: 'actif' })
    .eq('id', salonId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function resilierAbonnement(salonId: string): Promise<Salon> {
  const { data, error } = await supabase
    .from('salons')
    .update({ statut: 'affiche', statut_abonnement: 'gratuit' })
    .eq('id', salonId)
    .select()
    .single();
  if (error) throw error;
  return data;
}
