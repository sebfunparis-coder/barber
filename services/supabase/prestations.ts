import { supabase } from './client';
import type { Prestation } from '../../types/database.types';

export async function listerPrestationsDuSalon(salonId: string): Promise<Prestation[]> {
  const { data, error } = await supabase
    .from('prestations')
    .select('*')
    .eq('salon_id', salonId)
    .eq('actif', true)
    .order('prix', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

// Vue gérant : contrairement à `listerPrestationsDuSalon` (utilisée aussi côté
// client), inclut les prestations désactivées pour permettre leur réactivation
// depuis l'écran de gestion.
export async function listerPrestationsDuSalonPourGerant(salonId: string): Promise<Prestation[]> {
  const { data, error } = await supabase
    .from('prestations')
    .select('*')
    .eq('salon_id', salonId)
    .order('prix', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function ajouterPrestation(
  salonId: string,
  champs: Pick<Prestation, 'nom' | 'duree_minutes' | 'prix'>
): Promise<Prestation> {
  const { data, error } = await supabase
    .from('prestations')
    .insert({ salon_id: salonId, ...champs })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function modifierPrestation(
  id: string,
  champs: Partial<Pick<Prestation, 'nom' | 'duree_minutes' | 'prix'>>
): Promise<Prestation> {
  const { data, error } = await supabase.from('prestations').update(champs).eq('id', id).select().single();
  if (error) throw error;
  return data;
}

// Désactivation plutôt que suppression : les réservations passées gardent
// leur lien vers la prestation (prestation_nom/prix sont figés dessus de
// toute façon), et `listerPrestationsDuSalon` ne montre que actif = true.
export async function supprimerPrestation(id: string): Promise<void> {
  const { error } = await supabase.from('prestations').update({ actif: false }).eq('id', id);
  if (error) throw error;
}

export async function reactiverPrestation(id: string): Promise<Prestation> {
  const { data, error } = await supabase.from('prestations').update({ actif: true }).eq('id', id).select().single();
  if (error) throw error;
  return data;
}
