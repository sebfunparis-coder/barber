import { supabase } from './client';
import type { Reservation, StatutReservation } from '../../types/database.types';

type NouvelleReservation = Pick<
  Reservation,
  'client_id' | 'salon_id' | 'prestation_id' | 'prestation_nom' | 'prix' | 'debut' | 'fin' | 'montant_commission'
>;

export async function creerReservation(champs: NouvelleReservation): Promise<Reservation> {
  const { data, error } = await supabase.from('reservations').insert(champs).select().single();
  if (error) throw error;
  return data;
}

export type ReservationAvecSalon = Reservation & {
  salons: { nom: string } | null;
  // Présent (tableau non vide) si le client a déjà laissé un avis pour cette réservation.
  avis: { id: string }[];
};

export async function listerReservationsClient(clientId: string): Promise<ReservationAvecSalon[]> {
  const { data, error } = await supabase
    .from('reservations')
    .select('*, salons(nom), avis(id)')
    .eq('client_id', clientId)
    .order('debut', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export type ReservationAvecClient = Reservation & { profiles: { nom_complet: string | null } | null };

export async function listerReservationsDuSalon(salonId: string): Promise<ReservationAvecClient[]> {
  const { data, error } = await supabase
    .from('reservations')
    .select('*, profiles(nom_complet)')
    .eq('salon_id', salonId)
    .order('debut', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function mettreAJourStatutReservation(id: string, statut: StatutReservation): Promise<void> {
  const { error } = await supabase.from('reservations').update({ statut }).eq('id', id);
  if (error) throw error;
}
