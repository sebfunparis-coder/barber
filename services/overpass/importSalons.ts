import type { SupabaseClient } from '@supabase/supabase-js';

// Import des salons OpenStreetMap (shop=hairdresser) autour d'un point, via
// l'API Overpass. Une seule requête par exécution du script — ne pas appeler
// ceci en boucle ni en parallèle (politique d'usage de l'instance publique
// overpass-api.de).
//
// Licence ODbL : ces données sont réutilisables à condition de mentionner
// « données © les contributeurs d'OpenStreetMap » partout où elles sont
// affichées dans l'application (obligatoire, voir GUIDE_PROJET.md section 7.3).

const ENDPOINT_OVERPASS = 'https://overpass-api.de/api/interpreter';
const USER_AGENT = 'TheBarbsApp-Import/1.0 (usage local, projet non commercial)';

type ElementOverpass = {
  id: number;
  lat: number;
  lon: number;
  tags?: Record<string, string>;
};

export type SalonImporte = {
  osm_id: number;
  nom: string;
  adresse: string | null;
  ville: string | null;
  code_postal: string | null;
  telephone: string | null;
  site_web: string | null;
  horaires: { osm: string } | null;
  location: string; // WKT "POINT(lon lat)", format accepté par PostgREST pour une colonne geography
  statut: 'affiche';
  source: 'osm_import';
};

export async function rechercherSalonsOSM(lat: number, lon: number, rayonMetres: number): Promise<SalonImporte[]> {
  const requete = `
    [out:json][timeout:25];
    node["shop"="hairdresser"](around:${rayonMetres},${lat},${lon});
    out body;
  `;

  const reponse = await fetch(ENDPOINT_OVERPASS, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': USER_AGENT,
    },
    body: `data=${encodeURIComponent(requete)}`,
  });

  if (!reponse.ok) {
    throw new Error(`Overpass a répondu ${reponse.status}. Réessaie dans quelques minutes (API publique partagée).`);
  }

  const { elements } = (await reponse.json()) as { elements: ElementOverpass[] };

  const salons: SalonImporte[] = [];
  let sansNom = 0;

  for (const element of elements) {
    const tags = element.tags ?? {};
    if (!tags.name) {
      sansNom += 1;
      continue;
    }

    const morceauxAdresse = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ');

    salons.push({
      osm_id: element.id,
      nom: tags.name,
      adresse: morceauxAdresse || null,
      ville: tags['addr:city'] ?? null,
      code_postal: tags['addr:postcode'] ?? null,
      telephone: tags.phone ?? tags['contact:phone'] ?? null,
      site_web: tags.website ?? tags['contact:website'] ?? null,
      horaires: tags.opening_hours ? { osm: tags.opening_hours } : null,
      location: `POINT(${element.lon} ${element.lat})`,
      statut: 'affiche',
      source: 'osm_import',
    });
  }

  if (sansNom > 0) {
    console.log(`  (${sansNom} entrée(s) OSM ignorée(s) car sans nom renseigné)`);
  }

  return salons;
}

/**
 * Insère ou met à jour les salons importés. Idempotent : rejouable sans
 * créer de doublons grâce à la contrainte unique sur salons.osm_id
 * (migration 0004_salons.sql).
 */
const TAILLE_LOT = 500;

export async function upsertSalonsImportes(supabaseAdmin: SupabaseClient, salons: SalonImporte[]) {
  if (salons.length === 0) return { count: 0 };

  // Découpé en lots : une ville entière (Paris et ses 20 arrondissements)
  // peut représenter plusieurs milliers de lignes, trop pour un seul appel
  // PostgREST fiable.
  for (let debut = 0; debut < salons.length; debut += TAILLE_LOT) {
    const lot = salons.slice(debut, debut + TAILLE_LOT);
    const { error } = await supabaseAdmin.from('salons').upsert(lot, { onConflict: 'osm_id' });
    if (error) {
      throw new Error(`Échec de l'upsert Supabase (lot ${debut}-${debut + lot.length}) : ${error.message}`);
    }
  }

  return { count: salons.length };
}
