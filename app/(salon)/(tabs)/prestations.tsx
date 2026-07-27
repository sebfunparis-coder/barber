import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { couleurs, espacements, rayons, typographie } from '../../../constants/theme';
import { useAuth } from '../../../hooks/useAuth';
import {
  ajouterPrestation,
  listerPrestationsDuSalon,
  modifierPrestation,
  supprimerPrestation,
} from '../../../services/supabase/prestations';
import { obtenirSalonDuProprietaire } from '../../../services/supabase/salons';
import type { Prestation } from '../../../types/database.types';

export default function Prestations() {
  const { profile } = useAuth();
  const [salonId, setSalonId] = useState<string | null>(null);
  const [prestations, setPrestations] = useState<Prestation[]>([]);
  const [chargement, setChargement] = useState(true);
  const [formulaireOuvert, setFormulaireOuvert] = useState(false);
  const [nom, setNom] = useState('');
  const [duree, setDuree] = useState('');
  const [prix, setPrix] = useState('');
  const [enregistrement, setEnregistrement] = useState(false);
  const [editionId, setEditionId] = useState<string | null>(null);
  const [nomEdition, setNomEdition] = useState('');
  const [dureeEdition, setDureeEdition] = useState('');
  const [prixEdition, setPrixEdition] = useState('');
  const [enregistrementEdition, setEnregistrementEdition] = useState(false);

  useEffect(() => {
    if (!profile) return;
    obtenirSalonDuProprietaire(profile.id)
      .then((salon) => {
        setSalonId(salon?.id ?? null);
        if (salon) return listerPrestationsDuSalon(salon.id).then(setPrestations);
      })
      .finally(() => setChargement(false));
  }, [profile]);

  const ajouter = async () => {
    if (!salonId || !nom || !duree || !prix) return;
    setEnregistrement(true);
    try {
      const prestation = await ajouterPrestation(salonId, {
        nom,
        duree_minutes: parseInt(duree, 10),
        prix: parseFloat(prix),
      });
      setPrestations((precedent) => [...precedent, prestation]);
      setNom('');
      setDuree('');
      setPrix('');
      setFormulaireOuvert(false);
    } finally {
      setEnregistrement(false);
    }
  };

  const ouvrirEdition = (prestation: Prestation) => {
    setFormulaireOuvert(false);
    setEditionId(prestation.id);
    setNomEdition(prestation.nom);
    setDureeEdition(String(prestation.duree_minutes));
    setPrixEdition(String(prestation.prix));
  };

  const enregistrerEdition = async () => {
    if (!editionId || !nomEdition || !dureeEdition || !prixEdition) return;
    setEnregistrementEdition(true);
    try {
      const prestation = await modifierPrestation(editionId, {
        nom: nomEdition,
        duree_minutes: parseInt(dureeEdition, 10),
        prix: parseFloat(prixEdition),
      });
      setPrestations((precedent) => precedent.map((p) => (p.id === editionId ? prestation : p)));
      setEditionId(null);
    } finally {
      setEnregistrementEdition(false);
    }
  };

  const retirerPrestation = async (id: string) => {
    setPrestations((precedent) => precedent.filter((p) => p.id !== id));
    await supprimerPrestation(id);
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
        <Text style={styles.texteVide}>Crée d'abord ta fiche salon avant d'ajouter des prestations.</Text>
        <Pressable style={styles.boutonAjouter} onPress={() => router.push('/(salon)/fiche-salon')}>
          <Text style={styles.texteBoutonAjouter}>Créer ma fiche salon</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <View style={styles.entete}>
        <Text style={styles.titre}>Prestations</Text>
        <Pressable style={styles.boutonAjouter} onPress={() => setFormulaireOuvert((v) => !v)}>
          <Text style={styles.texteBoutonAjouter}>{formulaireOuvert ? 'Annuler' : '+ Ajouter'}</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.liste}>
        {formulaireOuvert ? (
          <View style={styles.formulaire}>
            <TextInput
              style={styles.input}
              placeholder="Nom (ex. Coupe classique)"
              placeholderTextColor={couleurs.texteMuteSurEncre}
              value={nom}
              onChangeText={setNom}
            />
            <View style={styles.ligneFormulaire}>
              <TextInput
                style={[styles.input, styles.inputMoitie]}
                placeholder="Durée (min)"
                placeholderTextColor={couleurs.texteMuteSurEncre}
                keyboardType="numeric"
                value={duree}
                onChangeText={setDuree}
              />
              <TextInput
                style={[styles.input, styles.inputMoitie]}
                placeholder="Prix (€)"
                placeholderTextColor={couleurs.texteMuteSurEncre}
                keyboardType="numeric"
                value={prix}
                onChangeText={setPrix}
              />
            </View>
            <Pressable style={styles.boutonValider} onPress={ajouter} disabled={enregistrement}>
              {enregistrement ? <ActivityIndicator color={couleurs.encre} /> : <Text style={styles.texteBoutonAjouter}>Valider</Text>}
            </Pressable>
          </View>
        ) : null}

        {prestations.length === 0 && !formulaireOuvert ? (
          <Text style={styles.texteVide}>Aucune prestation pour l'instant.</Text>
        ) : (
          prestations.map((prestation) =>
            editionId === prestation.id ? (
              <View key={prestation.id} style={styles.formulaire}>
                <TextInput
                  style={styles.input}
                  placeholder="Nom"
                  placeholderTextColor={couleurs.texteMuteSurEncre}
                  value={nomEdition}
                  onChangeText={setNomEdition}
                />
                <View style={styles.ligneFormulaire}>
                  <TextInput
                    style={[styles.input, styles.inputMoitie]}
                    placeholder="Durée (min)"
                    placeholderTextColor={couleurs.texteMuteSurEncre}
                    keyboardType="numeric"
                    value={dureeEdition}
                    onChangeText={setDureeEdition}
                  />
                  <TextInput
                    style={[styles.input, styles.inputMoitie]}
                    placeholder="Prix (€)"
                    placeholderTextColor={couleurs.texteMuteSurEncre}
                    keyboardType="numeric"
                    value={prixEdition}
                    onChangeText={setPrixEdition}
                  />
                </View>
                <View style={styles.ligneFormulaire}>
                  <Pressable
                    style={[styles.boutonValider, styles.inputMoitie]}
                    onPress={enregistrerEdition}
                    disabled={enregistrementEdition}
                  >
                    {enregistrementEdition ? (
                      <ActivityIndicator color={couleurs.encre} />
                    ) : (
                      <Text style={styles.texteBoutonAjouter}>Enregistrer</Text>
                    )}
                  </Pressable>
                  <Pressable style={[styles.boutonAnnuler, styles.inputMoitie]} onPress={() => setEditionId(null)}>
                    <Text style={styles.texteBoutonAnnuler}>Annuler</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View key={prestation.id} style={styles.carte}>
                <View style={styles.infosCarte}>
                  <Text style={styles.nom}>{prestation.nom}</Text>
                  <Text style={styles.meta}>{prestation.duree_minutes} min</Text>
                </View>
                <View style={styles.actionsCarte}>
                  <Text style={styles.prix}>{prestation.prix} €</Text>
                  <View style={styles.liensCarte}>
                    <Pressable onPress={() => ouvrirEdition(prestation)}>
                      <Text style={styles.lienModifier}>Modifier</Text>
                    </Pressable>
                    <Pressable onPress={() => retirerPrestation(prestation.id)}>
                      <Text style={styles.lienSupprimer}>Supprimer</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            )
          )
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: couleurs.encre },
  pageCentree: { alignItems: 'center', justifyContent: 'center', gap: espacements.m },
  entete: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: espacements.l,
    paddingBottom: espacements.m,
  },
  titre: { fontFamily: typographie.serif, fontSize: 26, fontWeight: '700', color: couleurs.texteSurEncre },
  boutonAjouter: {
    paddingHorizontal: espacements.m,
    paddingVertical: espacements.s,
    borderRadius: rayons.pilule,
    backgroundColor: couleurs.or,
  },
  texteBoutonAjouter: { color: couleurs.encre, fontWeight: '700', fontSize: 13 },
  liste: { padding: espacements.l, paddingTop: espacements.s, gap: espacements.s },
  formulaire: {
    padding: espacements.m,
    borderRadius: rayons.moyen,
    backgroundColor: couleurs.encreDoux,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    gap: espacements.s,
    marginBottom: espacements.s,
  },
  ligneFormulaire: { flexDirection: 'row', gap: espacements.s },
  inputMoitie: { flex: 1 },
  input: {
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    borderRadius: rayons.moyen,
    padding: espacements.m,
    color: couleurs.texteSurEncre,
    backgroundColor: couleurs.encre,
  },
  boutonValider: { backgroundColor: couleurs.or, borderRadius: rayons.moyen, padding: espacements.m, alignItems: 'center' },
  boutonAnnuler: {
    borderRadius: rayons.moyen,
    padding: espacements.m,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
  },
  texteBoutonAnnuler: { color: couleurs.texteSurEncre, fontWeight: '700' },
  carte: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: espacements.m,
    borderRadius: rayons.moyen,
    backgroundColor: couleurs.encreDoux,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
  },
  infosCarte: { flexShrink: 1 },
  actionsCarte: { alignItems: 'flex-end', gap: 6 },
  liensCarte: { flexDirection: 'row', gap: espacements.m },
  nom: { fontSize: 15, fontWeight: '700', color: couleurs.texteSurEncre },
  meta: { fontSize: 12.5, color: couleurs.texteMuteSurEncre, marginTop: 2 },
  prix: { fontSize: 15, fontWeight: '700', color: couleurs.or },
  lienModifier: { fontSize: 12.5, color: couleurs.or, fontWeight: '600' },
  lienSupprimer: { fontSize: 12.5, color: '#e28a7d', fontWeight: '600' },
  texteVide: { color: couleurs.texteMuteSurEncre, textAlign: 'center' },
});
