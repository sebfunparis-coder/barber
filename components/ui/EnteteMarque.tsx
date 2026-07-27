import { Image, StyleSheet, Text, View } from 'react-native';

import { couleurs, typographie } from '../../constants/theme';

// En-tête de marque (logo + nom) réutilisé comme headerTitle sur tous les écrans de l'app.
export function EnteteMarque() {
  return (
    <View style={styles.conteneur}>
      <Image source={require('../../assets/logo-embleme.png')} style={styles.logo} resizeMode="contain" />
      <Text style={styles.texte}>
        The <Text style={styles.accent}>Barbs</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  conteneur: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 30, height: 30 },
  texte: {
    fontFamily: typographie.serif,
    fontSize: 18,
    fontWeight: '700',
    color: couleurs.texteSurEncre,
  },
  accent: { color: couleurs.or },
});
