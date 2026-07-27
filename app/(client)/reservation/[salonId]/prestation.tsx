import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { couleurs, espacements, rayons, typographie } from '../../../../constants/theme';
import { listerPrestationsDuSalon } from '../../../../services/supabase/prestations';
import type { Prestation } from '../../../../types/database.types';

export default function ChoixPrestation() {
  const { salonId } = useLocalSearchParams<{ salonId: string }>();
  const [prestations, setPrestations] = useState<Prestation[]>([]);
  const [chargement, setChargement] = useState(true);

  useEffect(() => {
    listerPrestationsDuSalon(salonId)
      .then(setPrestations)
      .finally(() => setChargement(false));
  }, [salonId]);

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.contenu}>
      <Text style={styles.etape}>Étape 1/3</Text>
      <Text style={styles.titre}>Choisir une prestation</Text>

      {chargement ? (
        <ActivityIndicator color={couleurs.or} />
      ) : prestations.length === 0 ? (
        <Text style={styles.meta}>Ce salon n'a pas encore renseigné de prestations.</Text>
      ) : (
        <View style={styles.liste}>
          {prestations.map((prestation) => (
            <Pressable
              key={prestation.id}
              style={styles.carte}
              onPress={() =>
                router.push({
                  pathname: '/(client)/reservation/[salonId]/creneau',
                  params: {
                    salonId,
                    prestationId: prestation.id,
                    prestationNom: prestation.nom,
                    prix: String(prestation.prix),
                    dureeMinutes: String(prestation.duree_minutes),
                  },
                })
              }
            >
              <View>
                <Text style={styles.nom}>{prestation.nom}</Text>
                <Text style={styles.meta}>{prestation.duree_minutes} min</Text>
              </View>
              <Text style={styles.prix}>{prestation.prix} €</Text>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: couleurs.encre },
  contenu: { padding: espacements.l },
  etape: { fontSize: 12.5, color: couleurs.or, fontWeight: '700', letterSpacing: 0.06, marginBottom: 6 },
  titre: {
    fontFamily: typographie.serif,
    fontSize: 24,
    fontWeight: '700',
    color: couleurs.texteSurEncre,
    marginBottom: espacements.l,
  },
  liste: { gap: espacements.s },
  carte: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: espacements.m,
    borderRadius: rayons.moyen,
    backgroundColor: couleurs.encreDoux,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
  },
  nom: { fontSize: 15.5, fontWeight: '700', color: couleurs.texteSurEncre },
  meta: { fontSize: 12.5, color: couleurs.texteMuteSurEncre, marginTop: 2 },
  prix: { fontSize: 15.5, fontWeight: '700', color: couleurs.or },
});
