import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BadgeStatutSalon } from '../../../components/ui/Badge';
import { couleurs, espacements, rayons, typographie } from '../../../constants/theme';
import { listerAvisDuSalon } from '../../../services/supabase/avis';
import { listerPrestationsDuSalon } from '../../../services/supabase/prestations';
import { obtenirSalon } from '../../../services/supabase/salons';
import { listerPhotosSalon } from '../../../services/supabase/storage';
import type { Avis, PhotoSalon, Prestation, Salon } from '../../../types/database.types';

export default function FicheSalon() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [salon, setSalon] = useState<Salon | null>(null);
  const [prestations, setPrestations] = useState<Prestation[]>([]);
  const [avis, setAvis] = useState<Avis[]>([]);
  const [photos, setPhotos] = useState<PhotoSalon[]>([]);
  const [chargement, setChargement] = useState(true);

  useEffect(() => {
    Promise.all([obtenirSalon(id), listerPrestationsDuSalon(id), listerAvisDuSalon(id), listerPhotosSalon(id)])
      .then(([s, p, a, photosSalon]) => {
        setSalon(s);
        setPrestations(p);
        setAvis(a);
        setPhotos(photosSalon);
      })
      .finally(() => setChargement(false));
  }, [id]);

  if (chargement) {
    return (
      <View style={[styles.page, styles.pageCentree]}>
        <ActivityIndicator color={couleurs.or} />
      </View>
    );
  }

  if (!salon) {
    return (
      <View style={[styles.page, styles.pageCentree]}>
        <Text style={styles.meta}>Salon introuvable.</Text>
      </View>
    );
  }

  const estReservable = salon.statut === 'reservable';

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.contenu}>
      <View style={styles.vignette}>
        {salon.logo_url ? (
          <Image source={{ uri: salon.logo_url }} style={styles.imageLogo} />
        ) : (
          <Text style={styles.initiale}>{salon.nom.charAt(0).toUpperCase()}</Text>
        )}
      </View>

      <View style={styles.enteteLigne}>
        <Text style={styles.nom}>{salon.nom}</Text>
        <BadgeStatutSalon statut={salon.statut} />
      </View>
      <Text style={styles.meta}>
        ★ {salon.note_moyenne.toFixed(1)} ({salon.nombre_avis} avis)
      </Text>
      {salon.adresse ? <Text style={styles.meta}>{salon.adresse}</Text> : null}
      {(salon.horaires as { texte?: string } | null)?.texte ? (
        <Text style={styles.meta}>{(salon.horaires as { texte?: string }).texte}</Text>
      ) : null}
      {salon.description ? <Text style={styles.description}>{salon.description}</Text> : null}

      {photos.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.galerie}>
          {photos.map((photo) => (
            <Image key={photo.id} source={{ uri: photo.url }} style={styles.imageGalerie} />
          ))}
        </ScrollView>
      ) : null}

      {!estReservable ? (
        <View style={styles.avertissement}>
          <Text style={styles.texteAvertissement}>
            Ce salon est affiché à titre indicatif (source OpenStreetMap) et n'est pas encore partenaire.
            La réservation en ligne n'est pas disponible.
          </Text>
        </View>
      ) : null}

      <Text style={styles.sectionTitre}>Prestations</Text>
      <View style={styles.liste}>
        {prestations.length === 0 ? (
          <Text style={styles.meta}>Aucune prestation renseignée pour l'instant.</Text>
        ) : (
          prestations.map((prestation) => (
            <View key={prestation.id} style={styles.lignePrestation}>
              <View>
                <Text style={styles.nomPrestation}>{prestation.nom}</Text>
                <Text style={styles.meta}>{prestation.duree_minutes} min</Text>
              </View>
              <Text style={styles.prix}>{prestation.prix} €</Text>
            </View>
          ))
        )}
      </View>

      <Text style={styles.sectionTitre}>Avis</Text>
      <View style={styles.liste}>
        {avis.length === 0 ? (
          <Text style={styles.meta}>Aucun avis pour l'instant.</Text>
        ) : (
          avis.map((a) => (
            <View key={a.id} style={styles.carteAvis}>
              <View style={styles.enteteAvis}>
                <Text style={styles.noteAvis}>★ {a.note}</Text>
              </View>
              {a.commentaire ? <Text style={styles.commentaireAvis}>{a.commentaire}</Text> : null}
            </View>
          ))
        )}
      </View>

      <View style={{ height: 90 }} />

      <View style={styles.pied}>
        <Pressable
          style={[styles.boutonReserver, !estReservable && styles.boutonDesactive]}
          disabled={!estReservable}
          onPress={() => router.push(`/(client)/reservation/${salon.id}/prestation`)}
        >
          <Text style={[styles.texteBoutonReserver, !estReservable && styles.texteBoutonDesactive]}>
            {estReservable ? 'Réserver' : 'Réservation indisponible'}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: couleurs.encre },
  pageCentree: { alignItems: 'center', justifyContent: 'center' },
  contenu: { padding: espacements.l },
  vignette: {
    width: 88,
    height: 88,
    borderRadius: rayons.grand,
    backgroundColor: couleurs.encreDoux,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: espacements.m,
    overflow: 'hidden',
  },
  imageLogo: { width: '100%', height: '100%' },
  initiale: { fontFamily: typographie.serif, fontSize: 34, color: couleurs.or, fontWeight: '700' },
  galerie: { marginTop: espacements.m },
  imageGalerie: {
    width: 140,
    height: 100,
    borderRadius: rayons.moyen,
    marginRight: espacements.s,
    backgroundColor: couleurs.encreDoux,
  },
  enteteLigne: { flexDirection: 'row', alignItems: 'center', gap: espacements.s, marginBottom: 4 },
  nom: { fontFamily: typographie.serif, fontSize: 24, fontWeight: '700', color: couleurs.texteSurEncre, flexShrink: 1 },
  meta: { fontSize: 13.5, color: couleurs.texteMuteSurEncre, marginTop: 2 },
  description: { fontSize: 13.5, color: couleurs.texteMuteSurEncre, marginTop: espacements.s, lineHeight: 19 },
  avertissement: {
    marginTop: espacements.m,
    padding: espacements.m,
    borderRadius: rayons.moyen,
    backgroundColor: couleurs.encreDoux,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
  },
  texteAvertissement: { fontSize: 12.5, color: couleurs.texteMuteSurEncre, lineHeight: 18 },
  sectionTitre: {
    fontFamily: typographie.serif,
    fontSize: 18,
    fontWeight: '700',
    color: couleurs.texteSurEncre,
    marginTop: espacements.l,
    marginBottom: espacements.m,
  },
  liste: { gap: espacements.s },
  lignePrestation: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: espacements.m,
    borderRadius: rayons.moyen,
    backgroundColor: couleurs.encreDoux,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
  },
  nomPrestation: { fontSize: 15, fontWeight: '600', color: couleurs.texteSurEncre },
  prix: { fontSize: 15, fontWeight: '700', color: couleurs.or },
  carteAvis: {
    padding: espacements.m,
    borderRadius: rayons.moyen,
    backgroundColor: couleurs.encreDoux,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
  },
  enteteAvis: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  noteAvis: { fontSize: 13, color: couleurs.or, fontWeight: '700' },
  commentaireAvis: { fontSize: 13.5, color: couleurs.texteMuteSurEncre, lineHeight: 19 },
  pied: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: espacements.l,
    backgroundColor: couleurs.encre,
    borderTopWidth: 1,
    borderTopColor: couleurs.ligneEncre,
  },
  boutonReserver: {
    backgroundColor: couleurs.or,
    borderRadius: rayons.moyen,
    padding: espacements.m,
    alignItems: 'center',
  },
  boutonDesactive: { backgroundColor: couleurs.encreDoux, borderWidth: 1, borderColor: couleurs.ligneEncre },
  texteBoutonReserver: { fontSize: 15, fontWeight: '700', color: couleurs.encre },
  texteBoutonDesactive: { color: couleurs.texteMuteSurEncre },
});
