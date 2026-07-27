import { supabase } from './client';
import type { Blocage, Disponibilite } from '../../types/database.types';

export async function listerDisponibilitesDuSalon(salonId: string): Promise<Disponibilite[]> {
  const { data, error } = await supabase
    .from('disponibilites')
    .select('*')
    .eq('salon_id', salonId)
    .order('jour_semaine', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

/**
 * Définit la règle d'ouverture d'un jour de la semaine. Un salon n'a qu'une
 * seule plage par jour dans notre UI (pas de coupure déjeuner) : on remplace
 * donc la ligne existante plutôt que d'en accumuler plusieurs.
 * jourSemaine : 0 = lundi ... 6 = dimanche.
 */
export async function definirJourAgenda(
  salonId: string,
  jourSemaine: number,
  ouvert: boolean,
  heureDebut: string,
  heureFin: string
): Promise<void> {
  const { error: erreurSuppression } = await supabase
    .from('disponibilites')
    .delete()
    .eq('salon_id', salonId)
    .eq('jour_semaine', jourSemaine);
  if (erreurSuppression) throw erreurSuppression;

  if (!ouvert) return;

  const { error } = await supabase
    .from('disponibilites')
    .insert({ salon_id: salonId, jour_semaine: jourSemaine, heure_debut: heureDebut, heure_fin: heureFin });
  if (error) throw error;
}

export async function listerBlocagesDuSalon(salonId: string): Promise<Blocage[]> {
  const { data, error } = await supabase
    .from('blocages')
    .select('*')
    .eq('salon_id', salonId)
    .order('debut', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function ajouterBlocage(
  salonId: string,
  champs: Pick<Blocage, 'debut' | 'fin' | 'motif'>
): Promise<Blocage> {
  const { data, error } = await supabase
    .from('blocages')
    .insert({ salon_id: salonId, ...champs })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function supprimerBlocage(id: string): Promise<void> {
  const { error } = await supabase.from('blocages').delete().eq('id', id);
  if (error) throw error;
}
