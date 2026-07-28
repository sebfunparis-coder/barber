import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { couleurs, espacements, rayons, typographie } from '../../../constants/theme';
import { useAuth } from '../../../hooks/useAuth';
import { creerAvis } from '../../../services/supabase/avis';
import { messageErreur } from '../../../utils/erreurs';

const ETOILES = [1, 2, 3, 4, 5];

export default function LaisserUnAvis() {
  const { session } = useAuth();
  const { reservationId, salonId, salonNom } = useLocalSearchParams<{
    reservationId: string;
    salonId: string;
    salonNom: string;
  }>();
  const [note, setNote] = useState(0);
  const [commentaire, setCommentaire] = useState('');
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const envoyer = async () => {
    if (!session || note === 0) return;
    setEnregistrement(true);
    setErreur(null);
    try {
      await creerAvis({
        salon_id: salonId,
        client_id: session.user.id,
        reservation_id: reservationId,
        note,
        commentaire: commentaire || null,
      });
      router.back();
    } catch (e) {
      setErreur(messageErreur(e, "Échec de l'envoi de l'avis."));
    } finally {
      setEnregistrement(false);
    }
  };

  return (
    <View style={styles.page}>
      <Text style={styles.titre}>Ton avis sur {salonNom}</Text>
      <Text style={styles.sousTitre}>Comment s'est passé ton rendez-vous ?</Text>

      <View style={styles.etoiles}>
        {ETOILES.map((valeur) => (
          <Pressable key={valeur} onPress={() => setNote(valeur)} hitSlop={8}>
            <Text style={[styles.etoile, valeur <= note && styles.etoileRemplie]}>★</Text>
          </Pressable>
        ))}
      </View>

      <TextInput
        style={styles.commentaire}
        placeholder="Un commentaire à ajouter ? (facultatif)"
        placeholderTextColor={couleurs.texteMuteSurEncre}
        multiline
        value={commentaire}
        onChangeText={setCommentaire}
      />

      {erreur ? <Text style={styles.erreur}>{erreur}</Text> : null}

      <Pressable style={[styles.bouton, note === 0 && styles.boutonDesactive]} onPress={envoyer} disabled={note === 0 || enregistrement}>
        {enregistrement ? (
          <ActivityIndicator color={couleurs.encre} />
        ) : (
          <Text style={styles.texteBouton}>Envoyer mon avis</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: couleurs.encre, padding: espacements.l },
  titre: { fontFamily: typographie.serif, fontSize: 22, fontWeight: '700', color: couleurs.texteSurEncre, marginTop: espacements.l },
  sousTitre: { fontSize: 13.5, color: couleurs.texteMuteSurEncre, marginTop: 4, marginBottom: espacements.l },
  etoiles: { flexDirection: 'row', gap: espacements.s, marginBottom: espacements.l },
  etoile: { fontSize: 40, color: couleurs.ligneEncre },
  etoileRemplie: { color: couleurs.or },
  commentaire: {
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    borderRadius: rayons.moyen,
    padding: espacements.m,
    color: couleurs.texteSurEncre,
    backgroundColor: couleurs.encreDoux,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  erreur: { color: '#e28a7d', marginTop: espacements.m, textAlign: 'center' },
  bouton: { backgroundColor: couleurs.or, borderRadius: rayons.moyen, padding: espacements.m, alignItems: 'center', marginTop: espacements.l },
  boutonDesactive: { backgroundColor: couleurs.encreDoux, borderWidth: 1, borderColor: couleurs.ligneEncre },
  texteBouton: { fontSize: 15, fontWeight: '700', color: couleurs.encre },
});
