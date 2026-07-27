// Clé anon Supabase — publique par nature (même valeur que
// EXPO_PUBLIC_SUPABASE_ANON_KEY dans l'app), protégée par les policies RLS
// et les vues dédiées (voir supabase/migrations/0018_vues_publiques_site.sql).
// Jamais la clé service_role ici.
const SUPABASE_URL = 'https://yvzplizicmxboqgarjrf.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_sKIMNhVeu0dVUmG6ucYpPQ_lWvwF-Ey';

async function supabaseFetch(path) {
  const reponse = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
  });
  if (!reponse.ok) throw new Error(`Supabase a répondu ${reponse.status}`);
  return reponse.json();
}

async function supabaseCount(path) {
  const reponse = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method: 'HEAD',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      Prefer: 'count=exact',
    },
  });
  const range = reponse.headers.get('content-range');
  if (!range) return null;
  const total = range.split('/')[1];
  return total === '*' ? null : parseInt(total, 10);
}
