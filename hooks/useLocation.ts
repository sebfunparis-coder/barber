import * as Location from 'expo-location';
import { useEffect, useState } from 'react';

// Centre de Paris 11e : position de repli si l'utilisateur refuse la
// géolocalisation ou si elle échoue (le navigateur headless utilisé pour les
// tests, par exemple, n'a pas de position réelle).
const POSITION_REPLI = { latitude: 48.8631, longitude: 2.3708 };

type EtatLocalisation = {
  latitude: number;
  longitude: number;
  isLoading: boolean;
  permissionRefusee: boolean;
};

export function useLocation(): EtatLocalisation {
  const [etat, setEtat] = useState<EtatLocalisation>({
    ...POSITION_REPLI,
    isLoading: true,
    permissionRefusee: false,
  });

  useEffect(() => {
    let estMonte = true;

    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== 'granted') {
        if (estMonte) setEtat((precedent) => ({ ...precedent, isLoading: false, permissionRefusee: true }));
        return;
      }

      try {
        const position = await Location.getCurrentPositionAsync({});
        if (estMonte) {
          setEtat({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            isLoading: false,
            permissionRefusee: false,
          });
        }
      } catch {
        if (estMonte) setEtat((precedent) => ({ ...precedent, isLoading: false }));
      }
    })();

    return () => {
      estMonte = false;
    };
  }, []);

  return etat;
}
