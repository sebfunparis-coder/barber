import { supabase } from './client';

/** Nombre de RDV validés (terminee) ce mois-ci pour un salon donné. */
export async function obtenirRdvValidesMoisCourant(salonId: string): Promise<number> {
  const { data, error } = await supabase.rpc('rdv_valides_mois_courant', { p_salon_id: salonId });
  if (error) throw error;
  return data ?? 0;
}

export async function obtenirSeuilPalierPartenaire(): Promise<number> {
  const { data, error } = await supabase.rpc('seuil_palier_partenaire');
  if (error) throw error;
  return data ?? 40;
}

/**
 * Commission réellement appliquée à une nouvelle réservation : réduite de
 * moitié dès que le salon a atteint le palier partenaire ce mois-ci (voir
 * migration 0016). Calculée au moment de la réservation puis figée sur la
 * ligne créée — les réservations déjà enregistrées ne sont jamais réajustées
 * rétroactivement.
 */
export async function calculerCommission(salonId: string, commissionBase: number): Promise<number> {
  const [rdvValides, seuil] = await Promise.all([
    obtenirRdvValidesMoisCourant(salonId),
    obtenirSeuilPalierPartenaire(),
  ]);
  return rdvValides >= seuil ? commissionBase / 2 : commissionBase;
}
