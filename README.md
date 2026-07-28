# The Barbs

Application mobile (iOS + Android) de recherche cartographique et de réservation de rendez-vous chez les barbershops et coiffeurs pour hommes.

> Le cahier des charges complet et la roadmap détaillée se trouvent dans [GUIDE_PROJET.md](./GUIDE_PROJET.md).

## Prérequis

- [Node.js](https://nodejs.org/) 20 ou supérieur
- npm (fourni avec Node.js)
- L'application **Expo Go** sur ton téléphone ([iOS](https://apps.apple.com/app/expo-go/id982107779) / [Android](https://play.google.com/store/apps/details?id=host.exp.exponent)), ou un émulateur Android Studio / simulateur Xcode
- Un compte [Supabase](https://supabase.com/) (offre gratuite) — nécessaire à partir de la Phase 2

## Installation

1. Installer les dépendances :

   ```
   npm install
   ```

2. Configurer les clés Supabase :

   ```
   cp .env.example .env
   ```

   Puis ouvre `.env` et remplace les valeurs par celles de ton projet Supabase (**Project Settings > API** dans le tableau de bord Supabase) :
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`

   Ce fichier `.env` contient de vraies clés : il ne doit **jamais** être commité (il est déjà exclu via `.gitignore`).

## Lancement

```
npm start
```

Cette commande démarre le serveur de développement Expo. Scanne ensuite le QR code affiché avec l'app **Expo Go** (Android) ou l'appareil photo (iOS), ou appuie sur `a` / `i` dans le terminal pour lancer un émulateur/simulateur.

Autres commandes utiles :

```
npm run android   # ouvre directement sur un émulateur/appareil Android
npm run ios       # ouvre directement sur un simulateur/appareil iOS (macOS uniquement)
npm run web       # ouvre une version web (utile pour du débogage rapide)
```

## Carte interactive (MapLibre) — build de développement EAS

La carte utilise `@maplibre/maplibre-react-native`, qui contient du code natif. **Expo Go ne suffit plus** pour la tester sur mobile (le web garde un aperçu statique, voir `carte.tsx` vs `carte.native.tsx`). Il faut un build de développement personnalisé :

1. Crée un compte gratuit sur [expo.dev](https://expo.dev) si tu n'en as pas.
2. Connecte-toi en local :
   ```
   npx eas login
   ```
3. Lance le build (profil `development`, gratuit sur le plan Expo de base, ~10-20 min dans le cloud) :
   ```
   npx eas build --profile development --platform android
   ```
4. Une fois terminé, télécharge l'APK depuis le lien fourni et installe-le sur un téléphone/émulateur Android.
5. Démarre le serveur avec le flag dev-client :
   ```
   npx expo start --dev-client
   ```
6. Ouvre l'app installée (pas Expo Go) — elle se connecte automatiquement au serveur de développement.

## Base de données (Phase 2)

Les migrations SQL se trouvent dans [`supabase/migrations/`](./supabase/migrations/), numérotées de `0001` à `0026`. Comme le projet n'est pas encore relié au CLI Supabase, applique-les **manuellement et dans l'ordre** :

1. Ouvre ton projet sur [supabase.com](https://supabase.com/dashboard), va dans **SQL Editor**.
2. Pour chaque fichier de `0001_extensions.sql` à `0026_revoke_anon_fonctions_neuves.sql`, dans l'ordre : colle son contenu dans une nouvelle requête et clique sur **Run**.
3. Si `0001_extensions.sql` échoue sur PostGIS (« type geography does not exist » lors de `0004_salons.sql`), active plutôt l'extension via **Database > Extensions** dans le tableau de bord, puis rejoue `0002` à `0026`.

Ce que couvrent ces migrations :
- `0001`–`0002` : extensions PostgreSQL (PostGIS, pgcrypto, btree_gist) et fonction utilitaire.
- `0003`–`0008` : les 6 tables (`profiles`, `salons`, `prestations`, `disponibilites`/`blocages`, `reservations`, `avis`), avec index, contraintes et triggers d'intégrité (anti double-booking, anti falsification des réservations/avis après coup).
- `0009` : policies Row Level Security (qui peut lire/écrire quoi).
- `0010` : fonction `salons_dans_rayon(lat, lng, rayon_km)` pour la recherche géospatiale.
- `0011` : modèle de monétisation (commission fixe par RDV + abonnement salon).
- `0012` : limite du nombre de salons renvoyés par la recherche géospatiale.
- `0013` : logo + galerie de photos par salon (Supabase Storage).
- `0014` : expose le logo dans la fonction de recherche géospatiale.
- `0015` : programme de fidélité client (récompense tous les 20 RDV terminés).
- `0016` : palier partenaire (commission réduite de moitié dès 40 RDV validés/mois pour un salon).
- `0017` : infrastructure des notifications push.
- `0018` : vues publiques en lecture seule consommées par le site vitrine.
- `0019`–`0026` : durcissement suite à l'audit technique du 2026-07-27 — accès restreint aux fonctions RPC sensibles (volume d'activité d'un salon, recherche géospatiale), policies `disponibilites`/`blocages` restreintes à `authenticated`, nouvelle fonction de recherche par nom sans troncature, transitions de statut de réservation restreintes à la logique métier réelle.

## Amorçage de la carte (Phase 4)

Le script [`scripts/importOverpass.ts`](./scripts/importOverpass.ts) importe les barbershops/coiffeurs existants d'une ville depuis OpenStreetMap (tag `shop=hairdresser`, licence ODbL) vers la table `salons`, avec `statut = affiche` (non réservable, juste pour remplir la carte).

Ce script écrit dans Supabase en contournant les policies RLS (un salon importé n'a pas de propriétaire connecté), donc il a besoin de la clé **`service_role`** — jamais la clé publique de l'app :

1. Dashboard Supabase → **Project Settings > API** → copie la clé **`service_role`** (`secret`).
2. Ajoute-la dans ton `.env` local (jamais dans `.env.example`, jamais commitée) :
   ```
   SUPABASE_SERVICE_ROLE_KEY=...
   ```
3. Lance l'import :
   ```
   npm run import:overpass -- --ville="Paris 11e, France" --rayon=3000
   ```
   (`--ville` et `--rayon` en mètres sont optionnels, valeurs par défaut ci-dessus.)

Le script est idempotent (rejouable sans créer de doublons, grâce à la contrainte unique sur `salons.osm_id`).

## Tests

```
npm test
```

Lance la suite Jest (`jest-expo`) :
- `utils/distance.test.ts`, `services/supabase/creneaux.test.ts` : logique pure, aucun accès réseau.
- `services/supabase/fidelite-palier.test.ts` : tests d'intégration réels contre le projet Supabase (comptes de test ci-dessous) — couvrent la logique fidélité/palier partenaire qui vit entièrement dans des triggers/fonctions SQL (migrations `0015`/`0016`). Nécessitent `SUPABASE_SERVICE_ROLE_KEY` dans `.env` (voir section import Overpass ci-dessus) ; ils créent puis suppriment leurs propres données de test, sans effet de bord durable sur les comptes `client.test`/`salon.test`.

## Structure du projet

Voir la section « Arborescence de dossiers » du [GUIDE_PROJET.md](./GUIDE_PROJET.md) pour le détail commenté de chaque dossier.

## État d'avancement

- ✅ Phase 0 — Cadrage
- ✅ Phase 1 — Setup du projet (squelette Expo Router + connexion Supabase)
- ✅ Phase 2 — Base de données (10 migrations appliquées et vérifiées sur le projet Supabase)
- ✅ Phase 3 — Authentification (inscription/connexion, navigation protégée par rôle, testé de bout en bout)
- ✅ Phase 4 — Import Overpass (861 salons importés autour de Paris 11e)
- ✅ Phase 5 — MVP client (branché sur Supabase, calcul réel des créneaux, testé de bout en bout)
- ✅ Carte interactive MapLibre : testée sur émulateur Android (build EAS de développement, voir ci-dessous)
- ✅ Phase 6 — Interface salon (branché sur Supabase, agenda réel, testé de bout en bout)
- 🟡 Phase 7 — Monétisation (modèle 5€/mois + 1€/RDV en base, bascule réservable fonctionnelle, sans vrai paiement Stripe pour l'instant)
- ✅ Avis client (1-5 étoiles) + rappels de RDV (notifications locales, 1h avant), testés de bout en bout
- ⬜ Phase 8 — Publication
