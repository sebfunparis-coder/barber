import { Stack } from 'expo-router';

import { EnteteMarque } from '../../components/ui/EnteteMarque';
import { couleurs } from '../../constants/theme';

export default function SalonLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen
        name="fiche-salon"
        options={{
          headerShown: true,
          headerTitle: () => <EnteteMarque />,
          headerTitleAlign: 'center',
          headerStyle: { backgroundColor: couleurs.encre },
          headerTintColor: couleurs.or,
          headerShadowVisible: false,
        }}
      />
    </Stack>
  );
}
