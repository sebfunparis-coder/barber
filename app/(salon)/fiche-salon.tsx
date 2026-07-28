import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Badge } from '../../components/ui/Badge';
import { couleurs, espacements, rayons, typographie } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { choisirImage } from '../../services/images/choisirImage';
import { geocoderVille } from '../../services/nominatim/geocode';
import {
  activerAbonnement,
  enregistrerSalonProprietaire,
  obtenirSalonDuProprietaire,
  resilierAbonnement,
} from '../../services/supabase/salons';
import {
  ajouterPhotoSalon,
  listerPhotosSalon,
  mettreAJourLogoSalon,
  supprimerPhotoSalon,
} from '../../services/supabase/storage';
import type { PhotoSalon, Salon } from '../../types/database.types';
import { messageErreur } from '../../utils/erreurs';
import { photoPlaceholder } from '../../utils/photoPlaceholder';

export default function FicheSalonGerant() {
  const { profile } = useAuth();
  const [salon, setSalon] = useState<Salon | null>(null);
  const [nom, setNom] = useState('');
  const [description, setDescription] = useState('');
  const [adresse, setAdresse] = useState('');
  const [horaires, setHoraires] = useState('');
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [message, setMessage] = useState<{ texte: string; type: 'succes' | 'erreur' } | null>(null);
  const [changementAbonnement, setChangementAbonnement] = useState(false);
  const [photos, setPhotos] = useState<PhotoSalon[]>([]);
  const [uploadLogoEnCours, setUploadLogoEnCours] = useState(false);
  const [uploadPhotoEnCours, setUploadPhotoEnCours] = useState(false);

  useEffect(() => {
    if (!profile) return;
    obtenirSalonDuProprietaire(profile.id)
      .then((s) => {
        if (s) {
          setSalon(s);
          setNom(s.nom);
          setDescription(s.description ?? '');
          setAdresse(s.adresse ?? '');
          setHoraires((s.horaires as { texte?: string } | null)?.texte ?? '');
          listerPhotosSalon(s.id).then(setPhotos);
        }
      })
      .finally(() => setChargement(false));
  }, [profile]);

  const changerLogo = async () => {
    if (!salon) return;
    const uri = await choisirImage({ carree: true });
    if (!uri) return;
    setUploadLogoEnCours(true);
    try {
      const url = await mettreAJourLogoSalon(salon.id, uri);
      setSalon({ ...salon, logo_url: url });
    } catch (e) {
      setMessage({ texte: messageErreur(e, "Échec de l'envoi du logo."), type: 'erreur' });
    } finally {
      setUploadLogoEnCours(false);
    }
  };

  const ajouterPhoto = async () => {
    if (!salon) return;
    const uri = await choisirImage();
    if (!uri) return;
    setUploadPhotoEnCours(true);
    try {
      const photo = await ajouterPhotoSalon(salon.id, uri);
      setPhotos((precedent) => [photo, ...precedent]);
    } catch (e) {
      setMessage({ texte: messageErreur(e, "Échec de l'envoi de la photo."), type: 'erreur' });
    } finally {
      setUploadPhotoEnCours(false);
    }
  };

  const retirerPhoto = async (photo: PhotoSalon) => {
    setPhotos((precedent) => precedent.filter((p) => p.id !== photo.id));
    try {
      await supprimerPhotoSalon(photo);
    } catch (e) {
      setMessage({ texte: messageErreur(e, 'Échec de la suppression.'), type: 'erreur' });
    }
  };

  const enregistrer = async () => {
    if (!profile) return;
    setEnregistrement(true);
    setMessage(null);
    try {
      // On ne géocode que si l'adresse a changé (ou à la création), pour ne
      // pas re-solliciter Nominatim à chaque enregistrement sans raison.
      let location: string | undefined;
      if (!salon || adresse !== (salon.adresse ?? '')) {
        const { lat, lon } = await geocoderVille(adresse || 'Paris, France');
        location = `POINT(${lon} ${lat})`;
      }

      const salonEnregistre = await enregistrerSalonProprietaire(profile.id, salon?.id ?? null, {
        nom,
        description,
        adresse,
        horaires: { texte: horaires },
        ...(location ? { location } : {}),
      });
      setSalon(salonEnregistre);
      setMessage({ texte: 'Fiche enregistrée.', type: 'succes' });
    } catch (e) {
      setMessage({ texte: messageErreur(e, "Échec de l'enregistrement."), type: 'erreur' });
    } finally {
      setEnregistrement(false);
    }
  };

  const basculerAbonnement = async () => {
    if (!salon) return;
    setChangementAbonnement(true);
    setMessage(null);
    try {
      const salonMisAJour =
        salon.statut === 'reservable' ? await resilierAbonnement(salon.id) : await activerAbonnement(salon.id);
      setSalon(salonMisAJour);
    } catch (e) {
      setMessage({ texte: messageErreur(e, "Échec de la mise à jour de l'abonnement."), type: 'erreur' });
    } finally {
      setChangementAbonnement(false);
    }
  };

  if (chargement) {
    return (
      <View style={[styles.page, styles.pageCentree]}>
        <ActivityIndicator color={couleurs.or} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.contenu}>
      <Pressable style={styles.vignette} onPress={changerLogo} disabled={!salon || uploadLogoEnCours}>
        {uploadLogoEnCours ? (
          <ActivityIndicator color={couleurs.or} />
        ) : salon?.logo_url ? (
          <Image source={{ uri: salon.logo_url }} style={styles.imageLogo} />
        ) : salon ? (
          <Image source={photoPlaceholder(salon.id)} style={styles.imageLogo} />
        ) : (
          <Text style={styles.initiale}>{(nom || 'S').charAt(0).toUpperCase()}</Text>
        )}
      </Pressable>
      <Text style={styles.aideLogo}>
        {salon ? "Touchez pour changer le logo" : 'Enregistrez la fiche pour pouvoir ajouter un logo'}
      </Text>

      <View style={styles.ligneStatut}>
        <Badge
          label={salon ? (salon.statut === 'reservable' ? 'Réservable' : 'Affiché, non réservable') : 'Pas encore créée'}
          variante={salon?.statut === 'reservable' ? 'or' : 'neutre'}
        />
      </View>

      {salon ? (
        <View style={styles.carteAbonnement}>
          <Text style={styles.titreAbonnement}>Abonnement — 5 €/mois</Text>
          <Text style={styles.texteAbonnement}>
            {salon.statut === 'reservable'
              ? 'Ton salon est réservable : les clients peuvent prendre rendez-vous. + 1 € par réservation prise via l\'app.'
              : "Passe réservable pour ouvrir ton agenda aux réservations en ligne. + 1 € par réservation prise via l'app."}
          </Text>
          <Pressable
            style={[styles.boutonAbonnement, salon.statut === 'reservable' && styles.boutonAbonnementResilier]}
            onPress={basculerAbonnement}
            disabled={changementAbonnement}
          >
            {changementAbonnement ? (
              <ActivityIndicator color={salon.statut === 'reservable' ? couleurs.texteSurEncre : couleurs.encre} />
            ) : (
              <Text style={[styles.texteBoutonAbonnement, salon.statut === 'reservable' && styles.texteBoutonAbonnementResilier]}>
                {salon.statut === 'reservable' ? "Résilier l'abonnement" : "Passer réservable (5 €/mois)"}
              </Text>
            )}
          </Pressable>
          <Text style={styles.noteAbonnement}>
            Paiement réel pas encore branché (Stripe) — ce bouton simule l'activation pour l'instant.
          </Text>
        </View>
      ) : null}

      <Text style={styles.label}>Nom du salon</Text>
      <TextInput
        style={styles.input}
        value={nom}
        onChangeText={setNom}
        placeholder="Nom du salon"
        placeholderTextColor={couleurs.texteMuteSurEncre}
      />

      <Text style={styles.label}>Description</Text>
      <TextInput
        style={[styles.input, styles.zoneTexte]}
        multiline
        value={description}
        onChangeText={setDescription}
        placeholder="Présentez votre salon en quelques mots..."
        placeholderTextColor={couleurs.texteMuteSurEncre}
      />

      <Text style={styles.label}>Adresse</Text>
      <TextInput
        style={styles.input}
        value={adresse}
        onChangeText={setAdresse}
        placeholder="Adresse complète (utilisée pour te localiser sur la carte)"
        placeholderTextColor={couleurs.texteMuteSurEncre}
      />

      <Text style={styles.label}>Horaires d'ouverture</Text>
      <TextInput
        style={styles.input}
        value={horaires}
        onChangeText={setHoraires}
        placeholder="Ex. Mar–Sam 9h–19h"
        placeholderTextColor={couleurs.texteMuteSurEncre}
      />

      {salon ? (
        <>
          <Text style={styles.label}>Galerie photos</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.galerie}>
            <Pressable style={styles.tuileAjout} onPress={ajouterPhoto} disabled={uploadPhotoEnCours}>
              {uploadPhotoEnCours ? (
                <ActivityIndicator color={couleurs.or} />
              ) : (
                <Text style={styles.texteTuileAjout}>+ Ajouter</Text>
              )}
            </Pressable>
            {photos.map((photo) => (
              <View key={photo.id} style={styles.tuilePhoto}>
                <Image source={{ uri: photo.url }} style={styles.imagePhoto} />
                <Pressable style={styles.boutonSupprimerPhoto} onPress={() => retirerPhoto(photo)}>
                  <Text style={styles.texteSupprimerPhoto}>✕</Text>
                </Pressable>
              </View>
            ))}
          </ScrollView>
          {photos.length === 0 ? (
            <Text style={styles.aideGalerie}>Ajoutez des photos de votre salon pour votre fiche publique.</Text>
          ) : null}
        </>
      ) : null}

      {message ? (
        <Text style={[styles.message, message.type === 'erreur' && styles.messageErreur]}>{message.texte}</Text>
      ) : null}

      <Pressable style={styles.bouton} onPress={enregistrer} disabled={enregistrement}>
        {enregistrement ? (
          <ActivityIndicator color={couleurs.encre} />
        ) : (
          <Text style={styles.texteBouton}>{salon ? 'Enregistrer' : 'Créer ma fiche salon'}</Text>
        )}
      </Pressable>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: couleurs.encre },
  pageCentree: { alignItems: 'center', justifyContent: 'center' },
  contenu: { padding: espacements.l, paddingBottom: espacements.xxl },
  vignette: {
    width: 80,
    height: 80,
    borderRadius: rayons.grand,
    backgroundColor: couleurs.encreDoux,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: espacements.m,
  },
  initiale: { fontFamily: typographie.serif, fontSize: 30, color: couleurs.or, fontWeight: '700' },
  imageLogo: { width: '100%', height: '100%', borderRadius: rayons.grand },
  aideLogo: { fontSize: 12, color: couleurs.texteMuteSurEncre, textAlign: 'center', marginBottom: espacements.m },
  ligneStatut: { marginBottom: espacements.m },
  carteAbonnement: {
    padding: espacements.m,
    borderRadius: rayons.grand,
    backgroundColor: couleurs.encreDoux,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    marginBottom: espacements.l,
  },
  titreAbonnement: { fontSize: 15, fontWeight: '700', color: couleurs.texteSurEncre, marginBottom: 6 },
  texteAbonnement: { fontSize: 13, color: couleurs.texteMuteSurEncre, lineHeight: 18, marginBottom: espacements.m },
  boutonAbonnement: {
    backgroundColor: couleurs.or,
    borderRadius: rayons.moyen,
    padding: espacements.m,
    alignItems: 'center',
  },
  boutonAbonnementResilier: { backgroundColor: 'transparent', borderWidth: 1, borderColor: couleurs.ligneEncre },
  texteBoutonAbonnement: { fontSize: 14, fontWeight: '700', color: couleurs.encre },
  texteBoutonAbonnementResilier: { color: couleurs.texteSurEncre },
  noteAbonnement: { fontSize: 11, color: couleurs.texteMuteSurEncre, marginTop: espacements.s, fontStyle: 'italic' },
  label: { fontSize: 12.5, color: couleurs.texteMuteSurEncre, marginBottom: 6, marginTop: espacements.m },
  input: {
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    borderRadius: rayons.moyen,
    padding: espacements.m,
    color: couleurs.texteSurEncre,
    backgroundColor: couleurs.encreDoux,
  },
  zoneTexte: { minHeight: 90, textAlignVertical: 'top' },
  galerie: { marginTop: espacements.s },
  aideGalerie: { fontSize: 12, color: couleurs.texteMuteSurEncre, marginTop: espacements.s },
  tuileAjout: {
    width: 84,
    height: 84,
    borderRadius: rayons.moyen,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: couleurs.ligneEncre,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: espacements.s,
  },
  texteTuileAjout: { fontSize: 12, color: couleurs.or, fontWeight: '700', textAlign: 'center' },
  tuilePhoto: {
    width: 84,
    height: 84,
    borderRadius: rayons.moyen,
    marginRight: espacements.s,
    overflow: 'hidden',
    backgroundColor: couleurs.encreDoux,
  },
  imagePhoto: { width: '100%', height: '100%' },
  boutonSupprimerPhoto: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: rayons.pilule,
    backgroundColor: 'rgba(18,15,12,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  texteSupprimerPhoto: { fontSize: 11, color: couleurs.texteSurEncre, fontWeight: '700' },
  message: { fontSize: 13, color: couleurs.or, marginTop: espacements.m, textAlign: 'center' },
  messageErreur: { color: '#e28a7d' },
  bouton: {
    backgroundColor: couleurs.or,
    borderRadius: rayons.moyen,
    padding: espacements.m,
    alignItems: 'center',
    marginTop: espacements.l,
  },
  texteBouton: { fontSize: 15, fontWeight: '700', color: couleurs.encre },
  note: { fontSize: 12, color: couleurs.texteMuteSurEncre, marginTop: espacements.l, lineHeight: 17, fontStyle: 'italic' },
});
