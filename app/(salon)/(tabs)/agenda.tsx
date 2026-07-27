import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { couleurs, espacements, rayons, typographie } from '../../../constants/theme';
import { useAuth } from '../../../hooks/useAuth';
import {
  ajouterBlocage,
  definirJourAgenda,
  listerBlocagesDuSalon,
  listerDisponibilitesDuSalon,
  supprimerBlocage,
} from '../../../services/supabase/disponibilites';
import { obtenirSalonDuProprietaire } from '../../../services/supabase/salons';
import type { Blocage, Disponibilite } from '../../../types/database.types';

const NOMS_JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const HORAIRES_PAR_DEFAUT = { debut: '09:00', fin: '19:00' };
const FORMAT_HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;

type JourAgenda = { ouvert: boolean; heureDebut: string; heureFin: string };

export default function Agenda() {
  const { profile } = useAuth();
  const [salonId, setSalonId] = useState<string | null>(null);
  const [jours, setJours] = useState<JourAgenda[]>(
    NOMS_JOURS.map(() => ({ ouvert: false, heureDebut: HORAIRES_PAR_DEFAUT.debut, heureFin: HORAIRES_PAR_DEFAUT.fin }))
  );
  const [blocages, setBlocages] = useState<Blocage[]>([]);
  const [chargement, setChargement] = useState(true);
  const [formulaireBlocageOuvert, setFormulaireBlocageOuvert] = useState(false);
  const [dateBlocage, setDateBlocage] = useState('');
  const [motifBlocage, setMotifBlocage] = useState('');

  useEffect(() => {
    if (!profile) return;
    obtenirSalonDuProprietaire(profile.id)
      .then(async (salon) => {
        if (!salon) return;
        setSalonId(salon.id);
        const [dispos, blocagesDuSalon] = await Promise.all([
          listerDisponibilitesDuSalon(salon.id),
          listerBlocagesDuSalon(salon.id),
        ]);
        appliquerDisponibilites(dispos);
        setBlocages(blocagesDuSalon);
      })
      .finally(() => setChargement(false));
  }, [profile]);

  function appliquerDisponibilites(dispos: Disponibilite[]) {
    setJours((precedent) =>
      precedent.map((jour, index) => {
        const regle = dispos.find((d) => d.jour_semaine === index);
        return regle
          ? { ouvert: true, heureDebut: regle.heure_debut.slice(0, 5), heureFin: regle.heure_fin.slice(0, 5) }
          : { ...jour, ouvert: false };
      })
    );
  }

  const basculerJour = async (index: number) => {
    if (!salonId) return;
    const nouveauJour = { ...jours[index], ouvert: !jours[index].ouvert };
    setJours((precedent) => precedent.map((j, i) => (i === index ? nouveauJour : j)));
    await definirJourAgenda(salonId, index, nouveauJour.ouvert, nouveauJour.heureDebut, nouveauJour.heureFin);
  };

  const modifierHeure = (index: number, champ: 'heureDebut' | 'heureFin', valeur: string) => {
    setJours((precedent) => precedent.map((j, i) => (i === index ? { ...j, [champ]: valeur } : j)));
  };

  // Enregistre au moment où le champ perd le focus plutôt qu'à chaque frappe,
  // et seulement si l'heure est valide — sinon on garde la dernière valeur en
  // base sans planter sur une saisie provisoirement incomplète (ex. "9").
  const enregistrerHeure = async (index: number) => {
    if (!salonId) return;
    const jour = jours[index];
    if (!jour.ouvert || !FORMAT_HEURE.test(jour.heureDebut) || !FORMAT_HEURE.test(jour.heureFin)) return;
    await definirJourAgenda(salonId, index, true, jour.heureDebut, jour.heureFin);
  };

  const ajouterUnBlocage = async () => {
    if (!salonId || !dateBlocage) return;
    const debut = new Date(`${dateBlocage}T00:00:00`);
    const fin = new Date(`${dateBlocage}T23:59:59`);
    const blocage = await ajouterBlocage(salonId, {
      debut: debut.toISOString(),
      fin: fin.toISOString(),
      motif: motifBlocage || null,
    });
    setBlocages((precedent) => [...precedent, blocage]);
    setDateBlocage('');
    setMotifBlocage('');
    setFormulaireBlocageOuvert(false);
  };

  const retirerBlocage = async (id: string) => {
    await supprimerBlocage(id);
    setBlocages((precedent) => precedent.filter((b) => b.id !== id));
  };

  if (chargement) {
    return (
      <View style={[styles.page, styles.pageCentree]}>
        <ActivityIndicator color={couleurs.or} />
      </View>
    );
  }

  if (!salonId) {
    return (
      <View style={[styles.page, styles.pageCentree, { padding: espacements.l }]}>
        <Text style={styles.texteVide}>Crée d'abord ta fiche salon avant de configurer ton agenda.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.contenu}>
      <Text style={styles.titre}>Agenda</Text>
      <Text style={styles.sousTitre}>Règles d'ouverture récurrentes — les créneaux réservables en découlent réellement</Text>

      <View style={styles.liste}>
        {NOMS_JOURS.map((nom, index) => (
          <View key={nom} style={styles.ligneJour}>
            <View style={styles.infosJour}>
              <Text style={styles.nomJour}>{nom}</Text>
              {jours[index].ouvert ? (
                <View style={styles.ligneHeures}>
                  <TextInput
                    style={styles.inputHeure}
                    value={jours[index].heureDebut}
                    onChangeText={(v) => modifierHeure(index, 'heureDebut', v)}
                    onEndEditing={() => enregistrerHeure(index)}
                    placeholder="09:00"
                    placeholderTextColor={couleurs.texteMuteSurEncre}
                    keyboardType="numbers-and-punctuation"
                    maxLength={5}
                  />
                  <Text style={styles.tiretHeures}>–</Text>
                  <TextInput
                    style={styles.inputHeure}
                    value={jours[index].heureFin}
                    onChangeText={(v) => modifierHeure(index, 'heureFin', v)}
                    onEndEditing={() => enregistrerHeure(index)}
                    placeholder="19:00"
                    placeholderTextColor={couleurs.texteMuteSurEncre}
                    keyboardType="numbers-and-punctuation"
                    maxLength={5}
                  />
                </View>
              ) : (
                <Text style={[styles.horaires, styles.horairesFerme]}>Fermé</Text>
              )}
            </View>
            <Switch
              value={jours[index].ouvert}
              onValueChange={() => basculerJour(index)}
              trackColor={{ false: couleurs.ligneEncre, true: couleurs.or }}
              thumbColor={couleurs.papier}
            />
          </View>
        ))}
      </View>

      <View style={styles.enteteBlocages}>
        <Text style={styles.titreBlocage}>Blocages ponctuels</Text>
        <Pressable onPress={() => setFormulaireBlocageOuvert((v) => !v)}>
          <Text style={styles.lienAjouterBlocage}>{formulaireBlocageOuvert ? 'Annuler' : '+ Ajouter'}</Text>
        </Pressable>
      </View>

      {formulaireBlocageOuvert ? (
        <View style={styles.formulaireBlocage}>
          <TextInput
            style={styles.input}
            placeholder="Date (AAAA-MM-JJ)"
            placeholderTextColor={couleurs.texteMuteSurEncre}
            value={dateBlocage}
            onChangeText={setDateBlocage}
          />
          <TextInput
            style={styles.input}
            placeholder="Motif (ex. congés)"
            placeholderTextColor={couleurs.texteMuteSurEncre}
            value={motifBlocage}
            onChangeText={setMotifBlocage}
          />
          <Pressable style={styles.boutonValider} onPress={ajouterUnBlocage}>
            <Text style={styles.texteBoutonValider}>Bloquer cette journée</Text>
          </Pressable>
        </View>
      ) : null}

      {blocages.length === 0 ? (
        <Text style={styles.texteBlocageVide}>Aucun congé programmé.</Text>
      ) : (
        <View style={styles.liste}>
          {blocages.map((b) => (
            <View key={b.id} style={styles.ligneBlocage}>
              <View>
                <Text style={styles.dateBlocage}>
                  {new Date(b.debut).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
                </Text>
                {b.motif ? <Text style={styles.motifBlocage}>{b.motif}</Text> : null}
              </View>
              <Pressable onPress={() => retirerBlocage(b.id)}>
                <Text style={styles.lienSupprimer}>Retirer</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: couleurs.encre },
  pageCentree: { alignItems: 'center', justifyContent: 'center' },
  contenu: { padding: espacements.l, paddingBottom: espacements.xxl },
  titre: { fontFamily: typographie.serif, fontSize: 26, fontWeight: '700', color: couleurs.texteSurEncre },
  sousTitre: { fontSize: 12.5, color: couleurs.texteMuteSurEncre, marginTop: 4, marginBottom: espacements.l, lineHeight: 18 },
  liste: { borderRadius: rayons.grand, backgroundColor: couleurs.encreDoux, borderWidth: 1, borderColor: couleurs.ligneEncre },
  ligneJour: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: espacements.m,
    borderBottomWidth: 1,
    borderBottomColor: couleurs.ligneEncre,
  },
  infosJour: { gap: 4, flex: 1 },
  nomJour: { fontSize: 14.5, fontWeight: '700', color: couleurs.texteSurEncre },
  horaires: { fontSize: 12.5, color: couleurs.texteMuteSurEncre },
  horairesFerme: { opacity: 0.6 },
  ligneHeures: { flexDirection: 'row', alignItems: 'center', gap: espacements.s },
  inputHeure: {
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    borderRadius: rayons.moyen,
    paddingHorizontal: espacements.s,
    paddingVertical: 6,
    color: couleurs.texteSurEncre,
    backgroundColor: couleurs.encre,
    fontSize: 12.5,
    width: 64,
    textAlign: 'center',
  },
  tiretHeures: { color: couleurs.texteMuteSurEncre, fontSize: 12.5 },
  enteteBlocages: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: espacements.l,
    marginBottom: espacements.m,
  },
  titreBlocage: { fontSize: 15, fontWeight: '700', color: couleurs.texteSurEncre },
  lienAjouterBlocage: { fontSize: 13, color: couleurs.or, fontWeight: '700' },
  formulaireBlocage: {
    padding: espacements.m,
    borderRadius: rayons.moyen,
    backgroundColor: couleurs.encreDoux,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    gap: espacements.s,
    marginBottom: espacements.m,
  },
  input: {
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    borderRadius: rayons.moyen,
    padding: espacements.m,
    color: couleurs.texteSurEncre,
    backgroundColor: couleurs.encre,
  },
  boutonValider: { backgroundColor: couleurs.or, borderRadius: rayons.moyen, padding: espacements.m, alignItems: 'center' },
  texteBoutonValider: { color: couleurs.encre, fontWeight: '700' },
  texteBlocageVide: { fontSize: 13, color: couleurs.texteMuteSurEncre },
  ligneBlocage: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: espacements.m,
    borderBottomWidth: 1,
    borderBottomColor: couleurs.ligneEncre,
  },
  dateBlocage: { fontSize: 14, fontWeight: '600', color: couleurs.texteSurEncre, textTransform: 'capitalize' },
  motifBlocage: { fontSize: 12.5, color: couleurs.texteMuteSurEncre, marginTop: 2 },
  lienSupprimer: { fontSize: 12.5, color: '#e28a7d', fontWeight: '600' },
  texteVide: { color: couleurs.texteMuteSurEncre, textAlign: 'center' },
});
