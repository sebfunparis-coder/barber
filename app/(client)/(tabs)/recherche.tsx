import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { SalonCard } from '../../../components/salon/SalonCard';
import { EtatVide } from '../../../components/ui/EtatVide';
import { couleurs, espacements, rayons, typographie } from '../../../constants/theme';
import { useLocation } from '../../../hooks/useLocation';
import { RAYON_KM } from '../../../hooks/useSalonsProches';
import { rechercherSalonsParNom, rechercherSalonsProches } from '../../../services/supabase/salons';
import type { SalonProche } from '../../../types/database.types';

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
  const [resultatsRecherche, setResultatsRecherche] = useState<SalonProche[] | null>(null);
  const [rechercheEnCours, setRechercheEnCours] = useState(false);
  const [filtre, setFiltre] = useState<(typeof FILTRES)[number]['cle']>('tous');
  const [tri, setTri] = useState<(typeof TRIS)[number]['cle']>('distance');

  useEffect(() => {
    if (chargementPosition) return;
    rechercherSalonsProches(latitude, longitude, RAYON_KM)
      .then(setSalons)
      .catch((e) => setErreur(e.message))
      .finally(() => setChargement(false));
  }, [chargementPosition, latitude, longitude]);

  // Un salon existant mais situé au-delà des plus proches (zone dense) ne
  // remonterait jamais si on filtrait seulement `salons` par nom (voir audit
  // T11) : dès qu'il y a un texte de recherche, on interroge une fonction
  // dédiée sans troncature, plutôt que de filtrer la liste déjà tronquée.
  useEffect(() => {
    if (chargementPosition) return;
    const texte = recherche.trim();
    if (!texte) {
      setResultatsRecherche(null);
      return;
    }

    setRechercheEnCours(true);
    const identifiant = setTimeout(() => {
      rechercherSalonsParNom(latitude, longitude, texte, RAYON_KM)
        .then(setResultatsRecherche)
        .catch((e) => setErreur(e.message))
        .finally(() => setRechercheEnCours(false));
    }, 300);

    return () => clearTimeout(identifiant);
  }, [chargementPosition, latitude, longitude, recherche]);

  const resultats = useMemo(() => {
    const base = resultatsRecherche ?? salons;
    const filtres = base.filter((salon) => filtre === 'tous' || salon.statut === 'reservable');

    return [...filtres].sort((a, b) => {
      if (tri === 'note') {
        return b.note_moyenne - a.note_moyenne || b.nombre_avis - a.nombre_avis;
      }
      return a.distance_km - b.distance_km;
    });
  }, [salons, resultatsRecherche, filtre, tri]);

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

      {chargement || chargementPosition || rechercheEnCours ? (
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
          ListEmptyComponent={<EtatVide texte="Aucun salon ne correspond à ta recherche." />}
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
