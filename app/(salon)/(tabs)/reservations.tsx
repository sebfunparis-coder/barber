import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Badge } from '../../../components/ui/Badge';
import { couleurs, espacements, rayons, typographie } from '../../../constants/theme';
import { useAuth } from '../../../hooks/useAuth';
import {
  listerReservationsDuSalon,
  mettreAJourStatutReservation,
  type ReservationAvecClient,
} from '../../../services/supabase/reservations';
import { obtenirSalonDuProprietaire } from '../../../services/supabase/salons';
import { messageErreur } from '../../../utils/erreurs';

function formaterDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
}

function formaterHeure(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function estAujourdhui(iso: string): boolean {
  return new Date(iso).toDateString() === new Date().toDateString();
}

export default function Reservations() {
  const { profile } = useAuth();
  const [reservations, setReservations] = useState<ReservationAvecClient[]>([]);
  const [chargement, setChargement] = useState(true);
  const [enCours, setEnCours] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const recharger = (salonId: string) => listerReservationsDuSalon(salonId).then(setReservations);

  useEffect(() => {
    if (!profile) return;
    obtenirSalonDuProprietaire(profile.id)
      .then((salon) => (salon ? recharger(salon.id) : Promise.resolve()))
      .finally(() => setChargement(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const changerStatut = async (id: string, statut: 'confirmee' | 'refusee' | 'terminee') => {
    setEnCours(id);
    setErreur(null);
    try {
      await mettreAJourStatutReservation(id, statut);
      setReservations((precedent) => precedent.map((r) => (r.id === id ? { ...r, statut } : r)));
    } catch (e) {
      setErreur(messageErreur(e, 'Échec de la mise à jour de cette réservation.'));
    } finally {
      setEnCours(null);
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
    <View style={styles.page}>
      <Text style={styles.titre}>Réservations</Text>
      <Text style={styles.rappelPriorite}>
        Ces clients ont réservé via l'app : merci de les prioriser sur les clients sans rendez-vous.
      </Text>

      {erreur ? <Text style={styles.messageErreur}>{erreur}</Text> : null}

      <ScrollView contentContainerStyle={styles.liste}>
        {reservations.length === 0 ? (
          <Text style={styles.vide}>Aucune réservation reçue pour l'instant.</Text>
        ) : (
          reservations.map((r) => (
            <View key={r.id} style={styles.carte}>
              <View style={styles.ligneHaut}>
                <Text style={styles.client}>{r.profiles?.nom_complet ?? 'Client'}</Text>
                <View style={styles.badges}>
                  {r.statut === 'confirmee' && estAujourdhui(r.debut) && (
                    <Badge label="★ Prioritaire" variante="or" />
                  )}
                  {r.statut === 'en_attente' && <Badge label="En attente" variante="attente" />}
                  {r.statut === 'confirmee' && <Badge label="Confirmée" variante="or" />}
                  {r.statut === 'refusee' && <Badge label="Refusée" variante="erreur" />}
                  {r.statut === 'annulee' && <Badge label="Annulée" variante="neutre" />}
                  {r.statut === 'terminee' && <Badge label="Terminée" variante="neutre" />}
                </View>
              </View>
              <Text style={styles.meta}>
                {r.prestation_nom} · {formaterDate(r.debut)} à {formaterHeure(r.debut)}
              </Text>
              <Text style={styles.prix}>{r.prix} €</Text>

              {r.statut === 'en_attente' ? (
                <View style={styles.actions}>
                  <Pressable
                    style={styles.boutonRefuser}
                    disabled={enCours === r.id}
                    onPress={() => changerStatut(r.id, 'refusee')}
                  >
                    <Text style={styles.texteBoutonRefuser}>Refuser</Text>
                  </Pressable>
                  <Pressable
                    style={styles.boutonConfirmer}
                    disabled={enCours === r.id}
                    onPress={() => changerStatut(r.id, 'confirmee')}
                  >
                    {enCours === r.id ? (
                      <ActivityIndicator color={couleurs.encre} />
                    ) : (
                      <Text style={styles.texteBoutonConfirmer}>Confirmer</Text>
                    )}
                  </Pressable>
                </View>
              ) : null}

              {r.statut === 'confirmee' ? (
                <Pressable
                  style={styles.boutonTermine}
                  disabled={enCours === r.id}
                  onPress={() => changerStatut(r.id, 'terminee')}
                >
                  {enCours === r.id ? (
                    <ActivityIndicator color={couleurs.texteSurEncre} />
                  ) : (
                    <Text style={styles.texteBoutonTermine}>Marquer comme terminé</Text>
                  )}
                </Pressable>
              ) : null}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: couleurs.encre },
  pageCentree: { alignItems: 'center', justifyContent: 'center' },
  titre: {
    fontFamily: typographie.serif,
    fontSize: 26,
    fontWeight: '700',
    color: couleurs.texteSurEncre,
    padding: espacements.l,
    paddingBottom: espacements.m,
  },
  rappelPriorite: {
    fontSize: 12,
    color: couleurs.texteMuteSurEncre,
    paddingHorizontal: espacements.l,
    paddingBottom: espacements.m,
    lineHeight: 17,
  },
  liste: { padding: espacements.l, paddingTop: espacements.s, gap: espacements.s },
  vide: { color: couleurs.texteMuteSurEncre, textAlign: 'center', marginTop: espacements.xl },
  messageErreur: { color: '#e28a7d', fontSize: 12.5, textAlign: 'center', paddingHorizontal: espacements.l, paddingBottom: espacements.s },
  carte: {
    padding: espacements.m,
    borderRadius: rayons.moyen,
    backgroundColor: couleurs.encreDoux,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    gap: 2,
  },
  ligneHaut: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badges: { flexDirection: 'row', gap: 6 },
  client: { fontSize: 15.5, fontWeight: '700', color: couleurs.texteSurEncre },
  meta: { fontSize: 12.5, color: couleurs.texteMuteSurEncre, marginTop: 2 },
  prix: { fontSize: 14, fontWeight: '700', color: couleurs.or, marginTop: 4 },
  actions: { flexDirection: 'row', gap: espacements.s, marginTop: espacements.s },
  boutonRefuser: {
    flex: 1,
    alignItems: 'center',
    padding: espacements.s + 2,
    borderRadius: rayons.moyen,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
  },
  texteBoutonRefuser: { color: couleurs.texteMuteSurEncre, fontWeight: '700', fontSize: 13 },
  boutonConfirmer: {
    flex: 1,
    alignItems: 'center',
    padding: espacements.s + 2,
    borderRadius: rayons.moyen,
    backgroundColor: couleurs.or,
  },
  texteBoutonConfirmer: { color: couleurs.encre, fontWeight: '700', fontSize: 13 },
  boutonTermine: {
    marginTop: espacements.s,
    alignItems: 'center',
    padding: espacements.s + 2,
    borderRadius: rayons.moyen,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
  },
  texteBoutonTermine: { color: couleurs.texteSurEncre, fontWeight: '700', fontSize: 13 },
});
