import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';

import { EnteteMarque } from '../../../components/ui/EnteteMarque';
import { couleurs } from '../../../constants/theme';

type NomIcone = keyof typeof Ionicons.glyphMap;

function icone(nomActif: NomIcone, nomInactif: NomIcone) {
  return ({ focused, color, size }: { focused: boolean; color: ColorValue; size: number }) => (
    <Ionicons name={focused ? nomActif : nomInactif} size={size} color={color as string} />
  );
}

export default function SalonTabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        headerTitle: () => <EnteteMarque />,
        headerTitleAlign: 'center',
        headerStyle: { backgroundColor: couleurs.encre },
        headerShadowVisible: false,
        tabBarStyle: { backgroundColor: couleurs.encreDoux, borderTopColor: couleurs.ligneEncre },
        tabBarActiveTintColor: couleurs.or,
        tabBarInactiveTintColor: couleurs.texteMuteSurEncre,
        tabBarLabelStyle: { fontSize: 11.5, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="tableau-de-bord"
        options={{ title: 'Tableau de bord', tabBarIcon: icone('grid', 'grid-outline') }}
      />
      <Tabs.Screen
        name="agenda"
        options={{ title: 'Agenda', tabBarIcon: icone('calendar', 'calendar-outline') }}
      />
      <Tabs.Screen
        name="prestations"
        options={{ title: 'Prestations', tabBarIcon: icone('cut', 'cut-outline') }}
      />
      <Tabs.Screen
        name="reservations"
        options={{ title: 'Réservations', tabBarIcon: icone('book', 'book-outline') }}
      />
    </Tabs>
  );
}
