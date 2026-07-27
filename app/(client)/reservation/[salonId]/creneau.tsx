import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { couleurs, espacements, rayons, typographie } from '../../../../constants/theme';
import { calculerCreneauxDisponibles, type CreneauCalcule } from '../../../../services/supabase/creneaux';

const NOMBRE_JOURS_PROPOSES = 7;

function construireJoursProposes(): Date[] {
  return Array.from({ length: NOMBRE_JOURS_PROPOSES }, (_, i) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() + i);
    return date;
  });
}

export default function ChoixCreneau() {
  const params = useLocalSearchParams<{
    salonId: string;
    prestationId: string;
    prestationNom: string;
    prix: string;
    dureeMinutes: string;
  }>();

  const jours = useMemo(() => construireJoursProposes(), []);
  const [jourChoisi, setJourChoisi] = useState(0);
  const [creneaux, setCreneaux] = useState<CreneauCalcule[]>([]);
  const [chargement, setChargement] = useState(true);
  const [creneauChoisi, setCreneauChoisi] = useState<CreneauCalcule | null>(null);

  useEffect(() => {
    setChargement(true);
    setCreneauChoisi(null);
    calculerCreneauxDisponibles(params.salonId, jours[jourChoisi], parseInt(params.dureeMinutes, 10))
      .then(setCreneaux)
      .finally(() => setChargement(false));
  }, [jourChoisi]);

  return (
    <View style={styles.page}>
      <View style={styles.contenu}>
        <Text style={styles.etape}>Étape 2/3</Text>
        <Text style={styles.titre}>Choisir un créneau</Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rangeeJours} contentContainerStyle={{ gap: espacements.s }}>
          {jours.map((jour, index) => {
            const selectionne = index === jourChoisi;
            return (
              <Pressable
                key={jour.toISOString()}
                style={[styles.puceJour, selectionne && styles.puceJourSelectionnee]}
                onPress={() => setJourChoisi(index)}
              >
                <Text style={[styles.texteJourJour, selectionne && styles.texteJourSelectionne]}>
                  {jour.toLocaleDateString('fr-FR', { weekday: 'short' })}
                </Text>
                <Text style={[styles.texteJourDate, selectionne && styles.texteJourSelectionne]}>
                  {jour.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {chargement ? (
          <ActivityIndicator color={couleurs.or} style={{ marginTop: espacements.l }} />
        ) : creneaux.length === 0 ? (
          <Text style={styles.messageVide}>Aucun créneau disponible ce jour-là.</Text>
        ) : (
          <View style={styles.grille}>
            {creneaux.map((creneau) => {
              const selectionne = creneauChoisi?.debut.getTime() === creneau.debut.getTime();
              return (
                <Pressable
                  key={creneau.debut.toISOString()}
                  style={[styles.puce, selectionne && styles.puceSelectionnee]}
                  onPress={() => setCreneauChoisi(creneau)}
                >
                  <Text style={[styles.textePuce, selectionne && styles.textePuceSelectionnee]}>{creneau.label}</Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      <View style={styles.pied}>
        <Pressable
          style={[styles.boutonSuivant, !creneauChoisi && styles.boutonDesactive]}
          disabled={!creneauChoisi}
          onPress={() =>
            router.push({
              pathname: '/(client)/reservation/[salonId]/confirmation',
              params: { ...params, debutIso: creneauChoisi!.debut.toISOString() },
            })
          }
        >
          <Text style={[styles.texteBouton, !creneauChoisi && styles.texteDesactive]}>Continuer</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: couleurs.encre, justifyContent: 'space-between' },
  contenu: { padding: espacements.l, flex: 1 },
  etape: { fontSize: 12.5, color: couleurs.or, fontWeight: '700', marginBottom: 6 },
  titre: { fontFamily: typographie.serif, fontSize: 24, fontWeight: '700', color: couleurs.texteSurEncre, marginBottom: espacements.l },
  rangeeJours: { flexGrow: 0, marginBottom: espacements.l },
  puceJour: {
    alignItems: 'center',
    paddingVertical: espacements.s,
    paddingHorizontal: espacements.m,
    borderRadius: rayons.moyen,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    backgroundColor: couleurs.encreDoux,
    minWidth: 64,
  },
  puceJourSelectionnee: { backgroundColor: couleurs.or, borderColor: couleurs.or },
  texteJourJour: { fontSize: 12, color: couleurs.texteMuteSurEncre, textTransform: 'capitalize' },
  texteJourDate: { fontSize: 13.5, color: couleurs.texteSurEncre, fontWeight: '700', marginTop: 2 },
  texteJourSelectionne: { color: couleurs.encre },
  messageVide: { color: couleurs.texteMuteSurEncre, marginTop: espacements.l },
  grille: { flexDirection: 'row', flexWrap: 'wrap', gap: espacements.s },
  puce: {
    paddingHorizontal: espacements.m,
    paddingVertical: espacements.s + 2,
    borderRadius: rayons.moyen,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    backgroundColor: couleurs.encreDoux,
    minWidth: '28%',
    alignItems: 'center',
  },
  puceSelectionnee: { backgroundColor: couleurs.or, borderColor: couleurs.or },
  textePuce: { fontSize: 14, color: couleurs.texteSurEncre, fontWeight: '600' },
  textePuceSelectionnee: { color: couleurs.encre },
  pied: { padding: espacements.l, borderTopWidth: 1, borderTopColor: couleurs.ligneEncre },
  boutonSuivant: { backgroundColor: couleurs.or, borderRadius: rayons.moyen, padding: espacements.m, alignItems: 'center' },
  boutonDesactive: { backgroundColor: couleurs.encreDoux, borderWidth: 1, borderColor: couleurs.ligneEncre },
  texteBouton: { fontSize: 15, fontWeight: '700', color: couleurs.encre },
  texteDesactive: { color: couleurs.texteMuteSurEncre },
});
