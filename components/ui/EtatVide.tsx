import { Image, StyleSheet, Text, View } from 'react-native';

import { couleurs, espacements } from '../../constants/theme';

// Petite illustration pour les listes vides (aucun résultat, aucun RDV...) —
// mêmes messages qu'avant, juste accompagnés d'une icône plutôt qu'un simple
// texte gris isolé.
export function EtatVide({ texte }: { texte: string }) {
  return (
    <View style={styles.conteneur}>
      <Image source={require('../../assets/icones/ciseaux.png')} style={styles.icone} resizeMode="contain" />
      <Text style={styles.texte}>{texte}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  conteneur: { alignItems: 'center', justifyContent: 'center', paddingVertical: espacements.xl, gap: espacements.m },
  icone: { width: 40, height: 52, opacity: 0.35 },
  texte: { color: couleurs.texteMuteSurEncre, textAlign: 'center', paddingHorizontal: espacements.l },
});
