import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { z } from 'zod';

import { RubanBarbier } from '../../components/ui/RubanBarbier';
import { couleurs, espacements, rayons, typographie } from '../../constants/theme';
import { supabase } from '../../services/supabase/client';

const schemaConnexion = z.object({
  email: z.string().email('Adresse email invalide'),
  motDePasse: z.string().min(6, 'Le mot de passe doit contenir au moins 6 caractères'),
});

type FormConnexion = z.infer<typeof schemaConnexion>;

function traduireErreur(message: string): string {
  if (message.includes('Invalid login credentials')) return 'Email ou mot de passe incorrect.';
  if (message.includes('Email not confirmed')) {
    return "Confirme d'abord ton adresse email (vérifie ta boîte mail) avant de te connecter.";
  }
  return message;
}

export default function Connexion() {
  const [erreur, setErreur] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormConnexion>({
    resolver: zodResolver(schemaConnexion),
    defaultValues: { email: '', motDePasse: '' },
  });

  const onSubmit = async ({ email, motDePasse }: FormConnexion) => {
    setErreur(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password: motDePasse });
    if (error) {
      setErreur(traduireErreur(error.message));
    }
    // En cas de succès, useAuth() détecte la nouvelle session et la navigation
    // protégée (app/_layout.tsx) redirige automatiquement vers le bon espace.
  };

  return (
    <View style={styles.page}>
      <View style={styles.contenu}>
        <Text style={styles.titre}>Connexion</Text>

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

        {erreur ? <Text style={styles.erreurGlobale}>{erreur}</Text> : null}

        <Pressable style={styles.bouton} onPress={handleSubmit(onSubmit)} disabled={isSubmitting}>
          {isSubmitting ? (
            <ActivityIndicator color={couleurs.encre} />
          ) : (
            <Text style={styles.boutonTexte}>Se connecter</Text>
          )}
        </Pressable>

        <Link href="/(auth)/inscription" style={styles.lien}>
          Pas encore de compte ? S'inscrire
        </Link>
      </View>

      <RubanBarbier />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: couleurs.encre, justifyContent: 'space-between' },
  contenu: { flex: 1, justifyContent: 'center', padding: espacements.l },
  titre: {
    fontFamily: typographie.serif,
    fontSize: 22,
    fontWeight: '600',
    color: couleurs.texteSurEncre,
    marginBottom: espacements.l,
    textAlign: 'center',
  },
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
});
