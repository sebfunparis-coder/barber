import { StyleSheet, Text, View } from 'react-native';

import { couleurs, rayons } from '../../constants/theme';

type Variante = 'or' | 'neutre' | 'succes' | 'attente' | 'erreur';

const STYLES_VARIANTE: Record<Variante, { fond: string; texte: string }> = {
  or: { fond: 'rgba(201, 162, 75, 0.16)', texte: couleurs.or },
  neutre: { fond: 'rgba(255,255,255,0.08)', texte: couleurs.texteMuteSurEncre },
  succes: { fond: 'rgba(76, 122, 82, 0.18)', texte: '#7fb787' },
  attente: { fond: 'rgba(201, 162, 75, 0.16)', texte: couleurs.or },
  erreur: { fond: 'rgba(179, 56, 44, 0.18)', texte: '#e28a7d' },
};

export function Badge({ label, variante = 'neutre' }: { label: string; variante?: Variante }) {
  const style = STYLES_VARIANTE[variante];
  return (
    <View style={[styles.base, { backgroundColor: style.fond }]}>
      <Text style={[styles.texte, { color: style.texte }]}>{label}</Text>
    </View>
  );
}

/** Traduit le statut d'un salon en badge cohérent dans toute l'app. */
export function BadgeStatutSalon({ statut }: { statut: 'reservable' | 'affiche' }) {
  return statut === 'reservable' ? (
    <Badge label="Réservable" variante="or" />
  ) : (
    <Badge label="Affiché" variante="neutre" />
  );
}

const styles = StyleSheet.create({
  base: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: rayons.pilule,
  },
  texte: { fontSize: 11, fontWeight: '700', letterSpacing: 0.2 },
});
