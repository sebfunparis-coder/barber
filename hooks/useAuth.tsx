import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import type { Session } from '@supabase/supabase-js';

import { obtenirTokenPush } from '../services/notifications';
import { supabase } from '../services/supabase/client';
import type { Profile } from '../types/database.types';

type AuthContextValue = {
  session: Session | null;
  profile: Profile | null;
  /** true tant que la session initiale et le profil n'ont pas fini de charger. */
  isLoading: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let estMonte = true;

    async function chargerProfil(userId: string) {
      const { data } = await supabase.from('profiles').select('*').eq('id', userId).single();
      if (estMonte) {
        setProfile(data);
      }

      // Enregistrement du jeton de push, best-effort et en arrière-plan : ne
      // doit jamais retarder l'affichage du profil. Un jeton identique n'est
      // réécrit inutilement (obtenirTokenPush renvoie toujours le même tant
      // que l'app n'est pas réinstallée).
      obtenirTokenPush().then((token) => {
        if (token && token !== data?.expo_push_token) {
          supabase.from('profiles').update({ expo_push_token: token }).eq('id', userId);
        }
      });
    }

    supabase.auth.getSession().then(async ({ data: { session: sessionInitiale } }) => {
      if (!estMonte) return;
      setSession(sessionInitiale);
      if (sessionInitiale) {
        await chargerProfil(sessionInitiale.user.id);
      }
      setIsLoading(false);
    });

    const { data: ecouteur } = supabase.auth.onAuthStateChange((_evenement, nouvelleSession) => {
      setSession(nouvelleSession);
      if (nouvelleSession) {
        chargerProfil(nouvelleSession.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => {
      estMonte = false;
      ecouteur.subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ session, profile, isLoading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth() doit être appelé à l'intérieur de <AuthProvider>.");
  }
  return context;
}
