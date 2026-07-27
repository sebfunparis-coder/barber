import { Redirect } from 'expo-router';

import { useAuth } from '../hooks/useAuth';

// Point d'entrée : redirige vers le bon espace selon l'état de connexion et le
// rôle. Pendant le chargement, le splash screen natif reste affiché
// (voir app/_layout.tsx) donc rien n'a besoin d'être rendu ici.
export default function Index() {
  const { session, profile, isLoading } = useAuth();

  if (isLoading) {
    return null;
  }

  if (!session) {
    return <Redirect href="/(auth)/connexion" />;
  }

  if (profile?.role === 'salon_owner') {
    return <Redirect href="/(salon)/(tabs)/tableau-de-bord" />;
  }

  return <Redirect href="/(client)/(tabs)/carte" />;
}
