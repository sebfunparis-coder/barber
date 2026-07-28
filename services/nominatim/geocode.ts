// Géocodage via Nominatim (OpenStreetMap) : limité à 1 requête/seconde par
// leur politique d'usage. Appelé depuis le script d'import (une ville = une
// requête) et depuis la fiche salon à chaque modification d'adresse par un
// gérant — dans les deux cas des appels isolés, pas de boucle, donc aucun
// throttling n'est nécessaire ici. Ne pas appeler ceci en boucle.

const USER_AGENT = 'TheBarbsApp-Import/1.0 (usage local, projet non commercial)';

export type ResultatGeocodage = { lat: number; lon: number; nomAffiche: string };

type ResultatNominatim = { lat: string; lon: string; display_name: string; class: string; type: string };

// Nominatim mélange dans les mêmes résultats des commerces (class="shop") et
// des zones administratives (class="boundary"/"place"). Pour géocoder une
// ville ou un quartier, on préfère explicitement une zone administrative
// quand il y en a une parmi les premiers résultats, plutôt que de prendre
// le tout premier au hasard (qui peut être une boutique du même quartier).
const CLASSES_ADMINISTRATIVES = ['boundary', 'place'];

export async function geocoderVille(nomVille: string): Promise<ResultatGeocodage> {
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', nomVille);
  url.searchParams.set('format', 'json');
  url.searchParams.set('limit', '5');

  const reponse = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
  });

  if (!reponse.ok) {
    throw new Error(`Nominatim a répondu ${reponse.status} pour "${nomVille}".`);
  }

  const resultats = (await reponse.json()) as ResultatNominatim[];

  if (resultats.length === 0) {
    throw new Error(`Aucun résultat Nominatim pour "${nomVille}". Essaie un nom plus précis (ex: "Paris 11e, France").`);
  }

  const meilleur =
    resultats.find((r) => CLASSES_ADMINISTRATIVES.includes(r.class)) ?? resultats[0];

  return { lat: parseFloat(meilleur.lat), lon: parseFloat(meilleur.lon), nomAffiche: meilleur.display_name };
}
