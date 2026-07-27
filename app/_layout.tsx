import { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { AuthProvider, useAuth } from '../hooks/useAuth';

// Empêche le splash natif de se cacher tant qu'on n'a pas fini de vérifier
// si une session Supabase existe déjà (voir RootNavigator ci-dessous).
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}

function RootNavigator() {
  const { session, profile, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hideAsync();
    }
  }, [isLoading]);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />

      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>

      <Stack.Protected guard={!!session && profile?.role === 'client'}>
        <Stack.Screen name="(client)" />
      </Stack.Protected>

      <Stack.Protected guard={!!session && profile?.role === 'salon_owner'}>
        <Stack.Screen name="(salon)" />
      </Stack.Protected>
    </Stack>
  );
}
