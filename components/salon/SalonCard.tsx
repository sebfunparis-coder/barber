import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { couleurs, espacements, rayons, typographie } from '../../constants/theme';
import type { StatutSalon } from '../../types/database.types';
import { BadgeStatutSalon } from '../ui/Badge';

// Forme minimale nécessaire à l'affichage — satisfaite aussi bien par les
// données de démonstration que par les lignes réelles de salons_dans_rayon.
export type SalonAffichable = {
  id: string;
  nom: string;
  ville: string;
  distanceKm: number;
  note: number;
  nombreAvis: number;
  statut: StatutSalon;
  logoUrl?: string | null;
};

type Props = {
  salon: SalonAffichable;
  onPress?: () => void;
};

export function SalonCard({ salon, onPress }: Props) {
  const initiale = salon.nom.charAt(0).toUpperCase();

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.carte, pressed && styles.cartePressee]}
    >
      <View style={styles.vignette}>
        {salon.logoUrl ? (
          <Image source={{ uri: salon.logoUrl }} style={styles.imageLogo} />
        ) : (
          <Text style={styles.initiale}>{initiale}</Text>
        )}
      </View>

      <View style={styles.infos}>
        <View style={styles.ligneHaut}>
          <Text style={styles.nom} numberOfLines={1}>{salon.nom}</Text>
          <BadgeStatutSalon statut={salon.statut} />
        </View>
        <Text style={styles.meta}>
          {salon.ville} · {salon.distanceKm.toFixed(1)} km
        </Text>
        <Text style={styles.meta}>★ {salon.note.toFixed(1)} ({salon.nombreAvis} avis)</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  carte: {
    flexDirection: 'row',
    gap: espacements.m,
    padding: espacements.m,
    backgroundColor: couleurs.encreDoux,
    borderRadius: rayons.grand,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
  },
  cartePressee: { opacity: 0.85 },
  vignette: {
    width: 56,
    height: 56,
    borderRadius: rayons.moyen,
    backgroundColor: couleurs.encre,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  imageLogo: { width: '100%', height: '100%' },
  initiale: {
    fontFamily: typographie.serif,
    fontSize: 22,
    color: couleurs.or,
    fontWeight: '700',
  },
  infos: { flex: 1, gap: 3 },
  ligneHaut: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: espacements.s },
  nom: { flex: 1, fontSize: 15.5, fontWeight: '700', color: couleurs.texteSurEncre },
  meta: { fontSize: 12.5, color: couleurs.texteMuteSurEncre },
});
