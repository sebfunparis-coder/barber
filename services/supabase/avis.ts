import { supabase } from './client';
import type { Avis } from '../../types/database.types';

export async function listerAvisDuSalon(salonId: string): Promise<Avis[]> {
  const { data, error } = await supabase
    .from('avis')
    .select('*')
    .eq('salon_id', salonId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

type NouvelAvis = Pick<Avis, 'salon_id' | 'client_id' | 'reservation_id' | 'note' | 'commentaire'>;

/**
 * La RLS (avis_insert_client, migration 0009) exige que reservation_id
 * pointe vers une réservation "terminee" appartenant à ce client, sur ce
 * salon — impossible de laisser un avis sans y être réellement allé.
 */
export async function creerAvis(champs: NouvelAvis): Promise<Avis> {
  const { data, error } = await supabase.from('avis').insert(champs).select().single();
  if (error) throw error;
  return data;
}
