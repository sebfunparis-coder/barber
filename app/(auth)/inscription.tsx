import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { z } from 'zod';

import { RubanBarbier } from '../../components/ui/RubanBarbier';
import { couleurs, espacements, rayons, typographie } from '../../constants/theme';
import { supabase } from '../../services/supabase/client';
import type { RoleUtilisateur } from '../../types/database.types';

const schemaInscription = z
  .object({
    role: z.enum(['client', 'salon_owner']),
    nomComplet: z.string().min(2, 'Nom trop court'),
    email: z.string().email('Adresse email invalide'),
    motDePasse: z.string().min(6, 'Le mot de passe doit contenir au moins 6 caractères'),
    confirmationMotDePasse: z.string(),
  })
  .refine((valeurs) => valeurs.motDePasse === valeurs.confirmationMotDePasse, {
    message: 'Les mots de passe ne correspondent pas',
    path: ['confirmationMotDePasse'],
  });

type FormInscription = z.infer<typeof schemaInscription>;

const CHOIX_ROLE: { valeur: RoleUtilisateur; label: string }[] = [
  { valeur: 'client', label: 'Je cherche un barbier' },
  { valeur: 'salon_owner', label: "Je gère un salon" },
];

function traduireErreur(message: string): string {
  if (message.includes('User already registered')) return 'Un compte existe déjà avec cet email.';
  return message;
}

export default function Inscription() {
  const [erreur, setErreur] = useState<string | null>(null);
  const [emailAConfirmer, setEmailAConfirmer] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormInscription>({
    resolver: zodResolver(schemaInscription),
    defaultValues: {
      role: 'client',
      nomComplet: '',
      email: '',
      motDePasse: '',
      confirmationMotDePasse: '',
    },
  });

  const onSubmit = async ({ role, nomComplet, email, motDePasse }: FormInscription) => {
    setErreur(null);
    const { data, error } = await supabase.auth.signUp({
      email,
      password: motDePasse,
      options: { data: { role, nom_complet: nomComplet } },
    });

    if (error) {
      setErreur(traduireErreur(error.message));
      return;
    }

    // Si la confirmation par email est activée sur le projet Supabase (réglage
    // par défaut), aucune session n'est ouverte tant que le lien reçu par mail
    // n'a pas été cliqué. Sinon, useAuth() détecte la session et la navigation
    // protégée redirige automatiquement.
    if (!data.session) {
      setEmailAConfirmer(true);
    }
  };

  if (emailAConfirmer) {
    return (
      <View style={styles.pageConfirmation}>
        <Text style={styles.titre}>Vérifie tes emails</Text>
        <Text style={styles.texteConfirmation}>
          Ton compte a été créé. Clique sur le lien reçu par email pour le confirmer, puis reviens te
          connecter.
        </Text>
        <Link href="/(auth)/connexion" style={styles.lien}>
          Retour à la connexion
        </Link>
        <RubanBarbier />
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.titre}>Inscription</Text>

        <Controller
          control={control}
          name="role"
          render={({ field: { onChange, value } }) => (
            <View style={styles.choixRole}>
              {CHOIX_ROLE.map((choix) => (
                <Pressable
                  key={choix.valeur}
                  style={[styles.boutonRole, value === choix.valeur && styles.boutonRoleActif]}
                  onPress={() => onChange(choix.valeur)}
                >
                  <Text style={[styles.texteBoutonRole, value === choix.valeur && styles.texteBoutonRoleActif]}>
                    {choix.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        />

        <Controller
          control={control}
          name="nomComplet"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              style={styles.input}
              placeholder="Nom complet"
              placeholderTextColor={couleurs.texteMuteSurEncre}
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
            />
          )}
        />
        {errors.nomComplet ? <Text style={styles.erreurChamp}>{errors.nomComplet.message}</Text> : null}

        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor={couleurs.texteMuteSurEncre}
              autoCapitalize="none"
              keyboardType="email-address"
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
            />
          )}
        />
        {errors.email ? <Text style={styles.erreurChamp}>{errors.email.message}</Text> : null}

        <Controller
          control={control}
          name="motDePasse"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              style={styles.input}
              placeholder="Mot de passe"
              placeholderTextColor={couleurs.texteMuteSurEncre}
              secureTextEntry
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
            />
          )}
        />
        {errors.motDePasse ? <Text style={styles.erreurChamp}>{errors.motDePasse.message}</Text> : null}

        <Controller
          control={control}
          name="confirmationMotDePasse"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextInput
              style={styles.input}
              placeholder="Confirmer le mot de passe"
              placeholderTextColor={couleurs.texteMuteSurEncre}
              secureTextEntry
              onBlur={onBlur}
              onChangeText={onChange}
              value={value}
            />
          )}
        />
        {errors.confirmationMotDePasse ? (
          <Text style={styles.erreurChamp}>{errors.confirmationMotDePasse.message}</Text>
        ) : null}

        {erreur ? <Text style={styles.erreurGlobale}>{erreur}</Text> : null}

        <Pressable style={styles.bouton} onPress={handleSubmit(onSubmit)} disabled={isSubmitting}>
          {isSubmitting ? (
            <ActivityIndicator color={couleurs.encre} />
          ) : (
            <Text style={styles.boutonTexte}>Créer mon compte</Text>
          )}
        </Pressable>

        <Link href="/(auth)/connexion" style={styles.lien}>
          Déjà un compte ? Se connecter
        </Link>
      </ScrollView>
      <RubanBarbier />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: couleurs.encre },
  container: { flexGrow: 1, justifyContent: 'center', padding: espacements.l },
  pageConfirmation: {
    flex: 1,
    justifyContent: 'center',
    padding: espacements.l,
    backgroundColor: couleurs.encre,
  },
  titre: {
    fontFamily: typographie.serif,
    fontSize: 22,
    fontWeight: '600',
    color: couleurs.texteSurEncre,
    marginBottom: espacements.l,
    textAlign: 'center',
  },
  choixRole: { flexDirection: 'row', gap: espacements.s, marginBottom: espacements.s },
  boutonRole: {
    flex: 1,
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    borderRadius: rayons.moyen,
    padding: espacements.m,
    alignItems: 'center',
  },
  boutonRoleActif: { backgroundColor: couleurs.or, borderColor: couleurs.or },
  texteBoutonRole: { color: couleurs.texteSurEncre, fontWeight: '500', textAlign: 'center', fontSize: 13.5 },
  texteBoutonRoleActif: { color: couleurs.encre, fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderColor: couleurs.ligneEncre,
    borderRadius: rayons.moyen,
    padding: espacements.m,
    marginTop: espacements.s,
    color: couleurs.texteSurEncre,
    backgroundColor: couleurs.encreDoux,
  },
  erreurChamp: { color: '#e28a7d', fontSize: 12, marginTop: espacements.xs },
  erreurGlobale: { color: '#e28a7d', textAlign: 'center', marginTop: espacements.m },
  bouton: {
    backgroundColor: couleurs.or,
    borderRadius: rayons.moyen,
    padding: espacements.m + 2,
    alignItems: 'center',
    marginTop: espacements.l,
  },
  boutonTexte: { color: couleurs.encre, fontWeight: '700' },
  lien: { marginTop: espacements.m, textAlign: 'center', color: couleurs.texteMuteSurEncre },
  texteConfirmation: {
    textAlign: 'center',
    color: couleurs.texteMuteSurEncre,
    lineHeight: 20,
    marginBottom: espacements.l,
  },
});
