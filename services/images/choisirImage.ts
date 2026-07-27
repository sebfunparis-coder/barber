import * as ImagePicker from 'expo-image-picker';

/**
 * Ouvre la galerie photo et retourne l'URI locale choisie, ou null si
 * l'utilisateur annule ou refuse la permission.
 */
export async function choisirImage(options?: { carree?: boolean }): Promise<string | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return null;

  const resultat = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: options?.carree ? [1, 1] : [4, 3],
    quality: 0.7,
  });

  if (resultat.canceled) return null;
  return resultat.assets[0].uri;
}
