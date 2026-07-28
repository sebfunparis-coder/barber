// `e instanceof Error` échoue de façon fiable sur ce projet (Hermes) pour les
// erreurs lancées par supabase-js (PostgrestError, AuthError...) : bien que
// leurs classes déclarent `extends Error` en TypeScript, la vérification
// `instanceof` renvoie `false` une fois compilé — confirmé en conditions
// réelles (message générique affiché au lieu du message Postgres réel lors
// d'un conflit de réservation). On lit donc `.message` par duck-typing
// (présence d'une chaîne), indépendamment de la chaîne de prototypes.
export function messageErreur(e: unknown, repli: string): string {
  if (e && typeof e === 'object' && 'message' in e && typeof (e as { message: unknown }).message === 'string') {
    return (e as { message: string }).message;
  }
  return repli;
}
