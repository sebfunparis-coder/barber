import { Stack } from 'expo-router';

import { EnteteMarque } from '../../components/ui/EnteteMarque';
import { couleurs } from '../../constants/theme';

const optionsEnteteSombre = {
  headerShown: true,
  headerTitle: () => <EnteteMarque />,
  headerTitleAlign: 'center',
  headerStyle: { backgroundColor: couleurs.encre },
  headerTintColor: couleurs.or,
  headerShadowVisible: false,
} as const;

export default function ClientLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="salon/[id]" options={optionsEnteteSombre} />
      <Stack.Screen name="reservation" options={optionsEnteteSombre} />
      <Stack.Screen name="avis/[reservationId]" options={optionsEnteteSombre} />
    </Stack>
  );
}
