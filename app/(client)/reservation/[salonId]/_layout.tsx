import { Stack } from 'expo-router';

import { EnteteMarque } from '../../../../components/ui/EnteteMarque';
import { couleurs } from '../../../../constants/theme';

// Tunnel de réservation : prestation → barbier → créneau → confirmation.
export default function ReservationLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerTitle: () => <EnteteMarque />,
        headerTitleAlign: 'center',
        headerStyle: { backgroundColor: couleurs.encre },
        headerTintColor: couleurs.or,
        headerShadowVisible: false,
      }}
    />
  );
}
