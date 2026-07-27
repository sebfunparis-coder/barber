import { StyleSheet, Text, View } from 'react-native';

type Props = {
  titre: string;
  description?: string;
};

// Écran temporaire affiché tant qu'une fonctionnalité n'a pas été implémentée
// dans sa phase dédiée (voir GUIDE_PROJET.md). Sera remplacé écran par écran.
export function EcranProvisoire({ titre, description }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.titre}>{titre}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#fff',
  },
  titre: {
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
  },
  description: {
    marginTop: 8,
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
});
