import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import type { Session } from '@supabase/supabase-js';

import { obtenirTokenPush } from '../services/notifications';
import { supabase } from '../services/supabase/client';
import type { Profile } from '../types/database.types';
import { messageErreur } from '../utils/erreurs';

type AuthContextValue = {
  session: Session | null;
  profile: Profile | null;
  /** true tant que la session initiale et le profil n'ont pas fini de charger. */
  isLoading: boolean;
  /** Non nul si le chargement du profil a échoué (ex. coupure réseau au login). */
  erreurProfil: string | null;
  /** Relance le chargement du profil pour la session actuelle, après une erreur. */
  rechargerProfil: () => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [erreurProfil, setErreurProfil] = useState<string | null>(null);

  useEffect(() => {
    let estMonte = true;

    async function chargerProfil(userId: string) {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
      if (!estMonte) return;

      if (error) {
        // Une coupure réseau ponctuelle ne doit pas laisser l'utilisateur
        // bloqué indéfiniment sans profil ni explication (voir rechargerProfil).
        setErreurProfil(messageErreur(error, 'Impossible de charger ton profil. Vérifie ta connexion.'));
        return;
      }
      setErreurProfil(null);
      setProfile(data);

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
        setErreurProfil(null);
      }
    });

    return () => {
      estMonte = false;
      ecouteur.subscription.unsubscribe();
    };
  }, []);

  const rechargerProfil = () => {
    if (!session) return;
    setErreurProfil(null);
    supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single()
      .then(({ data, error }) => {
        if (error) {
          setErreurProfil(messageErreur(error, 'Impossible de charger ton profil. Vérifie ta connexion.'));
          return;
        }
        setProfile(data);
      });
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ session, profile, isLoading, erreurProfil, rechargerProfil, signOut }}>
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
