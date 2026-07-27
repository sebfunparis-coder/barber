import { useEffect, useState } from 'react';

import { rechercherSalonsProches } from '../services/supabase/salons';
import type { SalonProche } from '../types/database.types';
import { useLocation } from './useLocation';

export const RAYON_KM = 5;

export function useSalonsProches() {
  const { latitude, longitude, isLoading: chargementPosition } = useLocation();
  const [salons, setSalons] = useState<SalonProche[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (chargementPosition) return;
    rechercherSalonsProches(latitude, longitude, RAYON_KM)
      .then(setSalons)
      .catch((e) => setErreur(e instanceof Error ? e.message : String(e)))
      .finally(() => setChargement(false));
  }, [chargementPosition, latitude, longitude]);

  return {
    salons,
    chargement: chargement || chargementPosition,
    erreur,
    latitude,
    longitude,
    rayonKm: RAYON_KM,
  };
}
