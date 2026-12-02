import { router } from 'expo-router';
import { ActivityIndicator, FlatList, Image, StyleSheet, Text, View } from 'react-native';

import { SalonCard } from '../../../components/salon/SalonCard';
import { couleurs, espacements, rayons, typographie } from '../../../constants/theme';
import { useSalonsProches } from '../../../hooks/useSalonsProches';
import type { SalonProche } from '../../../types/database.types';

// Version web : MapLibre est un module natif (iOS/Android uniquement, voir
// carte.native.tsx). Sur le web, on garde un aperçu statique au-dessus de la
// vraie liste des salons proches.
const PINS = [
  { top: '30%', left: '25%' },
  { top: '48%', left: '62%' },
  { top: '65%', left: '38%' },
  { top: '22%', left: '70%' },
];

export default function Carte() {
  const { salons, chargement, erreur, rayonKm } = useSalonsProches();

  return (
    <FlatList
      style={styles.page}
      contentContainerStyle={styles.contenu}
      data={salons}
      keyExtractor={(item) => item.id}
      // Liste virtualisée : jusqu'à 60 salons (limite côté SQL), seuls les
      // éléments visibles sont montés — évite de rendre des centaines de
      // cartes d'un coup en zone dense.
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
      ItemSeparatorComponent={() => <View style={{ height: espacements.s }} />}
      ListHeaderComponent={
        <>
          <Text style={styles.titre}>Autour de vous</Text>
          <Text style={styles.sousTitre}>Rayon de {rayonKm} km</Text>

          <View style={styles.apercuCarte}>
            <Image
              source={require('../../../assets/photos/barbershop-1.jpg')}
              style={styles.photoApercu}
              resizeMode="cover"
            />
            <View style={styles.grille} />
            {salons.slice(0, 4).map((salon: SalonProche, i) => (
              <View
                key={i}
                style={[
                  styles.pin,
                  { top: PINS[i].top as any, left: PINS[i].left as any },
                  salon.statut === 'reservable' ? styles.pinReservable : styles.pinAffiche,
                ]}
              />
            ))}
            <Text style={styles.mentionCarte}>Carte interactive disponible dans l'app mobile (build de développement)</Text>
          </View>

          <Text style={styles.sectionTitre}>Salons à proximité</Text>
        </>
      }
      ListEmptyComponent={
        chargement ? (
          <ActivityIndicator color={couleurs.or} style={{ marginTop: espacements.l }} />
        ) : erreur ? (
          <Text style={styles.messageEtat}>Impossible de charger les salons : {erreur}</Text>
        ) : (
          <Text style={styles.messageEtat}>Aucun salon trouvé dans ce rayon pour l'instant.</Text>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: couleurs.encre },
  contenu: { padding: espacements.l, paddingBottom: espacements.xxl, flexGrow: 1 },
  titre: { fontFamily: typographie.serif, fontSize: 26, fontWeight: '700', color: couleurs.texteSurEncre },
  sousTitre: { fontSize: 13.5, color: couleurs.texteMuteSurEncre, marginTop: 4, marginBottom: espacements.l },
  apercuCarte: {
    height: 200,
    borderRadius: rayons.grand,
    backgroundColor: couleurs.encreDoux,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    overflow: 'hidden',
    marginBottom: espacements.l,
    justifyContent: 'flex-end',
  },
  photoApercu: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.3 },
  grille: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderColor: couleurs.ligneEncre },
  pin: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: rayons.pilule,
    borderWidth: 2,
    borderColor: couleurs.encre,
  },
  pinReservable: { backgroundColor: couleurs.or },
  pinAffiche: { backgroundColor: couleurs.texteMuteSurEncre },
  mentionCarte: {
    fontSize: 11,
    color: couleurs.texteMuteSurEncre,
    padding: espacements.s,
    backgroundColor: 'rgba(18,15,12,0.6)',
  },
  sectionTitre: {
    fontFamily: typographie.serif,
    fontSize: 18,
    fontWeight: '700',
    color: couleurs.texteSurEncre,
    marginBottom: espacements.m,
  },
  messageEtat: { color: couleurs.texteMuteSurEncre, marginTop: espacements.s },
});
