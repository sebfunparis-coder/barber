import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Badge } from '../../../components/ui/Badge';
import { couleurs, espacements, rayons, typographie } from '../../../constants/theme';
import { useAuth } from '../../../hooks/useAuth';
import {
  listerReservationsClient,
  mettreAJourStatutReservation,
  type ReservationAvecSalon,
} from '../../../services/supabase/reservations';
import { messageErreur } from '../../../utils/erreurs';

const ONGLETS = [
  { cle: 'avenir', label: 'À venir' },
  { cle: 'passes', label: 'Passés' },
] as const;

function CarteRendezVous({
  rdv,
  annulationEnCours,
  onAnnuler,
}: {
  rdv: ReservationAvecSalon;
  annulationEnCours: boolean;
  onAnnuler: () => void;
}) {
  const date = new Date(rdv.debut);
  const peutLaisserUnAvis = rdv.statut === 'terminee' && rdv.avis.length === 0;
  const peutAnnuler = rdv.statut === 'en_attente' || rdv.statut === 'confirmee';

  return (
    <View style={styles.carte}>
      <View style={styles.ligneHaut}>
        <Text style={styles.salon}>{rdv.salons?.nom ?? 'Salon'}</Text>
        {rdv.statut === 'confirmee' && <Badge label="Confirmé" variante="or" />}
        {rdv.statut === 'en_attente' && <Badge label="En attente" variante="attente" />}
        {rdv.statut === 'terminee' && <Badge label="Terminé" variante="neutre" />}
        {rdv.statut === 'annulee' && <Badge label="Annulé" variante="neutre" />}
        {rdv.statut === 'refusee' && <Badge label="Refusé" variante="erreur" />}
      </View>
      <Text style={styles.prestation}>{rdv.prestation_nom}</Text>
      <Text style={styles.date}>
        {date.toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}
      </Text>

      {peutLaisserUnAvis ? (
        <Pressable
          style={styles.lienAvis}
          onPress={() =>
            router.push({
              pathname: '/(client)/avis/[reservationId]',
              params: { reservationId: rdv.id, salonId: rdv.salon_id, salonNom: rdv.salons?.nom ?? 'ce salon' },
            })
          }
        >
          <Text style={styles.texteLienAvis}>Laisser un avis →</Text>
        </Pressable>
      ) : null}

      {peutAnnuler ? (
        <Pressable style={styles.lienAnnuler} onPress={onAnnuler} disabled={annulationEnCours}>
          {annulationEnCours ? (
            <ActivityIndicator size="small" color="#e28a7d" />
          ) : (
            <Text style={styles.texteLienAnnuler}>Annuler ce rendez-vous</Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

export default function MesRdv() {
  const { session } = useAuth();
  const [onglet, setOnglet] = useState<(typeof ONGLETS)[number]['cle']>('avenir');
  const [reservations, setReservations] = useState<ReservationAvecSalon[]>([]);
  const [chargement, setChargement] = useState(true);
  const [annulationEnCoursId, setAnnulationEnCoursId] = useState<string | null>(null);
  const [erreurAnnulation, setErreurAnnulation] = useState<string | null>(null);

  // Rechargé à chaque fois que l'écran reprend le focus (retour du tunnel de
  // réservation ou de l'écran "Laisser un avis"), pas seulement au montage.
  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      listerReservationsClient(session.user.id)
        .then(setReservations)
        .finally(() => setChargement(false));
    }, [session])
  );

  const confirmerAnnulation = (id: string) => {
    Alert.alert(
      'Annuler ce rendez-vous ?',
      'Cette action est définitive. Le salon sera prévenu de l\'annulation.',
      [
        { text: 'Non', style: 'cancel' },
        { text: 'Oui, annuler', style: 'destructive', onPress: () => annuler(id) },
      ]
    );
  };

  const annuler = async (id: string) => {
    setAnnulationEnCoursId(id);
    setErreurAnnulation(null);
    try {
      await mettreAJourStatutReservation(id, 'annulee');
      setReservations((precedent) => precedent.map((r) => (r.id === id ? { ...r, statut: 'annulee' } : r)));
    } catch (e) {
      setErreurAnnulation(messageErreur(e, "Échec de l'annulation. Réessaie plus tard."));
    } finally {
      setAnnulationEnCoursId(null);
    }
  };

  const maintenant = Date.now();
  // Un statut définitif (terminee/annulee/refusee) classe toujours en
  // "Passés", même si le créneau stocké est dans le futur (règle d'or : le
  // statut prime sur l'horloge).
  const estDefinitif = (statut: ReservationAvecSalon['statut']) =>
    statut === 'terminee' || statut === 'annulee' || statut === 'refusee';
  const liste = reservations.filter((r) => {
    const passe = estDefinitif(r.statut) || new Date(r.debut).getTime() < maintenant;
    return onglet === 'avenir' ? !passe : passe;
  });

  return (
    <View style={styles.page}>
      <View style={styles.entete}>
        <Text style={styles.titre}>Mes rendez-vous</Text>
        <View style={styles.onglets}>
          {ONGLETS.map((o) => (
            <Pressable
              key={o.cle}
              style={[styles.onglet, onglet === o.cle && styles.ongletActif]}
              onPress={() => setOnglet(o.cle)}
            >
              <Text style={[styles.texteOnglet, onglet === o.cle && styles.texteOngletActif]}>{o.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {erreurAnnulation ? <Text style={styles.erreurAnnulation}>{erreurAnnulation}</Text> : null}

      {chargement ? (
        <ActivityIndicator color={couleurs.or} style={{ marginTop: espacements.l }} />
      ) : (
        <ScrollView contentContainerStyle={styles.liste}>
          {liste.length === 0 ? (
            <Text style={styles.vide}>Aucun rendez-vous {onglet === 'avenir' ? 'à venir' : 'passé'}.</Text>
          ) : (
            liste.map((rdv) => (
              <CarteRendezVous
                key={rdv.id}
                rdv={rdv}
                annulationEnCours={annulationEnCoursId === rdv.id}
                onAnnuler={() => confirmerAnnulation(rdv.id)}
              />
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: couleurs.encre },
  entete: { padding: espacements.l, paddingBottom: espacements.m, gap: espacements.m },
  titre: { fontFamily: typographie.serif, fontSize: 26, fontWeight: '700', color: couleurs.texteSurEncre },
  onglets: { flexDirection: 'row', gap: espacements.s },
  onglet: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: espacements.s + 2,
    borderRadius: rayons.moyen,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
  },
  ongletActif: { backgroundColor: couleurs.or, borderColor: couleurs.or },
  texteOnglet: { fontSize: 13.5, fontWeight: '600', color: couleurs.texteMuteSurEncre },
  texteOngletActif: { color: couleurs.encre },
  liste: { padding: espacements.l, paddingTop: espacements.s, gap: espacements.s },
  carte: {
    padding: espacements.m,
    borderRadius: rayons.moyen,
    backgroundColor: couleurs.encreDoux,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
  },
  ligneHaut: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  salon: { fontSize: 15.5, fontWeight: '700', color: couleurs.texteSurEncre },
  prestation: { fontSize: 13.5, color: couleurs.texteMuteSurEncre, marginTop: 4 },
  date: { fontSize: 12.5, color: couleurs.texteMuteSurEncre, marginTop: 6 },
  lienAvis: { marginTop: espacements.s },
  texteLienAvis: { fontSize: 13, color: couleurs.or, fontWeight: '700' },
  lienAnnuler: { marginTop: espacements.s },
  texteLienAnnuler: { fontSize: 13, color: '#e28a7d', fontWeight: '700' },
  erreurAnnulation: {
    fontSize: 13,
    color: '#e28a7d',
    textAlign: 'center',
    paddingHorizontal: espacements.l,
    marginBottom: espacements.s,
  },
  vide: { color: couleurs.texteMuteSurEncre, textAlign: 'center', marginTop: espacements.xl },
});
