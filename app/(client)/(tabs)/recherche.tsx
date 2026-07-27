import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { SalonCard } from '../../../components/salon/SalonCard';
import { couleurs, espacements, rayons, typographie } from '../../../constants/theme';
import { useLocation } from '../../../hooks/useLocation';
import { rechercherSalonsProches } from '../../../services/supabase/salons';
import type { SalonProche } from '../../../types/database.types';

const RAYON_KM = 5;

const FILTRES = [
  { cle: 'tous', label: 'Tous' },
  { cle: 'reservable', label: 'Réservables uniquement' },
] as const;

const TRIS = [
  { cle: 'distance', label: 'Plus proche' },
  { cle: 'note', label: 'Mieux notés' },
] as const;

export default function Recherche() {
  const { latitude, longitude, isLoading: chargementPosition } = useLocation();
  const [salons, setSalons] = useState<SalonProche[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [recherche, setRecherche] = useState('');
  const [filtre, setFiltre] = useState<(typeof FILTRES)[number]['cle']>('tous');
  const [tri, setTri] = useState<(typeof TRIS)[number]['cle']>('distance');

  useEffect(() => {
    if (chargementPosition) return;
    rechercherSalonsProches(latitude, longitude, RAYON_KM)
      .then(setSalons)
      .catch((e) => setErreur(e.message))
      .finally(() => setChargement(false));
  }, [chargementPosition, latitude, longitude]);

  const resultats = useMemo(() => {
    const filtres = salons.filter((salon) => {
      const correspondTexte = salon.nom.toLowerCase().includes(recherche.trim().toLowerCase());
      const correspondFiltre = filtre === 'tous' || salon.statut === 'reservable';
      return correspondTexte && correspondFiltre;
    });

    return [...filtres].sort((a, b) => {
      if (tri === 'note') {
        return b.note_moyenne - a.note_moyenne || b.nombre_avis - a.nombre_avis;
      }
      return a.distance_km - b.distance_km;
    });
  }, [salons, recherche, filtre, tri]);

  return (
    <View style={styles.page}>
      <View style={styles.entete}>
        <Text style={styles.titre}>Rechercher</Text>
        <TextInput
          style={styles.champRecherche}
          placeholder="Nom d'un salon..."
          placeholderTextColor={couleurs.texteMuteSurEncre}
          value={recherche}
          onChangeText={setRecherche}
        />
        <View style={styles.filtres}>
          {FILTRES.map((f) => (
            <Pressable
              key={f.cle}
              onPress={() => setFiltre(f.cle)}
              style={[styles.puceFiltre, filtre === f.cle && styles.puceFiltreActive]}
            >
              <Text style={[styles.texteFiltre, filtre === f.cle && styles.texteFiltreActif]}>{f.label}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.ligneTri}>
          <Text style={styles.labelTri}>Trier :</Text>
          {TRIS.map((t) => (
            <Pressable
              key={t.cle}
              onPress={() => setTri(t.cle)}
              style={[styles.puceFiltre, tri === t.cle && styles.puceFiltreActive]}
            >
              <Text style={[styles.texteFiltre, tri === t.cle && styles.texteFiltreActif]}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {chargement || chargementPosition ? (
        <ActivityIndicator color={couleurs.or} style={{ marginTop: espacements.l }} />
      ) : erreur ? (
        <Text style={styles.vide}>Impossible de charger les salons : {erreur}</Text>
      ) : (
        <FlatList
          data={resultats}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.liste}
          renderItem={({ item }) => (
            <SalonCard
              salon={{
                id: item.id,
                nom: item.nom,
                ville: item.ville ?? '',
                distanceKm: item.distance_km,
                note: item.note_moyenne,
                nombreAvis: item.nombre_avis,
                statut: item.statut,
                logoUrl: item.logo_url,
              }}
              onPress={() => router.push(`/(client)/salon/${item.id}`)}
            />
          )}
          ListEmptyComponent={<Text style={styles.vide}>Aucun salon ne correspond à ta recherche.</Text>}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: couleurs.encre },
  entete: { padding: espacements.l, paddingBottom: espacements.m, gap: espacements.m },
  titre: { fontFamily: typographie.serif, fontSize: 26, fontWeight: '700', color: couleurs.texteSurEncre },
  champRecherche: {
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    borderRadius: rayons.moyen,
    padding: espacements.m,
    color: couleurs.texteSurEncre,
    backgroundColor: couleurs.encreDoux,
  },
  filtres: { flexDirection: 'row', gap: espacements.s },
  ligneTri: { flexDirection: 'row', gap: espacements.s, alignItems: 'center' },
  labelTri: { fontSize: 12.5, color: couleurs.texteMuteSurEncre, marginRight: 2 },
  puceFiltre: {
    paddingHorizontal: espacements.m,
    paddingVertical: espacements.s,
    borderRadius: rayons.pilule,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
  },
  puceFiltreActive: { backgroundColor: couleurs.or, borderColor: couleurs.or },
  texteFiltre: { fontSize: 13, color: couleurs.texteMuteSurEncre, fontWeight: '600' },
  texteFiltreActif: { color: couleurs.encre },
  liste: { padding: espacements.l, paddingTop: espacements.s, gap: espacements.s },
  vide: { color: couleurs.texteMuteSurEncre, textAlign: 'center', marginTop: espacements.xl },
});
