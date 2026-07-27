// Script d'amorçage de la carte (Phase 4) : importe les barbershops/coiffeurs
// existants d'une ville depuis OpenStreetMap vers la table `salons`, avec
// statut "affiche" (non réservable) et source "osm_import".
//
// Usage :
//   npm run import:overpass -- --ville="Paris 11e, France" --rayon=3000
//
// Nécessite SUPABASE_SERVICE_ROLE_KEY dans .env (jamais dans .env.example,
// jamais commité, jamais utilisé ailleurs que dans ce script — voir README).

import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

import { geocoderVille } from '../services/nominatim/geocode';
import { rechercherSalonsOSM, upsertSalonsImportes } from '../services/overpass/importSalons';

function lireArgument(nom: string, valeurParDefaut: string): string {
  const prefixe = `--${nom}=`;
  const trouve = process.argv.find((arg: string) => arg.startsWith(prefixe));
  return trouve ? trouve.slice(prefixe.length) : valeurParDefaut;
}

async function main() {
  const ville = lireArgument('ville', 'Paris 11e, France');
  const rayonMetres = parseInt(lireArgument('rayon', '3000'), 10);

  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Variables manquantes. Assure-toi d'avoir EXPO_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY dans ton .env (voir README)."
    );
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

  console.log(`Géocodage de "${ville}"...`);
  const { lat, lon, nomAffiche } = await geocoderVille(ville);
  console.log(`  → ${nomAffiche} (${lat.toFixed(4)}, ${lon.toFixed(4)})`);

  console.log(`Recherche des salons OpenStreetMap dans un rayon de ${rayonMetres} m...`);
  const salons = await rechercherSalonsOSM(lat, lon, rayonMetres);
  console.log(`  → ${salons.length} salon(s) trouvé(s) avec un nom renseigné.`);

  console.log('Import dans Supabase (statut "affiche", source "osm_import")...');
  const { count } = await upsertSalonsImportes(supabaseAdmin, salons);
  console.log(`  → ${count} salon(s) importé(s)/mis à jour.`);

  console.log('\nDonnées © les contributeurs d\'OpenStreetMap (licence ODbL) — mention à afficher dans l\'app.');
}

main().catch((erreur) => {
  console.error('\nÉchec de l\'import :', erreur.message);
  process.exit(1);
});
