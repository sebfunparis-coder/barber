import { File } from 'expo-file-system';

import type { PhotoSalon } from '../../types/database.types';
import { supabase } from './client';

const BUCKET = 'salons';

// Expo (iOS/Android) ne peut pas envoyer un `uri` file:// directement à
// l'API Storage : il faut d'abord le lire en ArrayBuffer. `File.arrayBuffer()`
// (nouvelle API expo-file-system, SDK 54+) fait ça directement — l'ancienne
// `readAsStringAsync` en base64 est dépréciée et se bloque silencieusement.
async function uploaderFichier(chemin: string, uriLocal: string): Promise<string> {
  const contenu = await new File(uriLocal).arrayBuffer();
  const extension = uriLocal.split('.').pop()?.toLowerCase() ?? 'jpg';
  const contentType = extension === 'png' ? 'image/png' : 'image/jpeg';

  const { error } = await supabase.storage.from(BUCKET).upload(chemin, contenu, {
    contentType,
    upsert: true,
  });
  if (error) throw error;

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(chemin);
  return data.publicUrl;
}

/**
 * Remplace le logo du salon. Le chemin inclut l'extension du fichier envoyé :
 * si un salon change de format (ex. .png puis .jpg), on supprime d'abord tout
 * logo existant sous une autre extension pour ne pas laisser de fichier
 * orphelin dans le bucket (l'upsert n'écrase que le fichier de même nom).
 */
export async function mettreAJourLogoSalon(salonId: string, uriLocal: string): Promise<string> {
  const extension = uriLocal.split('.').pop()?.toLowerCase() ?? 'jpg';

  const { data: fichiersExistants } = await supabase.storage.from(BUCKET).list(salonId);
  const ancienLogos = (fichiersExistants ?? [])
    .filter((f) => f.name.startsWith('logo.') && f.name !== `logo.${extension}`)
    .map((f) => `${salonId}/${f.name}`);
  if (ancienLogos.length > 0) {
    await supabase.storage.from(BUCKET).remove(ancienLogos);
  }

  const url = await uploaderFichier(`${salonId}/logo.${extension}`, uriLocal);

  const { error } = await supabase.from('salons').update({ logo_url: url }).eq('id', salonId);
  if (error) throw error;

  return url;
}

/** Ajoute une photo à la galerie du salon (chemin unique par photo). */
export async function ajouterPhotoSalon(salonId: string, uriLocal: string): Promise<PhotoSalon> {
  const chemin = `${salonId}/galerie/${Date.now()}.jpg`;
  const url = await uploaderFichier(chemin, uriLocal);

  const { data, error } = await supabase
    .from('photos_salon')
    .insert({ salon_id: salonId, url })
    .select()
    .single();
  if (error) throw error;

  return data;
}

export async function listerPhotosSalon(salonId: string): Promise<PhotoSalon[]> {
  const { data, error } = await supabase
    .from('photos_salon')
    .select('*')
    .eq('salon_id', salonId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

/**
 * Supprime une photo de la galerie, à la fois dans le Storage et en base.
 * Le fichier physique est retiré en premier : si cette étape échoue, la ligne
 * `photos_salon` reste intacte et l'appelant peut annuler sa suppression
 * optimiste sans incohérence (plutôt que d'avoir un fichier orphelin dans le
 * bucket avec une ligne déjà supprimée en base).
 */
export async function supprimerPhotoSalon(photo: PhotoSalon): Promise<void> {
  const marqueur = `/${BUCKET}/`;
  const index = photo.url.indexOf(marqueur);
  if (index !== -1) {
    const chemin = photo.url.slice(index + marqueur.length);
    const { error: erreurStorage } = await supabase.storage.from(BUCKET).remove([chemin]);
    if (erreurStorage) throw erreurStorage;
  }

  const { error } = await supabase.from('photos_salon').delete().eq('id', photo.id);
  if (error) throw error;
}
