// Lecture typée des variables d'environnement publiques (préfixe EXPO_PUBLIC_
// obligatoire pour qu'Expo les inclue dans le bundle client, voir .env.example).

function lireVariableObligatoire(nom: string, valeur: string | undefined): string {
  if (!valeur) {
    throw new Error(
      `Variable d'environnement manquante : ${nom}. Copie .env.example vers .env et renseigne tes clés Supabase.`
    );
  }
  return valeur;
}

export const env = {
  supabaseUrl: lireVariableObligatoire('EXPO_PUBLIC_SUPABASE_URL', process.env.EXPO_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: lireVariableObligatoire(
    'EXPO_PUBLIC_SUPABASE_ANON_KEY',
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY
  ),
};
