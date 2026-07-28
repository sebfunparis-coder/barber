/**
 * @jest-environment node
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
// jest-expo bouchonne `global.fetch` (stub sans réseau réel, voir
// jest-expo/src/preset/setup.js) pour éviter qu'importer `expo/fetch` ne
// plante en test — inoffensif pour les tests unitaires habituels, mais ça
// bloquerait silencieusement tout appel réseau réel ici. On fournit donc
// explicitement une vraie implémentation à supabase-js plutôt que de compter
// sur le `fetch` global.
import nodeFetch, { Headers } from 'node-fetch';

// `resolveFetch` de supabase-js lit `fetch` paresseusement à chaque appel (pas
// capturé à la construction du client), donc ce remplacement s'applique aussi
// bien à nos clients de test qu'au client partagé importé par fidelite.ts/
// monetisation.ts ci-dessous.
(globalThis as unknown as { fetch: typeof fetch }).fetch = nodeFetch as unknown as typeof fetch;
(globalThis as unknown as { Headers: typeof Headers }).Headers = Headers;

import { env } from '../../config/env';
import { supabase } from './client';
import { obtenirMaProgressionFidelite, reclamerRecompense } from './fidelite';
import {
  obtenirRdvValidesMoisCourant,
  obtenirSeuilPalierPartenaire,
  estPalierAtteint,
  calculerCommission,
} from './monetisation';

// Tests d'intégration réels contre le projet Supabase de développement (comptes
// client.test/salon.test, voir GUIDE_PROJET.md §15) : la logique fidélité
// (migration 0015) et palier partenaire (migration 0016) vit entièrement dans
// des triggers/fonctions SQL, jamais exercée par un test automatisé jusqu'ici.
// On insère de vraies lignes temporaires puis on les nettoie, plutôt que de
// mocker Supabase — cohérent avec la façon dont ce projet a toujours été vérifié.

const EMAIL_CLIENT_TEST = 'client.test@barbershop.app';
const EMAIL_SALON_TEST = 'salon.test@barbershop.app';
const MOT_DE_PASSE_TEST = 'Barbier123test';

function nouveauClientSansPersistance(): SupabaseClient {
  return createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

const admin = createClient(env.supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY as string, {
  auth: { autoRefreshToken: false, persistSession: false },
});

let clientId: string;
let salonId: string;

beforeAll(async () => {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY manquant dans .env : requis pour ces tests d\'intégration.');
  }

  // On authentifie le client Supabase *partagé de l'app* (celui que
  // fidelite.ts/monetisation.ts importent en interne) plutôt qu'un client à
  // part : `obtenirMaProgressionFidelite`/`reclamerRecompense` dépendent de
  // `auth.uid()` côté RLS, donc de la session portée par ce singleton précis.
  const { data: sessionClient, error: erreurClient } = await supabase.auth.signInWithPassword({
    email: EMAIL_CLIENT_TEST,
    password: MOT_DE_PASSE_TEST,
  });
  if (erreurClient || !sessionClient.session) throw erreurClient ?? new Error('Connexion client.test échouée.');
  clientId = sessionClient.session.user.id;

  const clientSalon = nouveauClientSansPersistance();
  const { data: sessionSalon, error: erreurSalon } = await clientSalon.auth.signInWithPassword({
    email: EMAIL_SALON_TEST,
    password: MOT_DE_PASSE_TEST,
  });
  if (erreurSalon || !sessionSalon.session) throw erreurSalon ?? new Error('Connexion salon.test échouée.');

  const { data: salon, error: erreurSalonRow } = await admin
    .from('salons')
    .select('id')
    .eq('owner_id', sessionSalon.session.user.id)
    .single();
  if (erreurSalonRow || !salon) throw erreurSalonRow ?? new Error('Salon de test introuvable.');
  salonId = salon.id;
});

afterAll(async () => {
  await supabase.auth.signOut();
});

describe('Fidélité client (migration 0015)', () => {
  const idsReservations: string[] = [];
  let idRecompense: string | null = null;
  let seuilAttendu: number;

  afterAll(async () => {
    if (idRecompense) await admin.from('recompenses_fidelite').delete().eq('id', idRecompense);
    if (idsReservations.length > 0) await admin.from('reservations').delete().in('id', idsReservations);
  });

  it('attribue une récompense dès que le total de RDV terminés atteint un multiple de 20', async () => {
    const { count: baseline } = await admin
      .from('reservations')
      .select('id', { count: 'exact', head: true })
      .eq('client_id', clientId)
      .eq('statut', 'terminee');

    const n = 20 - ((baseline ?? 0) % 20);
    seuilAttendu = (baseline ?? 0) + n;

    const debutBase = new Date('2030-01-01T09:00:00Z');
    const lignes = Array.from({ length: n }, (_, i) => {
      const debut = new Date(debutBase.getTime() + i * 60 * 60 * 1000);
      const fin = new Date(debut.getTime() + 30 * 60 * 1000);
      return {
        client_id: clientId,
        salon_id: salonId,
        prestation_nom: 'Test fidélité T25',
        prix: 1,
        montant_commission: 1,
        debut: debut.toISOString(),
        fin: fin.toISOString(),
      };
    });

    const { data: inserees, error: erreurInsert } = await admin.from('reservations').insert(lignes).select('id');
    if (erreurInsert || !inserees) throw erreurInsert ?? new Error('Insertion des réservations de test échouée.');
    idsReservations.push(...inserees.map((r) => r.id as string));

    const { error: erreurUpdate } = await admin
      .from('reservations')
      .update({ statut: 'terminee' })
      .in('id', idsReservations);
    if (erreurUpdate) throw erreurUpdate;

    const { data: recompense, error: erreurRecompense } = await admin
      .from('recompenses_fidelite')
      .select('*')
      .eq('client_id', clientId)
      .eq('seuil', seuilAttendu)
      .single();
    if (erreurRecompense || !recompense) throw erreurRecompense ?? new Error('Récompense non créée.');
    idRecompense = recompense.id;

    expect(recompense.reclamee).toBe(false);
  });

  it('reflète le nouveau total dans ma_progression_fidelite()', async () => {
    const progression = await obtenirMaProgressionFidelite();
    expect(progression.total_termine).toBe(seuilAttendu);
    expect(progression.restant_avant_prochain).toBe(20);
  });

  it('permet au client de marquer sa récompense comme réclamée, une seule fois', async () => {
    if (!idRecompense) throw new Error('Précondition manquante : récompense non créée par le test précédent.');
    await reclamerRecompense(idRecompense);

    const { data: recompense } = await admin.from('recompenses_fidelite').select('*').eq('id', idRecompense).single();
    expect(recompense?.reclamee).toBe(true);
    expect(recompense?.reclamee_le).not.toBeNull();

    // Le trigger `proteger_champs_immuables_recompense` doit refuser l'annulation.
    await expect(
      admin.from('recompenses_fidelite').update({ reclamee: false }).eq('id', idRecompense).throwOnError()
    ).rejects.toThrow();
  });
});

describe('Palier partenaire (migration 0016)', () => {
  const idsReservations: string[] = [];

  beforeAll(async () => {
    // `rdv_valides_mois_courant` est restreinte au propriétaire du salon
    // depuis la migration 0019 (T02) : on ré-authentifie le client partagé
    // en salon.test pour ce bloc, plutôt qu'en client.test comme ci-dessus.
    const { error } = await supabase.auth.signInWithPassword({
      email: EMAIL_SALON_TEST,
      password: MOT_DE_PASSE_TEST,
    });
    if (error) throw error;
  });

  afterAll(async () => {
    if (idsReservations.length > 0) await admin.from('reservations').delete().in('id', idsReservations);
  });

  it('seuil_palier_partenaire() renvoie 40', async () => {
    expect(await obtenirSeuilPalierPartenaire()).toBe(40);
  });

  it('rdv_valides_mois_courant() augmente exactement du nombre de RDV terminés ajoutés ce mois-ci', async () => {
    const avant = await obtenirRdvValidesMoisCourant(salonId);

    const maintenant = new Date();
    const lignes = Array.from({ length: 3 }, (_, i) => {
      const debut = new Date(maintenant.getTime() + i * 60 * 1000);
      const fin = new Date(debut.getTime() + 30 * 60 * 1000);
      return {
        client_id: clientId,
        salon_id: salonId,
        prestation_nom: 'Test palier T25',
        prix: 1,
        montant_commission: 1,
        debut: debut.toISOString(),
        fin: fin.toISOString(),
        statut: 'terminee',
      };
    });

    const { data: inserees, error } = await admin.from('reservations').insert(lignes).select('id');
    if (error || !inserees) throw error ?? new Error('Insertion des réservations de test échouée.');
    idsReservations.push(...inserees.map((r) => r.id as string));

    const apres = await obtenirRdvValidesMoisCourant(salonId);
    expect(apres).toBe(avant + 3);
  });

  it('calculerCommission() applique bien -50% seulement si le palier est atteint', async () => {
    const [rdvValides, seuil, palierAtteint] = await Promise.all([
      obtenirRdvValidesMoisCourant(salonId),
      obtenirSeuilPalierPartenaire(),
      estPalierAtteint(salonId),
    ]);
    expect(palierAtteint).toBe(rdvValides >= seuil);

    const commission = await calculerCommission(salonId, 10);
    expect(commission).toBe(palierAtteint ? 5 : 10);
  });
});
