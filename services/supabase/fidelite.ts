import { supabase } from './client';
import type { ProgressionFidelite, RecompenseFidelite } from '../../types/database.types';

/** Progression du client connecté vers sa prochaine récompense (tous les 20 RDV terminés). */
export async function obtenirMaProgressionFidelite(): Promise<ProgressionFidelite> {
  const { data, error } = await supabase.rpc('ma_progression_fidelite').single();
  if (error) throw error;
  return data as ProgressionFidelite;
}

export async function listerMesRecompenses(): Promise<RecompenseFidelite[]> {
  const { data, error } = await supabase
    .from('recompenses_fidelite')
    .select('*')
    .order('obtenue_le', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

/** Le client retire son pot de cire en salon puis marque la récompense comme utilisée (déclaratif). */
export async function reclamerRecompense(id: string): Promise<void> {
  const { error } = await supabase
    .from('recompenses_fidelite')
    .update({ reclamee: true, reclamee_le: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}
