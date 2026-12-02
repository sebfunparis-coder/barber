import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '../../../hooks/useAuth';
import { couleurs, espacements, rayons, typographie } from '../../../constants/theme';
import {
  listerMesRecompenses,
  obtenirMaProgressionFidelite,
  reclamerRecompense,
} from '../../../services/supabase/fidelite';
import type { ProgressionFidelite, RecompenseFidelite } from '../../../types/database.types';
import { messageErreur } from '../../../utils/erreurs';

const SEUIL_FIDELITE = 20;

export default function Profil() {
  const { session, profile, signOut } = useAuth();
  const initiale = (profile?.nom_complet || session?.user.email || '?').charAt(0).toUpperCase();

  const [progression, setProgression] = useState<ProgressionFidelite | null>(null);
  const [recompenses, setRecompenses] = useState<RecompenseFidelite[]>([]);
  const [chargement, setChargement] = useState(true);
  const [reclamationEnCours, setReclamationEnCours] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      Promise.all([obtenirMaProgressionFidelite(), listerMesRecompenses()])
        .then(([p, r]) => {
          setProgression(p);
          setRecompenses(r);
        })
        .finally(() => setChargement(false));
    }, [])
  );

  const confirmerReclamation = (id: string) => {
    Alert.alert(
      'Marquer cette récompense comme récupérée ?',
      'À faire uniquement après avoir réellement retiré ton pot de cire en salon — cette action est définitive et ne peut pas être annulée.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Confirmer', onPress: () => reclamer(id) },
      ]
    );
  };

  const reclamer = async (id: string) => {
    setReclamationEnCours(id);
    setErreur(null);
    try {
      await reclamerRecompense(id);
      setRecompenses((precedent) => precedent.map((r) => (r.id === id ? { ...r, reclamee: true } : r)));
    } catch (e) {
      setErreur(messageErreur(e, 'Échec de la réclamation de cette récompense.'));
    } finally {
      setReclamationEnCours(null);
    }
  };

  const coupesRestantes = progression?.restant_avant_prochain ?? SEUIL_FIDELITE;
  const progressionRatio = Math.min(1, (SEUIL_FIDELITE - coupesRestantes) / SEUIL_FIDELITE);

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.contenu}>
      <View style={styles.entete}>
        <View style={styles.avatar}>
          <Text style={styles.initiale}>{initiale}</Text>
        </View>
        <Text style={styles.nom}>{profile?.nom_complet || 'Mon profil'}</Text>
        <Text style={styles.email}>{session?.user.email}</Text>
      </View>

      <View style={styles.menu}>
        <View style={styles.ligneMenu}>
          <Text style={styles.texteMenu}>Compte</Text>
          <Text style={styles.valeurMenu}>Client</Text>
        </View>
        <View style={[styles.ligneMenu, styles.ligneMenuDerniere]}>
          <Text style={styles.texteMenu}>Notifications</Text>
          <Text style={styles.valeurMenu}>Activées</Text>
        </View>
      </View>

      <View style={styles.enteteFidelite}>
        <Image source={require('../../../assets/icones/barber-pole.png')} style={styles.iconeFidelite} resizeMode="contain" />
        <Text style={styles.titreSection}>Fidélité</Text>
      </View>
      {erreur ? <Text style={styles.messageErreur}>{erreur}</Text> : null}
      {chargement ? (
        <ActivityIndicator color={couleurs.or} style={{ marginBottom: espacements.l }} />
      ) : (
        <>
          <View style={styles.carteFidelite}>
            <Text style={styles.texteProgression}>
              {coupesRestantes === SEUIL_FIDELITE
                ? 'Réservez votre prochaine coupe pour démarrer votre prochain pot de cire.'
                : `Encore ${coupesRestantes} coupe${coupesRestantes > 1 ? 's' : ''} avant votre prochain pot de cire offert par The Barbs.`}
            </Text>
            <View style={styles.barreProgression}>
              <View style={[styles.remplissageProgression, { width: `${progressionRatio * 100}%` }]} />
            </View>
            <Text style={styles.texteTotalCoupes}>{progression?.total_termine ?? 0} coupe(s) réservée(s) au total</Text>
          </View>

          {recompenses.length > 0 ? (
            <View style={styles.listeRecompenses}>
              {recompenses.map((r) => (
                <View key={r.id} style={styles.ligneRecompense}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.nomRecompense}>Pot de cire — {r.seuil}e coupe</Text>
                    <Text style={styles.dateRecompense}>
                      Obtenu le {new Date(r.obtenue_le).toLocaleDateString('fr-FR')}
                    </Text>
                  </View>
                  {r.reclamee ? (
                    <Text style={styles.badgeUtilise}>Récupéré</Text>
                  ) : (
                    <Pressable
                      style={styles.boutonReclamer}
                      onPress={() => confirmerReclamation(r.id)}
                      disabled={reclamationEnCours === r.id}
                    >
                      {reclamationEnCours === r.id ? (
                        <ActivityIndicator color={couleurs.encre} size="small" />
                      ) : (
                        <Text style={styles.texteBoutonReclamer}>Marquer récupéré</Text>
                      )}
                    </Pressable>
                  )}
                </View>
              ))}
            </View>
          ) : null}
        </>
      )}

      <Pressable style={styles.boutonDeconnexion} onPress={signOut}>
        <Text style={styles.texteBoutonDeconnexion}>Se déconnecter</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: couleurs.encre },
  contenu: { padding: espacements.l, paddingBottom: espacements.xxl },
  entete: { alignItems: 'center', paddingVertical: espacements.xl },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: rayons.pilule,
    backgroundColor: couleurs.encreDoux,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: espacements.m,
  },
  initiale: { fontFamily: typographie.serif, fontSize: 28, color: couleurs.or, fontWeight: '700' },
  nom: { fontFamily: typographie.serif, fontSize: 20, fontWeight: '700', color: couleurs.texteSurEncre },
  email: { fontSize: 13.5, color: couleurs.texteMuteSurEncre, marginTop: 4 },
  menu: {
    borderRadius: rayons.grand,
    backgroundColor: couleurs.encreDoux,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    marginBottom: espacements.l,
  },
  ligneMenu: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: espacements.m,
    borderBottomWidth: 1,
    borderBottomColor: couleurs.ligneEncre,
  },
  texteMenu: { fontSize: 14.5, color: couleurs.texteSurEncre },
  valeurMenu: { fontSize: 14.5, color: couleurs.texteMuteSurEncre },
  ligneMenuDerniere: { borderBottomWidth: 0 },
  enteteFidelite: { flexDirection: 'row', alignItems: 'center', gap: espacements.s, marginBottom: espacements.s },
  iconeFidelite: { width: 12, height: 22 },
  titreSection: {
    fontFamily: typographie.serif,
    fontSize: 17,
    fontWeight: '700',
    color: couleurs.texteSurEncre,
  },
  carteFidelite: {
    borderRadius: rayons.grand,
    backgroundColor: couleurs.encreDoux,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    padding: espacements.m,
    marginBottom: espacements.m,
  },
  texteProgression: { fontSize: 13.5, color: couleurs.texteSurEncre, lineHeight: 19, marginBottom: espacements.s },
  barreProgression: {
    height: 8,
    borderRadius: rayons.pilule,
    backgroundColor: couleurs.ligneEncre,
    overflow: 'hidden',
  },
  remplissageProgression: { height: '100%', backgroundColor: couleurs.or, borderRadius: rayons.pilule },
  texteTotalCoupes: { fontSize: 12, color: couleurs.texteMuteSurEncre, marginTop: espacements.s },
  messageErreur: { color: '#e28a7d', fontSize: 12.5, textAlign: 'center', marginBottom: espacements.s },
  listeRecompenses: {
    borderRadius: rayons.grand,
    backgroundColor: couleurs.encreDoux,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    marginBottom: espacements.l,
  },
  ligneRecompense: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: espacements.m,
    borderBottomWidth: 1,
    borderBottomColor: couleurs.ligneEncre,
    gap: espacements.s,
  },
  nomRecompense: { fontSize: 14, fontWeight: '600', color: couleurs.texteSurEncre },
  dateRecompense: { fontSize: 12, color: couleurs.texteMuteSurEncre, marginTop: 2 },
  badgeUtilise: { fontSize: 12, color: couleurs.texteMuteSurEncre, fontWeight: '600' },
  boutonReclamer: { backgroundColor: couleurs.or, borderRadius: rayons.moyen, paddingHorizontal: espacements.m, paddingVertical: 8 },
  texteBoutonReclamer: { fontSize: 12.5, fontWeight: '700', color: couleurs.encre },
  boutonDeconnexion: {
    borderRadius: rayons.moyen,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    padding: espacements.m,
    alignItems: 'center',
  },
  texteBoutonDeconnexion: { color: '#e28a7d', fontWeight: '700', fontSize: 14.5 },
});
