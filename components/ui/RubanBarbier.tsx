import { View, StyleSheet } from 'react-native';

import { couleurs } from '../../constants/theme';

const SEQUENCE = [couleurs.poleRouge, '#fff', couleurs.poleBleu, '#fff'];
const SEGMENTS = 16;

// Rappel discret des couleurs de l'enseigne de barbier (rouge/blanc/bleu),
// utilisé uniquement comme fin séparateur — jamais en fond plein. Rendu en
// Views plutôt qu'un dégradé pour rester identique sur mobile et web.
export function RubanBarbier() {
  return (
    <View style={styles.ligne} accessibilityElementsHidden importantForAccessibility="no">
      {Array.from({ length: SEGMENTS }).map((_, i) => (
        <View key={i} style={[styles.segment, { backgroundColor: SEQUENCE[i % SEQUENCE.length] }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  ligne: { flexDirection: 'row', height: 6, width: '100%' },
  segment: { flex: 1 },
});
