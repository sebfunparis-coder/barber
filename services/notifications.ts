import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// Rappels de RDV : notifications locales programmées sur l'appareil (fonctionne
// même hors-ligne). En complément, `obtenirTokenPush` ci-dessous permet de
// recevoir de vraies notifications serveur (nouvelle réservation, confirmation,
// refus — voir migration 0017) via le service de push gratuit d'Expo, sans
// service tiers payant ni Edge Function à déployer.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const CANAL_RAPPELS = 'rappels-rdv';

export async function demanderPermissionNotifications(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CANAL_RAPPELS, {
      name: 'Rappels de rendez-vous',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

/**
 * Jeton de push Expo pour cet appareil, à enregistrer sur le profil pour
 * recevoir les notifications serveur (migration 0017). Best-effort : renvoie
 * null en cas de refus de permission, d'absence de projectId (web/dev sans
 * configuration EAS) ou d'échec réseau — ne doit jamais bloquer l'app.
 */
export async function obtenirTokenPush(): Promise<string | null> {
  try {
    const autorise = await demanderPermissionNotifications();
    if (!autorise) return null;

    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    if (!projectId) return null;

    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return data;
  } catch {
    return null;
  }
}

/**
 * Programme un rappel local 1h avant le rendez-vous. Ne fait rien si le
 * rendez-vous est déjà à moins d'1h (trop tard pour un rappel utile).
 * Retourne l'identifiant de la notification programmée (utile si on veut
 * l'annuler plus tard), ou null si aucun rappel n'a été programmé.
 */
export async function planifierRappelRdv(params: {
  salonNom: string;
  prestationNom: string;
  debut: Date;
}): Promise<string | null> {
  const autorise = await demanderPermissionNotifications();
  if (!autorise) return null;

  const declenchement = new Date(params.debut.getTime() - 60 * 60 * 1000);
  if (declenchement.getTime() <= Date.now()) return null;

  return Notifications.scheduleNotificationAsync({
    content: {
      title: 'Rendez-vous dans 1 heure',
      body: `${params.prestationNom} chez ${params.salonNom}`,
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: declenchement,
      channelId: CANAL_RAPPELS,
    },
  });
}
