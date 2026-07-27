import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

import { env } from '../../config/env';

// Client Supabase partagé par toute l'application.
// AsyncStorage est utilisé pour persister la session (recommandation officielle Supabase
// pour React Native — expo-secure-store est écarté ici car limité à 2 Ko par valeur,
// insuffisant pour stocker un token de session complet).
export const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
