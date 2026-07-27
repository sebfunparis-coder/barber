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

export default function ClientTabsLayout() {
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
      <Tabs.Screen name="carte" options={{ title: 'Carte', tabBarIcon: icone('map', 'map-outline') }} />
      <Tabs.Screen
        name="recherche"
        options={{ title: 'Recherche', tabBarIcon: icone('search', 'search-outline') }}
      />
      <Tabs.Screen
        name="mes-rdv"
        options={{ title: 'Mes RDV', tabBarIcon: icone('calendar', 'calendar-outline') }}
      />
      <Tabs.Screen
        name="profil"
        options={{ title: 'Profil', tabBarIcon: icone('person', 'person-outline') }}
      />
    </Tabs>
  );
}
