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
 * Équivalent booléen de `obtenirRdvValidesMoisCourant`, sans exposer le
 * volume exact : `rdv_valides_mois_courant` est restreinte au propriétaire du
 * salon depuis la migration 0019 (fuite de données commerciales, voir audit
 * T02), donc un client qui réserve chez un AUTRE salon que le sien doit
 * passer par cette version pour calculer sa commission.
 */
export async function estPalierAtteint(salonId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('palier_atteint', { p_salon_id: salonId });
  if (error) throw error;
  return data ?? false;
}

/**
 * Commission réellement appliquée à une nouvelle réservation : réduite de
 * moitié dès que le salon a atteint le palier partenaire ce mois-ci (voir
 * migration 0016). Calculée au moment de la réservation puis figée sur la
 * ligne créée — les réservations déjà enregistrées ne sont jamais réajustées
 * rétroactivement.
 */
export async function calculerCommission(salonId: string, commissionBase: number): Promise<number> {
  const palierAtteint = await estPalierAtteint(salonId);
  return palierAtteint ? commissionBase / 2 : commissionBase;
}
