import { Redirect } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../hooks/useAuth';
import { couleurs, espacements, rayons } from '../constants/theme';

// Point d'entrée : redirige vers le bon espace selon l'état de connexion et le
// rôle. Pendant le chargement, le splash screen natif reste affiché
// (voir app/_layout.tsx) donc rien n'a besoin d'être rendu ici.
export default function Index() {
  const { session, profile, isLoading, erreurProfil, rechargerProfil } = useAuth();

  if (isLoading) {
    return null;
  }

  if (!session) {
    return <Redirect href="/(auth)/connexion" />;
  }

  // Sans profil chargé, on ne peut pas savoir si c'est un client ou un salon —
  // rediriger quand même (par défaut vers l'espace client) enverrait
  // potentiellement un gérant de salon dans le mauvais espace. On propose
  // plutôt de réessayer, plutôt que de deviner.
  if (!profile && erreurProfil) {
    return (
      <View style={styles.page}>
        <Text style={styles.titre}>Connexion impossible</Text>
        <Text style={styles.texte}>{erreurProfil}</Text>
        <Pressable style={styles.bouton} onPress={rechargerProfil}>
          <Text style={styles.texteBouton}>Réessayer</Text>
        </Pressable>
      </View>
    );
  }

  if (profile?.role === 'salon_owner') {
    return <Redirect href="/(salon)/(tabs)/tableau-de-bord" />;
  }

  return <Redirect href="/(client)/(tabs)/carte" />;
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: couleurs.encre,
    alignItems: 'center',
    justifyContent: 'center',
    padding: espacements.l,
    gap: espacements.m,
  },
  titre: { fontSize: 18, fontWeight: '700', color: couleurs.texteSurEncre },
  texte: { fontSize: 14, color: couleurs.texteMuteSurEncre, textAlign: 'center' },
  bouton: {
    backgroundColor: couleurs.or,
    borderRadius: rayons.moyen,
    paddingVertical: espacements.s + 2,
    paddingHorizontal: espacements.l,
    marginTop: espacements.s,
  },
  texteBouton: { color: couleurs.encre, fontWeight: '700' },
});
