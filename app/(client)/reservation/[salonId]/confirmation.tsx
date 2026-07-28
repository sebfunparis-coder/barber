import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { couleurs, espacements, rayons, typographie } from '../../../../constants/theme';
import { useAuth } from '../../../../hooks/useAuth';
import { calculerCommission } from '../../../../services/supabase/monetisation';
import { planifierRappelRdv } from '../../../../services/notifications';
import { creerReservation } from '../../../../services/supabase/reservations';
import { obtenirSalon } from '../../../../services/supabase/salons';
import type { Salon } from '../../../../types/database.types';
import { messageErreur } from '../../../../utils/erreurs';

// Traduit les erreurs techniques les plus probables à ce stade en messages
// compréhensibles — en particulier le conflit de créneau : la contrainte
// d'exclusion PostgreSQL (reservations_pas_de_chevauchement, migration 0007)
// peut être déclenchée si un autre client a réservé le même créneau entre le
// moment où celui-ci a été choisi et la confirmation.
function traduireErreur(message: string): string {
  if (message.includes('reservations_pas_de_chevauchement') || message.includes('exclusion constraint')) {
    return 'Ce créneau vient malheureusement d\'être pris par quelqu\'un d\'autre. Merci de choisir un autre horaire.';
  }
  if (message.includes('reservations_insert_client') || message.includes('row-level security')) {
    return 'Ce salon ne semble plus disponible à la réservation. Merci de réessayer depuis la liste des salons.';
  }
  return message;
}

export default function Confirmation() {
  const { session } = useAuth();
  const { salonId, prestationId, prestationNom, prix, dureeMinutes, debutIso } = useLocalSearchParams<{
    salonId: string;
    prestationId: string;
    prestationNom: string;
    prix: string;
    dureeMinutes: string;
    debutIso: string;
  }>();

  const [salon, setSalon] = useState<Salon | null>(null);
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [confirme, setConfirme] = useState(false);

  useEffect(() => {
    obtenirSalon(salonId).then(setSalon).finally(() => setChargement(false));
  }, [salonId]);

  const debut = new Date(debutIso);
  const fin = new Date(debut.getTime() + parseInt(dureeMinutes, 10) * 60_000);

  const confirmer = async () => {
    if (!session || !salon) return;
    setEnregistrement(true);
    setErreur(null);
    try {
      // Commission réduite de moitié si le salon a déjà atteint le palier
      // partenaire ce mois-ci (40 RDV validés, voir services/supabase/monetisation.ts).
      const montantCommission = await calculerCommission(salon.id, salon.commission_fixe);

      await creerReservation({
        client_id: session.user.id,
        salon_id: salon.id,
        prestation_id: prestationId,
        prestation_nom: prestationNom,
        prix: parseFloat(prix),
        debut: debut.toISOString(),
        fin: fin.toISOString(),
        montant_commission: montantCommission,
      });

      // Rappel local 1h avant le RDV — best-effort : une permission refusée
      // ou une erreur de programmation ne doit pas bloquer la réservation,
      // qui est déjà enregistrée à ce stade.
      try {
        await planifierRappelRdv({ salonNom: salon.nom, prestationNom, debut });
      } catch {
        // silencieux : le rappel est un bonus, pas une condition de succès.
      }

      setConfirme(true);
    } catch (e) {
      setErreur(traduireErreur(messageErreur(e, 'Échec de la réservation.')));
    } finally {
      setEnregistrement(false);
    }
  };

  if (chargement) {
    return (
      <View style={[styles.page, styles.pageCentree]}>
        <ActivityIndicator color={couleurs.or} />
      </View>
    );
  }

  if (confirme) {
    return (
      <View style={[styles.page, styles.pageCentree]}>
        <Text style={styles.iconeSucces}>✓</Text>
        <Text style={styles.titre}>Rendez-vous confirmé</Text>
        <Text style={styles.sousTitre}>
          {salon?.nom} · {prestationNom} · {debut.toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}
        </Text>
        <Pressable style={styles.boutonSuivant} onPress={() => router.replace('/(client)/(tabs)/mes-rdv')}>
          <Text style={styles.texteBouton}>Voir mes rendez-vous</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <View style={styles.contenu}>
        <Text style={styles.etape}>Étape 3/3</Text>
        <Text style={styles.titre}>Confirmer le rendez-vous</Text>

        <View style={styles.recap}>
          <View style={styles.ligneRecap}>
            <Text style={styles.labelRecap}>Salon</Text>
            <Text style={styles.valeurRecap}>{salon?.nom}</Text>
          </View>
          <View style={styles.ligneRecap}>
            <Text style={styles.labelRecap}>Prestation</Text>
            <Text style={styles.valeurRecap}>{prestationNom}</Text>
          </View>
          <View style={styles.ligneRecap}>
            <Text style={styles.labelRecap}>Créneau</Text>
            <Text style={styles.valeurRecap}>
              {debut.toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
            </Text>
          </View>
          <View style={[styles.ligneRecap, styles.ligneRecapDerniere]}>
            <Text style={styles.labelRecap}>Total</Text>
            <Text style={styles.prixTotal}>{prix} €</Text>
          </View>
        </View>

        {erreur ? <Text style={styles.messageErreur}>{erreur}</Text> : null}
      </View>

      <View style={styles.pied}>
        <Pressable style={styles.boutonSuivant} onPress={confirmer} disabled={enregistrement}>
          {enregistrement ? (
            <ActivityIndicator color={couleurs.encre} />
          ) : (
            <Text style={styles.texteBouton}>Confirmer la réservation</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: couleurs.encre, justifyContent: 'space-between' },
  pageCentree: { alignItems: 'center', justifyContent: 'center', padding: espacements.l, gap: espacements.s },
  contenu: { padding: espacements.l },
  etape: { fontSize: 12.5, color: couleurs.or, fontWeight: '700', marginBottom: 6 },
  titre: {
    fontFamily: typographie.serif,
    fontSize: 24,
    fontWeight: '700',
    color: couleurs.texteSurEncre,
    textAlign: 'center',
  },
  sousTitre: { fontSize: 14, color: couleurs.texteMuteSurEncre, textAlign: 'center', marginBottom: espacements.l },
  iconeSucces: { fontSize: 40, color: couleurs.or, marginBottom: espacements.s },
  recap: {
    marginTop: espacements.l,
    borderRadius: rayons.grand,
    backgroundColor: couleurs.encreDoux,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    padding: espacements.m,
  },
  ligneRecap: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: espacements.s + 2,
    borderBottomWidth: 1,
    borderBottomColor: couleurs.ligneEncre,
  },
  ligneRecapDerniere: { borderBottomWidth: 0 },
  labelRecap: { fontSize: 13.5, color: couleurs.texteMuteSurEncre },
  valeurRecap: { fontSize: 14, color: couleurs.texteSurEncre, fontWeight: '600' },
  prixTotal: { fontSize: 17, color: couleurs.or, fontWeight: '700' },
  messageErreur: { color: '#e28a7d', textAlign: 'center', marginTop: espacements.m },
  pied: { padding: espacements.l, borderTopWidth: 1, borderTopColor: couleurs.ligneEncre },
  boutonSuivant: { backgroundColor: couleurs.or, borderRadius: rayons.moyen, padding: espacements.m, alignItems: 'center' },
  texteBouton: { fontSize: 15, fontWeight: '700', color: couleurs.encre },
});
