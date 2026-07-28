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
import { messageErreur } from '../../../utils/erreurs';

const NOMS_JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const HORAIRES_PAR_DEFAUT = { debut: '09:00', fin: '19:00' };
const FORMAT_HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;
const FORMAT_DATE = /^\d{4}-\d{2}-\d{2}$/;

// Le moteur JS de l'app (Hermes) est plus permissif que Node avec un ISO
// malformé : `new Date('2026-13-45T00:00:00')` n'y renvoie pas Invalid Date,
// il "roule" silencieusement vers une autre date réelle. On valide donc les
// composants nous-mêmes via le constructeur numérique (année, mois, jour),
// dont le comportement de rollover est standard et prévisible sur tous les
// moteurs JS : si les composants ne correspondent plus après reconstruction,
// la date d'origine n'existait pas.
function estDateCalendaireValide(iso: string): boolean {
  const [annee, mois, jour] = iso.split('-').map(Number);
  const date = new Date(annee, mois - 1, jour);
  return date.getFullYear() === annee && date.getMonth() === mois - 1 && date.getDate() === jour;
}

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
  const [erreurAgenda, setErreurAgenda] = useState<string | null>(null);
  const [erreurBlocage, setErreurBlocage] = useState<string | null>(null);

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
    const jourPrecedent = jours[index];
    const nouveauJour = { ...jourPrecedent, ouvert: !jourPrecedent.ouvert };
    setJours((precedent) => precedent.map((j, i) => (i === index ? nouveauJour : j)));
    setErreurAgenda(null);
    try {
      await definirJourAgenda(salonId, index, nouveauJour.ouvert, nouveauJour.heureDebut, nouveauJour.heureFin);
    } catch (e) {
      // On restaure l'état précédent : mieux vaut un switch qui "rebondit"
      // qu'un jour affiché ouvert alors qu'il n'a plus aucune règle en base.
      setJours((precedent) => precedent.map((j, i) => (i === index ? jourPrecedent : j)));
      setErreurAgenda(messageErreur(e, "Échec de l'enregistrement de ce jour."));
    }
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
    setErreurAgenda(null);
    if (jour.heureFin <= jour.heureDebut) {
      setErreurAgenda("L'heure de fin doit être après l'heure de début — ce jour n'a pas été enregistré.");
      return;
    }
    try {
      await definirJourAgenda(salonId, index, true, jour.heureDebut, jour.heureFin);
    } catch (e) {
      setErreurAgenda(messageErreur(e, "Échec de l'enregistrement de cet horaire."));
    }
  };

  const ajouterUnBlocage = async () => {
    if (!salonId || !dateBlocage) return;
    setErreurBlocage(null);

    if (!FORMAT_DATE.test(dateBlocage)) {
      setErreurBlocage('Format de date invalide — utilise AAAA-MM-JJ (ex. 2026-08-15).');
      return;
    }
    if (!estDateCalendaireValide(dateBlocage)) {
      setErreurBlocage("Cette date n'existe pas — vérifie le jour et le mois.");
      return;
    }
    const debut = new Date(`${dateBlocage}T00:00:00`);
    const fin = new Date(`${dateBlocage}T23:59:59`);

    try {
      const blocage = await ajouterBlocage(salonId, {
        debut: debut.toISOString(),
        fin: fin.toISOString(),
        motif: motifBlocage || null,
      });
      setBlocages((precedent) => [...precedent, blocage]);
      setDateBlocage('');
      setMotifBlocage('');
      setFormulaireBlocageOuvert(false);
    } catch (e) {
      setErreurBlocage(messageErreur(e, "Échec de l'ajout du blocage."));
    }
  };

  const retirerBlocage = async (id: string) => {
    const precedent = blocages;
    setBlocages((liste) => liste.filter((b) => b.id !== id));
    try {
      await supprimerBlocage(id);
    } catch (e) {
      setBlocages(precedent);
      setErreurBlocage(messageErreur(e, 'Échec de la suppression du blocage.'));
    }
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

      {erreurAgenda ? <Text style={styles.messageErreur}>{erreurAgenda}</Text> : null}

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
          {erreurBlocage ? <Text style={styles.messageErreur}>{erreurBlocage}</Text> : null}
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
  messageErreur: { color: '#e28a7d', fontSize: 12.5, marginBottom: espacements.m },
});
