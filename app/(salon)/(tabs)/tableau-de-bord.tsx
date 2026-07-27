import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Badge } from '../../../components/ui/Badge';
import { couleurs, espacements, rayons, typographie } from '../../../constants/theme';
import { useAuth } from '../../../hooks/useAuth';
import { obtenirRdvValidesMoisCourant, obtenirSeuilPalierPartenaire } from '../../../services/supabase/monetisation';
import { listerReservationsDuSalon, type ReservationAvecClient } from '../../../services/supabase/reservations';
import { obtenirSalonDuProprietaire } from '../../../services/supabase/salons';
import type { Salon } from '../../../types/database.types';

function estAujourdhui(iso: string): boolean {
  const d = new Date(iso);
  const auj = new Date();
  return d.toDateString() === auj.toDateString();
}

function estDansLes7Jours(iso: string): boolean {
  const d = new Date(iso).getTime();
  const maintenant = Date.now();
  return d >= maintenant && d <= maintenant + 7 * 24 * 60 * 60 * 1000;
}

export default function TableauDeBord() {
  const { profile, signOut } = useAuth();
  const [salon, setSalon] = useState<Salon | null>(null);
  const [reservations, setReservations] = useState<ReservationAvecClient[]>([]);
  const [chargement, setChargement] = useState(true);
  const [rdvValides, setRdvValides] = useState(0);
  const [seuilPalier, setSeuilPalier] = useState(40);

  useEffect(() => {
    if (!profile) return;
    obtenirSalonDuProprietaire(profile.id)
      .then((s) => {
        setSalon(s);
        if (!s) return;
        return Promise.all([
          listerReservationsDuSalon(s.id).then(setReservations),
          obtenirRdvValidesMoisCourant(s.id).then(setRdvValides),
          obtenirSeuilPalierPartenaire().then(setSeuilPalier),
        ]);
      })
      .finally(() => setChargement(false));
  }, [profile]);

  const aVenir = reservations.filter((r) => new Date(r.debut).getTime() >= Date.now());
  const aujourdhui = reservations.filter((r) => estAujourdhui(r.debut)).length;
  const semaine = reservations.filter((r) => estDansLes7Jours(r.debut)).length;
  const revenuConfirme = reservations
    .filter((r) => r.statut === 'confirmee' || r.statut === 'terminee')
    .reduce((total, r) => total + r.prix, 0);

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.contenu}>
      <View style={styles.enteteLigne}>
        <View style={{ flex: 1 }}>
          <Text style={styles.titre}>{profile?.nom_complet || 'Mon salon'}</Text>
        </View>
        <Pressable onPress={signOut}>
          <Text style={styles.lienDeconnexion}>Déconnexion</Text>
        </Pressable>
      </View>

      {chargement ? (
        <ActivityIndicator color={couleurs.or} style={{ marginTop: espacements.l }} />
      ) : !salon ? (
        <>
          <Text style={styles.sousTitre}>Tu n'as pas encore créé ta fiche salon.</Text>
          <Pressable style={styles.boutonPrincipal} onPress={() => router.push('/(salon)/fiche-salon')}>
            <Text style={styles.texteBoutonPrincipal}>Créer ma fiche salon</Text>
          </Pressable>
        </>
      ) : (
        <>
          <View style={styles.ligneStatut}>
            <Badge
              label={salon.statut === 'reservable' ? 'Réservable' : 'Affiché, non réservable'}
              variante={salon.statut === 'reservable' ? 'or' : 'neutre'}
            />
          </View>

          <Pressable style={styles.lienFiche} onPress={() => router.push('/(salon)/fiche-salon')}>
            <Text style={styles.texteLienFiche}>Gérer ma fiche salon →</Text>
          </Pressable>

          <View style={styles.grilleStats}>
            <View style={styles.carteStat}>
              <Text style={styles.valeurStat}>{aujourdhui}</Text>
              <Text style={styles.labelStat}>Aujourd'hui</Text>
            </View>
            <View style={styles.carteStat}>
              <Text style={styles.valeurStat}>{semaine}</Text>
              <Text style={styles.labelStat}>7 prochains jours</Text>
            </View>
            <View style={styles.carteStat}>
              <Text style={styles.valeurStat}>{revenuConfirme} €</Text>
              <Text style={styles.labelStat}>Revenu confirmé</Text>
            </View>
          </View>

          <View style={styles.cartePalier}>
            <View style={styles.enteteCartePalier}>
              <Text style={styles.titrePalier}>Palier partenaire</Text>
              {rdvValides >= seuilPalier ? <Badge label="-50% atteint" variante="or" /> : null}
            </View>
            <Text style={styles.textePalier}>
              {rdvValides >= seuilPalier
                ? 'Abonnement et commission réduits de moitié sur vos nouvelles réservations ce mois-ci.'
                : `Encore ${seuilPalier - rdvValides} RDV validé(s) ce mois-ci pour passer à -50% sur l'abonnement et la commission.`}
            </Text>
            <View style={styles.barrePalier}>
              <View
                style={[
                  styles.remplissagePalier,
                  { width: `${Math.min(100, (rdvValides / seuilPalier) * 100)}%` },
                ]}
              />
            </View>
            <Text style={styles.compteurPalier}>{rdvValides}/{seuilPalier} RDV validés ce mois-ci</Text>
          </View>

          <View style={styles.enteteSection}>
            <Text style={styles.sectionTitre}>Prochaines réservations</Text>
            <Pressable onPress={() => router.push('/(salon)/(tabs)/reservations')}>
              <Text style={styles.lienVoirTout}>Tout voir</Text>
            </Pressable>
          </View>

          <View style={styles.liste}>
            {aVenir.length === 0 ? (
              <Text style={styles.texteVide}>Aucune réservation à venir.</Text>
            ) : (
              aVenir.slice(0, 3).map((r) => (
                <View key={r.id} style={styles.carteRdv}>
                  <View>
                    <Text style={styles.client}>{r.profiles?.nom_complet ?? 'Client'}</Text>
                    <Text style={styles.meta}>{r.prestation_nom}</Text>
                  </View>
                  <View style={styles.droite}>
                    <Text style={styles.heure}>{new Date(r.debut).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</Text>
                    <Text style={styles.prix}>{r.prix} €</Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: couleurs.encre },
  contenu: { padding: espacements.l, paddingBottom: espacements.xxl },
  enteteLigne: { flexDirection: 'row', alignItems: 'center' },
  titre: { fontFamily: typographie.serif, fontSize: 26, fontWeight: '700', color: couleurs.texteSurEncre },
  lienDeconnexion: { fontSize: 12.5, color: '#e28a7d', fontWeight: '600' },
  sousTitre: { fontSize: 13, color: couleurs.texteMuteSurEncre, marginTop: espacements.m },
  boutonPrincipal: { backgroundColor: couleurs.or, borderRadius: rayons.moyen, padding: espacements.m, alignItems: 'center', marginTop: espacements.m },
  texteBoutonPrincipal: { color: couleurs.encre, fontWeight: '700' },
  ligneStatut: { marginTop: espacements.s, marginBottom: espacements.s },
  lienFiche: { marginBottom: espacements.l },
  texteLienFiche: { fontSize: 13.5, color: couleurs.or, fontWeight: '700' },
  grilleStats: { flexDirection: 'row', gap: espacements.s, marginBottom: espacements.l },
  carteStat: {
    flex: 1,
    padding: espacements.m,
    borderRadius: rayons.moyen,
    backgroundColor: couleurs.encreDoux,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
  },
  valeurStat: { fontFamily: typographie.serif, fontSize: 20, fontWeight: '700', color: couleurs.or },
  labelStat: { fontSize: 11, color: couleurs.texteMuteSurEncre, marginTop: 4 },
  cartePalier: {
    padding: espacements.m,
    borderRadius: rayons.moyen,
    backgroundColor: couleurs.encreDoux,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    marginBottom: espacements.l,
  },
  enteteCartePalier: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  titrePalier: { fontSize: 15, fontWeight: '700', color: couleurs.texteSurEncre },
  textePalier: { fontSize: 12.5, color: couleurs.texteMuteSurEncre, lineHeight: 18, marginBottom: espacements.s },
  barrePalier: { height: 7, borderRadius: rayons.pilule, backgroundColor: couleurs.ligneEncre, overflow: 'hidden' },
  remplissagePalier: { height: '100%', backgroundColor: couleurs.or, borderRadius: rayons.pilule },
  compteurPalier: { fontSize: 11, color: couleurs.texteMuteSurEncre, marginTop: 6 },
  enteteSection: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: espacements.m },
  sectionTitre: { fontFamily: typographie.serif, fontSize: 18, fontWeight: '700', color: couleurs.texteSurEncre },
  lienVoirTout: { fontSize: 13, color: couleurs.or, fontWeight: '600' },
  liste: { gap: espacements.s },
  texteVide: { color: couleurs.texteMuteSurEncre },
  carteRdv: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: espacements.m,
    borderRadius: rayons.moyen,
    backgroundColor: couleurs.encreDoux,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
  },
  client: { fontSize: 15, fontWeight: '700', color: couleurs.texteSurEncre },
  meta: { fontSize: 12.5, color: couleurs.texteMuteSurEncre, marginTop: 2 },
  droite: { alignItems: 'flex-end' },
  heure: { fontSize: 12.5, color: couleurs.texteMuteSurEncre },
  prix: { fontSize: 14, fontWeight: '700', color: couleurs.or, marginTop: 2 },
});
