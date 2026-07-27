# 📱 The Barbs — Guide de référence produit & technique

> Nom de marque retenu (2026-07-25) : **The Barbs**.
> Document unique de référence produit & technique pour tout le projet.
> Fusionne : cahier des charges, prompt de pilotage, et plan de la Phase 0 (arborescence + dépendances validés).
> Ce fichier fait foi à chaque étape du développement.

---

## 1. Vision du produit

Application mobile (iOS + Android) de **recherche cartographique** et de **réservation de rendez-vous** chez les barbershops et coiffeurs pour hommes.

**Positionnement :** un « Planity spécialisé homme ». Là où les acteurs généralistes (Planity, Treatwell) couvrent tous les salons, l'application se concentre exclusivement sur l'univers barber / coiffure masculine, avec une identité de marque forte, des filtres pertinents pour cette clientèle et une expérience taillée pour les hommes.

**Proposition de valeur :**
- Pour le client : trouver un barbier près de soi, comparer les prestations et avis, réserver un créneau en quelques secondes.
- Pour le salon : gagner en visibilité, remplir son agenda, réduire les no-shows grâce aux rappels.

**Je débute en développement.** Claude Code doit être pédagogue : expliquer chaque étape avant de l'exécuter, demander confirmation aux moments clés, et pour chaque commande terminal, l'indiquer clairement en expliquant ce qu'elle fait.

---

## 2. Cibles utilisateurs

| Type | Description | Rôle dans l'app |
|------|-------------|-----------------|
| **Client** | Homme cherchant un barbier / coiffeur à proximité, souhaitant réserver en ligne | Recherche, réservation, gestion de ses RDV |
| **Salon (barbershop)** | Établissement souhaitant gérer sa visibilité et son agenda en ligne | Gestion de la fiche, des prestations, des disponibilités et des réservations reçues |

---

## 3. Périmètre du MVP

### 3.1 Côté client (application mobile)
1. Carte affichant les barbershops à proximité (géolocalisation)
2. Liste des salons proches avec recherche et filtres
3. Fiche salon détaillée (photos, prestations, prix, avis, horaires)
4. Tunnel de réservation : prestation → barbier → créneau → confirmation
5. Écran « Mes rendez-vous » (à venir / passés)
6. Authentification (inscription / connexion)

### 3.2 Côté salon (interface de gestion)
1. Authentification et gestion du profil salon
2. Gestion de la fiche (photos, description, horaires d'ouverture)
3. Gestion des prestations (nom, durée, prix)
4. Gestion des disponibilités / agenda (création et blocage de créneaux)
5. Réception et gestion des réservations (confirmer / refuser)

> **Note stratégique :** l'interface salon est indispensable au modèle retenu (créneaux gérés dans l'app). Elle peut être livrée dans un second temps très rapproché, mais le schéma de données doit la prévoir dès le départ.

---

## 4. Distinction fondamentale : salon « réservable » vs salon « affiché »

Point de conception **critique** pour la crédibilité du produit.

| Statut | Origine | Réservable ? | Affichage |
|--------|---------|--------------|-----------|
| **Salon affiché** | Importé depuis OpenStreetMap (amorçage de la carte) | ❌ Non | Visible sur la carte, marqué « Non partenaire » |
| **Salon réservable** | Onboardé par nos soins ou auto-inscrit | ✅ Oui | Mis en avant, bouton « Réserver » actif |

**Règle d'or :** un utilisateur ne doit jamais pouvoir cliquer « Réserver » sur un salon qui ignore l'existence de l'application. Les salons importés servent à **remplir visuellement la carte** au lancement (éviter l'effet « app vide »), pas à générer de fausses réservations. Le design et le schéma de base de données doivent porter cette distinction dès le premier jour.

---

## 5. Modèle économique

Modèle **hybride** combinant deux leviers :

1. **Freemium / abonnement salon** — le salon est listé gratuitement (fiche + carte). L'accès à l'agenda en ligne et à la réservation (statut « réservable ») est conditionné à un abonnement.
2. **Commission par réservation** — un montant fixe ou un pourcentage est prélevé sur chaque rendez-vous pris via l'application.

**Côté client : l'application reste 100 % gratuite** (condition sine qua non de l'adoption).

> Le schéma de base de données doit prévoir les champs nécessaires (statut d'abonnement du salon, suivi des commissions par réservation) même si la facturation réelle n'est pas branchée dès le MVP.

---

## 6. Stratégie de lancement

- **Lancement simultané iOS + Android** (rendu possible sans surcoût de développement grâce à React Native / Expo, code unique).
- **Approche ultra-locale :** saturer une première ville / zone en barbershops avant d'élargir, pour résoudre le problème de l'œuf et la poule propre aux marketplaces (pas de salons → pas d'utilisateurs → pas de salons).
- **Amorçage de la carte** via import des salons existants depuis OpenStreetMap dès le lancement.

---

## 7. Architecture technique

### 7.1 Stack imposée

| Couche | Technologie | Raison |
|--------|-------------|--------|
| Framework mobile | **React Native + Expo** (dernière version) | Un seul code pour iOS + Android, écosystème mature |
| Langage | **TypeScript** | Robustesse, moins de bugs |
| Navigation | **Expo Router** | Navigation par fichiers, simple |
| Backend | **Supabase** | Auth + Postgres + Storage + temps réel, offre gratuite généreuse |
| Client backend | **@supabase/supabase-js** | SDK officiel |

### 7.2 Cartographie — 100 % gratuite et open source (CONTRAINTE BUDGET)

**Aucun service payant. Interdiction stricte de Google Maps Platform** (facturation à l'usage, carte bancaire obligatoire, risque de facture surprise en cas de pic de trafic).

| Besoin | Solution gratuite / open source |
|--------|--------------------------------|
| Fond de carte | **MapLibre** (`@maplibre/maplibre-react-native`) avec tuiles **OpenStreetMap** |
| Position de l'utilisateur | **expo-location** (natif, gratuit) |
| Géocodage (adresse → coordonnées) | **Nominatim** (OpenStreetMap) — limité à 1 req/s, suffisant car on géocode les salons une seule fois à l'ajout |
| Recherche « salons dans un rayon de X km » | **Supabase + extension PostGIS** (calcul dans la base, gratuit) |
| Données des salons | **Hébergées dans notre base Supabase** — on n'appelle jamais l'API Places de Google |

**Principe clé :** nous hébergeons nos propres données de salons. La carte ne sert qu'à afficher un fond de plan + nos pins. Aucun coût variable.

### 7.3 Amorçage des données — Import OpenStreetMap (légal et gratuit)

- Extraction des salons existants (`shop=hairdresser`) via l'**API Overpass** d'OpenStreetMap.
- Données récupérées : nom, coordonnées GPS, adresse, horaires, téléphone (selon disponibilité).
- **Licence ODbL** : réutilisation autorisée avec mention obligatoire « données © OpenStreetMap ».
- Ces salons importés entrent en base avec le statut **« affiché / non réservable »**.

> ⚠️ **Interdiction stricte** de scraper Google Maps, Planity, Treatwell ou tout annuaire : contraire à leurs CGU, risque juridique et RGPD (données rattachées à des personnes physiques pour les salons en nom propre). Overpass couvre le besoin d'amorçage légalement.

### 7.4 Autres briques
- **Notifications push** (rappels de RDV) via **expo-notifications**.
- **Storage** des photos de salons via Supabase Storage.

---

## 8. Schéma de base de données (initial)

Tables minimales à prévoir dès le départ :

- **profiles** — utilisateurs (clients et gérants de salons), rôle (`client` / `salon_owner`)
- **salons** — nom, description, adresse, **coordonnées géographiques (PostGIS)**, statut (`affiche` / `reservable`), statut d'abonnement, référence propriétaire, source (`osm_import` / `manuel` / `auto_inscription`)
- **prestations** — rattachées à un salon : nom, durée, prix
- **disponibilites** — créneaux d'ouverture / règles d'agenda par salon
- **reservations** — client, salon, prestation, créneau, statut (`en_attente` / `confirmee` / `annulee`), montant de commission
- **avis** — note + commentaire, rattachés à un salon et à un client

> Le schéma doit intégrer PostGIS pour les requêtes géospatiales, et distinguer clairement les salons réservables des salons affichés.

---

## 9. Identité visuelle / Design

- **Nom de marque :** The Barbs.
- **Univers barber :** fond encre (`#120f0c`) constant, accent or (`#c9a24b`) et cuivre (`#b4863f`), typographie vintage / caractère (serif pour les titres).
- **Rappel barber pole :** touches rouge (`#9c332b`) et bleu (`#2f4b63`) sur fond blanc/papier, réservées aux petits accents (séparateurs, puces, badges) — jamais en fond plein ni sur de grandes surfaces.
- Palette centralisée dans `constants/theme.ts` — toujours importer ces tokens plutôt que redéfinir des couleurs en dur dans un écran.
- **Écrans clés :** carte avec pins → liste salons → fiche salon (photos, prestations, avis) → tunnel de réservation → mes RDV.
- Distinction visuelle nette entre salons réservables (mis en avant, CTA actif, badge or) et salons simplement affichés (badge neutre).

---

## 10. Coûts du projet

| Poste | Coût | Type |
|-------|------|------|
| Cartographie (OSM / MapLibre / Nominatim) | **0 €** | — |
| Backend (Supabase, offre gratuite) | **0 €** au démarrage | — |
| Développement (Expo Go, EAS Build offre gratuite) | **0 €** | — |
| Compte développeur Google Play | **~25 $** | Une seule fois, à vie |
| Compte développeur Apple App Store | **~99 $/an** | Récurrent (imposé par Apple) |

**Seul coût fixe incompressible : ~99 $/an (Apple) + ~25 $ une fois (Google).** Tout le reste est à zéro tant que les volumes restent raisonnables.

---

## 11. Contraintes absolues pour le développement

1. **BUDGET ZÉRO** : aucun service payant ni API facturée à l'usage. Interdiction formelle de Google Maps Platform. Si un service externe est envisagé, il doit avoir une offre gratuite suffisante pour un MVP, et Claude Code doit prévenir AVANT de l'utiliser.
2. **LÉGALITÉ DES DONNÉES** : amorçage de la carte UNIQUEMENT via l'API Overpass d'OpenStreetMap (`shop=hairdresser`), licence ODbL avec mention « données © OpenStreetMap ». Ne jamais scraper Google Maps, Planity, Treatwell ou un annuaire.
3. **SÉCURITÉ** : aucune vraie clé API dans le code. Variables d'environnement (`.env` + `.env.example` fourni sans secrets). Row Level Security (RLS) Supabase configurées pour protéger les données.
4. **PÉDAGOGIE** : explication de chaque étape AVANT exécution, confirmation demandée aux moments clés, chaque commande terminal indiquée et expliquée.
5. **Code commenté en français.**

---

## 12. Roadmap détaillée par phases

Chaque phase se termine par une pause : présentation de ce qui a été fait, attente de validation avant de passer à la suivante.

### Phase 0 — Cadrage ✅ (validé)
Lecture des spécifications, présentation du plan d'action, de l'arborescence de dossiers et de la liste des dépendances (voir sections 13 et 14 ci-dessous). Aucun code écrit à ce stade.

### Phase 1 — Setup du projet ✅ (terminé)
- Projet Expo (SDK 57, TypeScript, React Native 0.86) initialisé avec Expo Router (routes typées activées).
- Arborescence de dossiers complète mise en place (section 13), avec écrans placeholder navigables pour chaque route prévue (auth, espace client à onglets, espace salon à onglets, fiche salon, tunnel de réservation).
- Client Supabase configuré (`services/supabase/client.ts`) avec persistance de session via `AsyncStorage` (voir note technique ci-dessous), variables lues et validées dans `config/env.ts`.
- `.env.example` fourni sans secret, `.env` créé localement et exclu du dépôt via `.gitignore` (la règle par défaut du template Expo ne suffisait pas et a été corrigée).
- Dépôt git initialisé.
- README d'installation rédigé (prérequis, configuration des clés Supabase, commandes de lancement).
- Vérifié : `tsc --noEmit` sans erreur, `expo-doctor` 20/20, export Android de production réussi (1206 modules bundlés sans erreur).

**Notes techniques :**
- `expo-secure-store` a été écarté de la persistance de session au profit d'`@react-native-async-storage/async-storage`, conformément à la documentation officielle Supabase pour React Native (SecureStore limite chaque valeur à 2 Ko, insuffisant pour un token de session complet).
- Un `.npmrc` avec `legacy-peer-deps=true` a été ajouté : le template Expo SDK 57 embarque des dépendances web (`expo-router` → `vaul`/`@radix-ui`) en conflit de peer-dependencies avec `react-dom`, sans rapport avec le code de l'app. Cette option évite que chaque `npm install` échoue à cause de ce conflit tiers.
- Les dépendances propres aux phases suivantes (formulaires, carte, notifications...) n'ont volontairement pas été installées en Phase 1 — voir section 14.

### Phase 2 — Base de données ✅ (terminé, à appliquer par toi sur Supabase)
- Schéma complet expliqué et validé avant écriture : `profiles`, `salons` (PostGIS, statut affiche/reservable, statut abonnement, source), `prestations`, `disponibilites` + `blocages`, `reservations` (avec commission), `avis`.
- 10 migrations SQL dans `supabase/migrations/` (PostGIS/pgcrypto/btree_gist, tables, RLS, fonction géospatiale) — voir le README pour la procédure d'application manuelle via le SQL Editor Supabase.
- Row Level Security activée sur toutes les tables, avec policies client / salon_owner.
- Fonction `salons_dans_rayon(lat, lng, rayon_km)` pour la recherche géospatiale, retournant affichés + réservables.
- Types TypeScript correspondants écrits à la main dans `types/database.types.ts` (à régénérer plus tard via le CLI Supabase une fois le projet relié).

**Durcissements ajoutés au-delà du plan initial, pour de vraies failles identifiées à la relecture :**
- Contrainte d'exclusion PostgreSQL empêchant deux réservations actives de se chevaucher sur un même salon (anti double-booking en base, pas seulement côté app).
- Contrainte `salons_reservable_a_un_proprietaire` : un salon ne peut pas être `reservable` sans `owner_id` — la règle d'or du projet posée au niveau schéma.
- Policy d'insertion de réservation qui vérifie que le salon est bien `reservable` — la règle d'or appliquée aussi au niveau RLS.
- Trigger empêchant un client de modifier après coup le prix/créneau/prestation de sa réservation (RLS seule ne protège que la ligne, pas les colonnes).
- Trigger contrôlant les transitions de statut de réservation : un client ne peut qu'annuler, seul le salon peut confirmer/refuser/terminer.
- Trigger empêchant un client de réutiliser un avis existant pour cibler un autre salon/réservation.

### Phase 3 — Authentification ✅ (terminé et testé en conditions réelles)
- Contexte `AuthProvider`/`useAuth` (`hooks/useAuth.tsx`) : session Supabase + profil (rôle) chargés au démarrage et tenus à jour via `onAuthStateChange`.
- Écrans `connexion.tsx` et `inscription.tsx` (email / mot de passe, validation `zod` + `react-hook-form`), avec choix du rôle (client / salon_owner) à l'inscription et gestion du cas « confirmation email requise ».
- Navigation protégée via `Stack.Protected` (pattern officiel Expo Router SDK 57) dans `app/_layout.tsx` : un visiteur non connecté ne voit que `(auth)`, un client ne voit que `(client)`, un salon_owner ne voit que `(salon)` — y compris contre la navigation directe par URL/deep link, pas seulement les liens de l'app.
- Écran `index.tsx` : redirige vers le bon espace selon session + rôle une fois le chargement terminé (splash natif gardé affiché entre-temps via `expo-splash-screen`).
- Déconnexion ajoutée sur les écrans `profil` (client) et `tableau-de-bord` (salon).
- **Testé de bout en bout** contre le vrai projet Supabase : appel réel à `auth/v1/signup` avec rôle `salon_owner`, vérifié dans le Table Editor que le trigger `handle_new_user` (migration 0003) a bien créé la ligne `profiles` correspondante avec le bon rôle.

### Phase 4 — Import Overpass (amorçage de la carte) ✅ (terminé, testé sur données réelles)
- Script `scripts/importOverpass.ts` (+ `services/nominatim/geocode.ts`, `services/overpass/importSalons.ts`) : géocode une ville via Nominatim, interroge Overpass pour les `shop=hairdresser` dans un rayon donné, upsert dans `salons` avec `statut = affiche` et `source = osm_import`.
- Utilise la clé `service_role` (contourne RLS, jamais exposée à l'app — voir README).
- User-Agent identifiable sur les deux API (exigé par leurs politiques d'usage), une seule requête par exécution (pas de boucle de polling à throttler).
- Idempotent : rejouable sans doublons grâce à la contrainte unique `salons.osm_id`.
- **Testé en conditions réelles** : import de 861 salons autour de Paris 11e, vérifié via `salons_dans_rayon` (noms, adresses et coordonnées réels et cohérents).
- Les écrans client (carte/recherche) affichent encore les données de démonstration (`constants/donneesDemo.ts`) et pas ces 861 salons réels — le branchement se fait en Phase 5.

### Phase 5 — MVP client ✅ (branché sur Supabase et testé en conditions réelles, 2026-07-25)
- Géolocalisation réelle (`hooks/useLocation.ts`, `expo-location`), avec repli sur Paris 11e si permission refusée.
- Carte et recherche appellent réellement `salons_dans_rayon` (services/supabase/salons.ts) — la liste des 861 salons importés (Phase 4) s'affiche vraiment, plus tout salon créé depuis l'app.
- Fiche salon : salon, prestations et avis réellement lus depuis Supabase (`services/supabase/prestations.ts`, `avis.ts`). Le bouton Réserver reste désactivé tant que `statut ≠ reservable` (règle d'or toujours appliquée, y compris avec de vraies données).
- Tunnel de réservation : écrit une vraie ligne dans `reservations` (client_id, salon_id, prestation_id, prix et taux de commission figés au moment de la réservation).
- « Mes rendez-vous » : vraie liste des réservations du client connecté (`services/supabase/reservations.ts`), avec le nom du salon via jointure.
- **Calcul réel des créneaux** (`services/supabase/creneaux.ts`) : à partir des disponibilites (règles hebdo) moins les blocages ponctuels moins les réservations déjà actives (en_attente/confirmee) qui se chevauchent, plus exclusion des horaires déjà passés. Le client choisit un jour parmi les 7 prochains (défilement horizontal) et voit les vrais créneaux libres pour la durée exacte de la prestation choisie.
- **Carte interactive MapLibre** : voir section dédiée ci-dessous — nécessite un build de développement (EAS), pas testable dans Expo Go.
- **Testé de bout en bout** : création d'un salon réel via l'app (avec géocodage Nominatim de l'adresse), ajout d'une vraie prestation, ouverture de l'agenda 7j/7 (9h-19h), réservation réelle sur un créneau réellement calculé, vérifiée en base (`montant_commission` fixe). Deuxième passage sur le même salon/jour : le créneau déjà pris (14h00) disparaît bien de la liste — la déduction fonctionne.

### Carte interactive MapLibre & build de développement EAS ✅ (testé en conditions réelles, 2026-07-26)
- `@maplibre/maplibre-react-native` installé, tuiles OpenStreetMap brutes (raster, gratuites, mention ODbL incluse dans le style) — aucun token ni service payant.
- **Fichiers spécifiques à la plateforme** (convention Metro/Expo) : `app/(client)/(tabs)/carte.native.tsx` = vraie carte MapLibre avec pins réels (or = réservable, gris = affiché), tap sur un pin → fiche salon ; `carte.tsx` = aperçu statique gardé pour le web (MapLibre ne fonctionne pas sur web). Logique de données partagée via `hooks/useSalonsProches.ts`.
- MapLibre nécessite du code natif : **incompatible avec Expo Go**. Le projet est donc passé à un **build de développement EAS** (`expo-dev-client`, `eas.json` profil `development`), avec `eas-cli` piloté en local via un token d'accès Expo (non-interactif).
- **Émulateur Android installé et testé en local** (JDK + Android SDK cmdline-tools + system-image `android-34;google_apis;x86_64`, accélération matérielle WHPX) — pas besoin d'un téléphone physique pour vérifier visuellement. AVD `TheBarbs_Test` créé dans `C:\Android`.
- **Vérifié par capture d'écran réelle sur l'émulateur** : connexion, permission de géolocalisation Android, carte avec vraies tuiles OSM (quartier République/Popincourt), pins des 861 salons importés + pin doré du salon réservable de test, liste synchronisée en dessous.
- **Bug trouvé et corrigé** : les pins (initialement des `Marker`, vues Android superposées) débordaient du cadre de la carte et s'affichaient par-dessus le reste de l'écran (liste, barre d'onglets). Remplacé par un rendu `GeoJSONSource` + `Layer` (les points sont dessinés dans le rendu natif de la carte elle-même, pas en overlay) — corrige le débordement, vérifié par capture d'écran après correction.
- **Clustering résolu (2026-07-26)** : la vraie cause de l'erreur "Unable to parse resourceUrl" était le layer `symbol` (texte du nombre par cluster), qui nécessite une ressource "glyphs" (police) absente de notre style raster minimal — ça faisait échouer tout le rendu de la source, pas seulement le texte. Solution : cercles de cluster à taille variable selon la densité (expression `step` sur `point_count`), sans texte — évite complètement la dépendance à un service de polices externe. Tap sur un cluster → zoom (`Camera.easeTo`). Vérifié par capture d'écran après redémarrage propre de l'app.
- **Performance** (2026-07-26) : la fonction `salons_dans_rayon` limite désormais les résultats à 60 par défaut (triés par distance, `LIMIT` ajouté en SQL — migration `0012`), et les listes de salons (carte + recherche) utilisent `FlatList` (virtualisée) plutôt qu'un `.map()` dans un `ScrollView`. Le chargement est passé de ~30-40s à quelques secondes sur l'émulateur.

### Avis client et rappels de RDV ✅ (ajout hors roadmap initiale, à la demande, 2026-07-26)
- **Laisser un avis** : un client peut noter (1-5 étoiles) + commenter une réservation `terminee` qui n'a pas encore d'avis (`app/(client)/avis/[reservationId].tsx`, `services/supabase/avis.ts::creerAvis`). La RLS (migration 0009) garantit qu'on ne peut noter qu'une réservation réellement terminée et qui nous appartient.
- Côté salon, un bouton **« Marquer comme terminé »** a été ajouté sur les réservations `confirmee` (`app/(salon)/(tabs)/reservations.tsx`) — sans lui, aucune réservation n'atteint jamais le statut `terminee` et l'avis reste impossible à laisser.
- **Rappels de RDV** (`services/notifications.ts`, `expo-notifications`) : notification **locale** programmée sur l'appareil 1h avant chaque réservation confirmée, pas de notification push (évite d'avoir besoin d'un serveur dédié — budget zéro). Permission demandée au moment de la réservation ; un refus ou une erreur de programmation n'empêche pas la réservation elle-même (best-effort).
- **Testé de bout en bout** : salon marque un vrai RDV « terminé », client laisse un vrai avis (note 5), vérifié en base — `salons.note_moyenne`/`nombre_avis` se sont mis à jour automatiquement via le trigger de la Phase 2, sans code supplémentaire.
- **Deux bugs trouvés et corrigés pendant ce test** : (1) l'écran « Mes rendez-vous » ne se rechargeait pas au retour d'un autre écran (utilise maintenant `useFocusEffect` plutôt qu'un simple `useEffect` au montage) ; (2) le classement À venir/Passés se basait uniquement sur l'horodatage, pas sur le statut — un RDV `terminee`/`annulee`/`refusee` est désormais toujours classé « Passés » même si son horodatage stocké est dans le futur.
- `expo-notifications` ajouté aux plugins natifs (`app.json`) — nouveau build EAS effectué, installé sur l'émulateur.
- **Rappel vérifié au niveau système** : après une réservation à 14:00, `adb shell dumpsys alarm` montre une vraie alarme Android programmée à 13:00 (tag `expo.modules.notifications.NOTIFICATION_EVENT`, package `com.thebarbs.app`) — la programmation à "1h avant" fonctionne réellement, pas seulement en apparence. Testé aussi le cas "trop tard" (RDV dans moins d'1h) : aucune alarme programmée, aucune erreur, la réservation se confirme normalement (comportement best-effort respecté).

### Phase 6 — Interface salon ✅ (branché sur Supabase et testé en conditions réelles, 2026-07-25)
- Fiche salon : création/édition réelle (`services/supabase/salons.ts`), avec géocodage automatique de l'adresse (réutilise `services/nominatim/geocode.ts`) pour que le salon apparaisse au bon endroit sur la carte.
- Prestations : liste et ajout réels (`services/supabase/prestations.ts`).
- Réservations reçues : vraie liste (avec le nom du client via jointure sur `profiles`, permise par la policy RLS `profiles_select_par_salon_owner`), confirmer/refuser fait une vraie mise à jour de statut (protégée par le trigger `controler_transition_statut_reservation` de la Phase 2).
- Tableau de bord : statut réel du salon, stats calculées à partir des vraies réservations (aujourd'hui / 7 prochains jours / revenu confirmé).
- Agenda : règles d'ouverture hebdomadaires réellement enregistrées (`services/supabase/disponibilites.ts`, table `disponibilites`), et blocages ponctuels (congés) avec ajout/suppression réels (table `blocages`). Ces deux tables alimentent directement le calcul des créneaux côté client (Phase 5).
- **Testé de bout en bout** avec le compte salon.test@barbershop.app — voir le récapitulatif du test Phase 5 ci-dessus, c'est le même parcours.

### Site vitrine ✅ (ajout hors roadmap initiale, à la demande, 2026-07-25)
- Page de présentation statique (`site-vitrine/index.html`, autonome, sans dépendance de build) reprenant l'identité visuelle de la section 9 (noir/blanc, touches or/cuivre, typographie vintage).
- Contenu : accroche, « comment ça marche » (3 étapes), section « pour les salons » (pitch abonnement/commission), CTA « Essayer l'application ».
- Le bouton « Essayer l'application » pointe vers `http://localhost:8081` (le serveur web Expo lancé en dev) — **à mettre à jour avec la vraie URL une fois l'app web déployée** (Phase 8/hébergement).
- Support web activé sur le projet Expo lui-même pour permettre ce lien (`app.json` → `web.bundler: "metro"`, `web.output: "single"`) + dépendances `react-dom`, `react-native-web`, `@expo/metro-runtime`. Cette version web sert aussi de solution de secours pour tester l'app sans dépendre de la compatibilité de version d'Expo Go sur un téléphone.
- Testé avec un navigateur headless (Playwright) : rendu correct, formulaire de connexion fonctionnel avec le vrai projet Supabase (message d'erreur français affiché sur identifiants invalides).

### Refonte visuelle du site vitrine avec les vrais médias ✅ (à la demande, 2026-07-26)
- L'utilisateur a déposé ses propres visuels dans `medias/` (logo, 8 photos de salons/coiffure, 6 portraits « résultat », 7 icônes 3D façon pin de carte) — le site vitrine, jusque-là uniquement en CSS/texte, en a été entièrement habillé.
- **Traitement des médias** : les fichiers sources (jusqu'à 1,4 Mo chacun, fond noir plein pour les icônes/logo) ont été redimensionnés et compressés (max 1400px, JPEG q≈0.82) et les icônes/logo détourés (fond noir → transparent par seuillage alpha) via un script Playwright/canvas (pas d'outil d'édition d'image disponible autrement). Copies optimisées dans `site-vitrine/assets/` (photos/, icones/, logo.png, logo-embleme.png) — les fichiers originaux dans `medias/` restent intacts, non modifiés.
- **Nouveau contenu visuel** (`site-vitrine/index.html`) :
  - Hero repensé en deux colonnes : texte + vraie photo (barbier au travail) dans un cadre arrondi avec légende, petit accent « carotte de barbier » flottant.
  - Étapes « Comment ça marche » illustrées avec les icônes 3D fournies (pin localisation, ciseaux dorés, fauteuil) à la place des puces génériques.
  - Nouvelle section « L'ambiance » : mosaïque de 5 photos réelles de salons.
  - Nouvelle section « Le résultat » : galerie de 6 portraits (coupes/barbes) avec légendes.
  - Section « Pour les salons » : badge « Salon partenaire » avec le pin doré fourni, filigrane discret (icône barbe) en fond.
  - Logo réel utilisé dans l'en-tête (emblème recadré + texte, le logo complet écrasait le texte en petit format) et le pied de page ; carottes de barbier décoratives de part et d'autre du CTA final.
  - **Emblème d'en-tête agrandi (2026-07-26)** : le recadrage initial de l'emblème gardait trop de marge morte autour du blason, le rendant peu lisible même agrandi. Recadré plus précisément (détection des limites réelles du dessin par analyse de densité de pixels, pas un recadrage à l'œil) puis affiché à 68px de haut dans l'en-tête (contre 38px avant) — nettement plus reconnaissable.
  - **Séparateurs de marque entre les blocs (2026-07-26)** : le logo (emblème + « The Barbs ») est désormais inséré comme un titre centré entre chaque section du site (hero → comment ça marche → ambiance → résultat → pour les salons → CTA final), avec le ruban rouge/blanc/bleu de part et d'autre dans les transitions clair/sombre. Rythme visuellement toute la page plutôt que de n'apparaître qu'une fois dans l'en-tête.

### Nouvelles pages : annuaire, fiche salon, page barbiers ✅ (à la demande, 2026-07-26)
- **Demande** : retrouver dans le site vitrine ce qui existe dans l'app (recherche de salons, fiche salon, avantages), **sans modifier l'existant**, en créant nommément de nouvelles pages. Trois pages ajoutées, `index.html` intact à l'exception de 2 liens de nav ajoutés (« Trouver un salon », « Pour les barbiers »).
- **`site-vitrine/assets/style.css`** (nouveau) : design system commun (variables, header, boutons, sections, ruban, séparateur de marque, footer) extrait pour les nouvelles pages — `index.html` garde son propre `<style>` intact, verbatim, pour ne rien modifier de ce qui existe déjà (au prix d'une petite duplication de CSS, acceptable pour respecter la contrainte).
- **`salons.html`** — annuaire/recherche de salons, librement consultable sans compte (comme dans l'app) :
  - Bandeau d'avantages mis en avant : **2 500+ salons déjà référencés**, **priorité** (un RDV pris via l'app passe avant les clients sans réservation, dans tous les salons partenaires), **fidélité** (pot de cire offert tous les 20 coupes/barbes).
  - Recherche texte + filtre « Réservables uniquement », en JS pur (aucun backend), testé interactivement (filtre + recherche combinés donnent le bon décompte).
  - 16 salons d'exemple (mélange réservable/affiché, comme dans l'app — vignette photo pour les partenaires, initiale dorée pour les non-partenaires), avec la mention que c'est un aperçu des 2 500+ réels.
- **`salon-detail.html`** — une fiche salon type (« Le Rasoir d'Or ») : photos, spécialités et avis **librement visibles** (comme prévu, ça donne envie), mais **coordonnées (adresse/téléphone) et tarifs floutés avec un cadenas** + bouton « Créer un compte gratuit » — exactement la règle demandée (recherche libre, mais inscription obligatoire pour les tarifs/coordonnées/réservation).
- **`pour-les-barbiers.html`** — page barbiers étendue (vs. la section existante dans `index.html`, non modifiée) :
  - Page dédiée gratuite (photos + spécialités), **sans frais supplémentaire**.
  - Programme de fidélité client détaillé : tous les 20 coupes/barbes réservées via l'app, un pot de cire **offert par The Barbs** (pas par le salon) — présenté comme argument pour attirer/fidéliser sans toucher à la marge du barbier.
  - **Palier partenaire** : dès 40 RDV pris via la plateforme et validés sur un mois, abonnement à -50 % (2,50 €/mois au lieu de 5 €) et commission à -50 % (0,50 € au lieu de 1 €) — tableau comparatif Standard/Palier.
- **Bug corrigé au passage** : l'agrandissement du logo d'en-tête (demande précédente) n'avait pas été vérifié sur mobile — à 390px de large, « The Barbs » et le bouton « Essayer l'application » retournaient à la ligne. Corrigé avec une règle `@media (max-width: 480px)` (logo/texte réduits, bouton compact) + `white-space: nowrap` sur les boutons, appliqué à `index.html` et à `assets/style.css`.
- Testé avec un navigateur headless (Playwright) : les 4 pages sans erreur console, filtre/recherche JS vérifiés par interaction réelle, rendu desktop (1440px) et mobile (390px) contrôlé sur chaque page, correctif du chevauchement du bouton verrouillé (zone coordonnées) vérifié après coup.

### Page « Pour les barbus » + formulaires d'inscription ✅ (à la demande, 2026-07-26)
- **`pour-les-barbus.html`** — pendant commercial, côté client, de `pour-les-barbiers.html` : met en avant que l'inscription client est **100 % gratuite, pour toujours** (aucun abonnement, aucun frais de réservation, aucune carte bancaire), reprend les 3 avantages (2 500+ salons, priorité RDV, fidélité pot de cire), un mini rappel « comment ça marche », des témoignages (photos + citations), et une FAQ (gratuité, priorité, fidélité).
- **`inscription-client.html`** — vrai formulaire d'inscription client (prénom, nom, e-mail, téléphone optionnel, mot de passe + confirmation, case CGU). Le site vitrine étant statique (pas de backend), la soumission est gérée en JS : validation des mots de passe puis affichage d'un état de succès (« Bienvenue chez The Barbs ! ») avec un bouton vers l'application réelle pour se connecter et continuer — pas de fausse promesse de compte réellement créé côté site vitrine.
- **`inscription-salon.html`** — formulaire combiné compte + fiche salon gratuite : section « Votre compte » (e-mail, mot de passe) puis section « Votre salon — votre page gratuite » (nom, adresse, téléphone, horaires, description/spécialités), reprenant les champs de `fiche-salon.tsx` côté app. Même logique de succès JS que le formulaire client, renvoyant vers l'application pour ajouter photos/prestations/agenda.
- **`assets/style.css`** enrichi d'un système de formulaire réutilisable (`carte-formulaire`, `groupe-champ`, état `succes`/`etat-succes`) partagé par les deux formulaires.
- **Liens mis à jour** sur les pages créées précédemment (salons.html, salon-detail.html, pour-les-barbiers.html) : les CTA qui pointaient vers `http://localhost:8081` renvoient maintenant vers le bon formulaire (`inscription-client.html` côté client, `inscription-salon.html` côté salon) — un vrai entonnoir d'inscription plutôt qu'un renvoi direct à l'app à chaque bouton. `index.html` reste non modifié à l'exception d'un lien de nav « Pour les barbus » ajouté (même logique additive que précédemment).
- Testé avec un navigateur headless (Playwright) : les 7 pages du site sans erreur console, les deux formulaires soumis avec des données de test → bascule vérifiée vers l'état de succès, rendu desktop et mobile contrôlé sur les 3 nouvelles pages.
- **Aucune fonctionnalité modifiée** : les 4 liens vers `http://localhost:8081` et les 3 ancres de navigation (`#comment-ca-marche`, `#pour-les-salons`) sont restés identiques à l'original, vérifié après coup.
- Testé avec un navigateur headless (Playwright) : rendu vérifié en desktop (1440px) et mobile (390px), aucune erreur console, images bien chargées, mise en page responsive (mosaïque/grille qui repassent en colonnes empilées).

### Contenu des écrans et identité "The Barbs" ✅ (ajout hors roadmap initiale, à la demande, 2026-07-25)
- Tous les écrans placeholder (`EcranProvisoire`) ont été remplacés par du contenu habillé à l'identité "The Barbs" (`constants/theme.ts` : noir/or + rappel rouge/bleu façon barber pole), puis branchés sur de vraies données Supabase (voir Phases 5/6 ci-dessus — le branchement a suivi juste après, le jour même).
- Composants partagés ajoutés : `components/ui/Badge.tsx` (statuts), `components/ui/RubanBarbier.tsx` (rappel rouge/blanc/bleu), `components/salon/SalonCard.tsx`.
- En-têtes de navigation (Stack et Tabs) restylés en thème sombre/or pour éliminer les barres blanches par défaut d'Expo Router.
- Plus aucune donnée de démonstration dans l'app : tout ce qui s'affiche vient réellement de Supabase (`constants/donneesDemo.ts` a été supprimé une fois l'agenda réel branché, voir Phase 5/6).

### Phase 7 — Monétisation 🟡 (modèle et schéma faits, paiement réel volontairement pas branché, 2026-07-25)
- **Modèle retenu :** abonnement salon **5 €/mois** pour passer « réservable » (le référencement/la fiche restent gratuits) + commission **fixe de 1 €** par réservation prise via l'app (plus un pourcentage — changement par rapport à l'intention initiale de la section 5).
- Migration `0011_monetisation.sql` : `salons.commission_fixe` (défaut 1.00), `salons.stripe_customer_id`/`stripe_subscription_id` (prévus mais pas encore utilisés), `reservations.montant_commission` n'est plus une colonne calculée en pourcentage mais une valeur figée à la réservation (permet un montant fixe indépendant du prix). `taux_commission` déprécié, conservé pour ne pas casser l'historique.
- **Décision (2026-07-25) : pas d'intégration Stripe pour l'instant.** À la place, `services/supabase/salons.ts` expose `activerAbonnement`/`resilierAbonnement`, branchés à un bouton dans la fiche salon (« Passer réservable (5 €/mois)» / « Résilier ») qui bascule réellement `statut`/`statut_abonnement` en base — **sans aucun paiement réel**. Ça remplace le réglage manuel en SQL que je faisais pour tester, et prépare le terrain (les champs Stripe existent déjà) pour brancher un vrai paiement plus tard sans nouvelle migration.
- Testé en conditions réelles (bascule dans les deux sens vérifiée sur le vrai salon de test).
- **Reste à faire si un vrai paiement est voulu un jour :** compte Stripe (mode test suffit pour développer, pas besoin de vraies infos bancaires), un produit + Payment Link à 5 €/mois avec `client_reference_id`, et une Supabase Edge Function pour recevoir le webhook Stripe et appeler `activerAbonnement` automatiquement à la place du bouton.

### Logo + galerie photo salon ✅ (ajout hors roadmap initiale, à la demande, 2026-07-26)
- **Migration `0013_photos_salon.sql`** : colonne `salons.logo_url`, table `photos_salon` (RLS : lecture publique, écriture réservée au propriétaire du salon), bucket Storage `salons` (lecture publique, écriture réservée au propriétaire via policy sur le dossier `{salon_id}/...`).
- **Migration `0014_logo_recherche.sql`** : `logo_url` ajouté au retour de `salons_dans_rayon` pour que la carte/recherche affichent le vrai logo au lieu de l'initiale.
- **Upload** : `services/supabase/storage.ts` — upload vers Supabase Storage via `File(uri).arrayBuffer()` (nouvelle API `expo-file-system`, SDK 54+). Sélection d'image via `services/images/choisirImage.ts` (`expo-image-picker`).
- **Bug trouvé et corrigé pendant le test** : la première version utilisait `FileSystem.readAsStringAsync(..., EncodingType.Base64)` + `base64-arraybuffer` (pattern historique Supabase) — cette fonction est dépréciée en SDK 57 et se bloquait silencieusement (aucune erreur, aucun crash, juste plus aucune activité JS après l'appel). Remplacé par `new File(uri).arrayBuffer()` de la nouvelle API `expo-file-system`, qui fonctionne directement sans dépendance externe (`base64-arraybuffer` désinstallé).
- **Côté salon (`app/(salon)/fiche-salon.tsx`)** : logo cliquable (remplace l'ancienne vignette-initiale), galerie photo (ajout/suppression), pilotable entièrement depuis la fiche du propriétaire.
- **Côté client** : logo + galerie affichés sur la fiche salon publique (`app/(client)/salon/[id].tsx`), logo affiché sur `SalonCard` (recherche, carte, liste).
- **Testé de bout en bout sur l'émulateur Android** (nouveau build EAS avec `expo-image-picker`/`expo-file-system`) : upload logo (vérifié `salons.logo_url` en base), ajout de 2 photos galerie (vérifié table `photos_salon` + fichiers dans le bucket Storage), suppression d'une photo (vérifié suppression table **et** fichier Storage), affichage du vrai logo sur `SalonCard` en recherche, affichage logo + galerie sur la fiche salon publique.

### Agenda et prestations modifiables ✅ (ajout hors roadmap initiale, à la demande, 2026-07-26)
- **Agenda (`app/(salon)/(tabs)/agenda.tsx`)** : les horaires d'ouverture (heure de début/fin) de chaque jour sont maintenant des champs de texte éditables (avant : seul le statut ouvert/fermé était modifiable via le switch, les horaires étaient figés à 09:00–19:00). Enregistrement automatique à la perte du focus (`onEndEditing`), avec validation du format HH:MM avant écriture en base (`services/supabase/disponibilites.ts` → `definirJourAgenda`, déjà prêt côté service, juste pas exposé côté UI avant).
- **Prestations (`app/(salon)/(tabs)/prestations.tsx`)** : chaque prestation a maintenant un lien « Modifier » (formulaire inline pré-rempli, nom/durée/prix) et « Supprimer ». Nouvelles fonctions `modifierPrestation`/`supprimerPrestation` dans `services/supabase/prestations.ts` — la suppression désactive (`actif = false`) plutôt que de supprimer la ligne, pour ne pas casser le lien `reservations.prestation_id` des réservations passées.
- **Testé de bout en bout** sur l'émulateur (compte salon.test) : modification d'un horaire (vérifié en base), modification du prix du Rasage, ajout puis suppression d'une prestation de test (vérifié `actif = false` en base, invisible dans l'app qui ne liste que les prestations actives).
- Changement JS uniquement (aucun nouveau module natif) — pas de nouveau build EAS nécessaire, juste un rechargement du bundle.

### Icône de carte personnalisée ✅ (ajout hors roadmap initiale, à la demande, 2026-07-26)
- Les points de la carte (`app/(client)/(tabs)/carte.native.tsx`) représentant un salon individuel utilisent maintenant une vraie icône « pin + poteau de barbier » (bleu, rayures rouge/blanc/bleu) fournie par l'utilisateur, à la place des simples ronds pleins.
- Recréée en SVG puis rasterisée en PNG transparent (`assets/carte/pin-salon.png`), l'image d'origine collée dans la conversation n'étant pas récupérable telle quelle sous forme de fichier — reproduction fidèle des couleurs/formes (pin bleu, rayures rouge/blanc/bleu en diagonale), pas un rendu 3D glacé identique au pixel près.
- Techniquement : layer `salons-points` passé de `type: circle` à `type: symbol` avec `icon-image`, image enregistrée via le composant `Images` de `@maplibre/maplibre-react-native` (`icon-image`/`icon-size`/`icon-anchor` en kebab-case, mêmes conventions que les autres props de style déjà utilisées).
- **Clusters (regroupements) mis à jour aussi (`assets/carte/pin-cluster.png`)** : même logo mais entièrement rayé rouge/blanc/bleu (deuxième image fournie), avec le nombre de salons regroupés affiché à l'intérieur (`text-field: ['get', 'point_count']`). Ça a nécessité de réactiver le rendu de texte qu'on avait explicitly évité en Phase 5 (bug « Unable to parse resourceUrl » quand un layer symbol texte était utilisé sans ressource `glyphs` définie) — cette fois `glyphs` est correctement défini (`https://fonts.openmaptiles.org/{fontstack}/{range}.pbf`, service gratuit sans clé, police "Open Sans Bold") et testé pour confirmer que ça ne casse plus le rendu.
- Changement JS uniquement (le module natif MapLibre est déjà dans l'APK) — pas de nouveau build EAS, juste un rechargement du bundle. Testé sur l'émulateur : icônes individuelles et clusters visibles et lisibles (chiffres corrects), y compris zoomé.
- **Centrage du chiffre affiné (2026-07-26)** : `text-offset` calculé précisément (pas juste ajusté à l'œil) à partir de la géométrie réelle de l'icône (centre du rond à cy=114 sur une image 240x312 ancrée par son bas) et de la métrique réelle des chiffres (demi-hauteur d'encre mesurée via `canvas.measureText`, ~0.36 em pour des chiffres sans hampe ni jambage) → `text-offset: [0, -1.62]`. Revérifié visuellement sur l'émulateur : le chiffre tombe pile au centre du rond, quel que soit le nombre de chiffres.

### Position du client affichée sur la carte ✅ (ajout hors roadmap initiale, à la demande, 2026-07-26)
- Un point « vous êtes ici » (bleu classique `#4a90e2`, halo semi-transparent + bordure blanche) s'affiche désormais sur la carte, à la position déjà calculée par `useLocation`/`useSalonsProches` (même source que le centrage initial de la caméra et le rayon de recherche « autour de vous »).
- **Essai avec le composant natif `<NativeUserLocation>` de MapLibre d'abord, abandonné** : ce composant dépend du Fused Location Provider de Google Play Services côté natif. Sur l'émulateur de test, `dumpsys location` a montré qu'**aucun fournisseur (gps/fused/network) n'a jamais délivré la moindre position**, même après un fix GPS forcé (`adb emu geo fix`) envoyé à plusieurs reprises — la pastille native ne s'affichait donc jamais, avec une erreur `Mbgl-LocationComponent: Failed to obtain last location update` en continu.
- **Solution retenue** : un point dessiné en JS via `GeoJSONSource` + deux `Layer` (type `circle`, halo + point), exactement le même pattern déjà utilisé et éprouvé pour les pins des salons — pas de dépendance à Google Play Services, une seule source de vérité pour « la position du client » dans toute l'app. Fonctionne immédiatement, y compris sur l'émulateur (repli Paris 11e) ; sur un vrai téléphone, `useLocation` renverra la vraie position GPS/réseau du téléphone via `expo-location`, affichée au même endroit.
- Testé sur l'émulateur : point bleu net avec halo, bien centré sur la position utilisée pour la recherche.

### Recherche dynamique en déplaçant la carte ✅ (correction hors roadmap initiale, à la demande, 2026-07-26)
- **Bug signalé** : les salons affichés sur la carte restaient figés sur le rayon de 5 km autour de la position du client au chargement — en déplaçant la carte plus loin, aucun nouveau salon n'apparaissait, même s'il y en avait dans la zone regardée.
- **Corrigé** : `app/(client)/(tabs)/carte.native.tsx` écoute désormais `onRegionDidChange` de la carte et relance `rechercherSalonsProches` (fonction SQL `salons_dans_rayon`) centrée sur le **centre actuel de la carte** à chaque déplacement (pas seulement au chargement initial) — mêmes pins/clusters, mais qui suivent la zone regardée. La liste « Autour de vous » sous la carte se met à jour avec les mêmes résultats.
- Garde-fous ajoutés : pas de nouvelle requête pour un déplacement de moins de 500 m (évite de spammer Supabase à chaque micro-recentrage), et les réponses arrivant dans le désordre (si l'utilisateur déplace la carte plusieurs fois rapidement) sont ignorées sauf la plus récente. Petit badge « Recherche dans cette zone... » affiché pendant le rechargement.
- La position du client (`RAYON_KM` exporté depuis `hooks/useSalonsProches.ts`) et le point bleu « vous êtes ici » restent inchangés — seuls les salons affichés suivent désormais la zone regardée plutôt que la position réelle.
- Testé sur l'émulateur : déplacement de la carte de République vers Faubourg Saint-Antoine → nouveaux pins/clusters affichés (Saloco, Elite Coiffure...), liste mise à jour, badge de recherche apparu puis disparu normalement.

### Import Overpass étendu à tout Paris ✅ (à la demande, 2026-07-26)
- **Constat** : l'import initial (Phase 4) ne couvrait que Paris 11e sur 3 km de rayon (861 salons) — en s'éloignant vers un autre arrondissement, il n'y avait tout simplement aucune donnée à afficher, quelle que soit la zone regardée sur la carte.
- **Ré-import élargi** : `npm run import:overpass -- --ville="Paris, France" --rayon=8000` (8 km depuis le centre géographique de Paris, géocodé par Nominatim) — couvre les 20 arrondissements. **2501 salons** importés/mis à jour au total (contre 861 avant ; les anciens salons du 11e sont mis à jour en place via la contrainte unique sur `osm_id`, pas dupliqués).
- **`services/overpass/importSalons.ts`** : `upsertSalonsImportes` découpe maintenant l'upsert en lots de 500 lignes (`TAILLE_LOT`) plutôt qu'un seul appel — nécessaire à cette échelle (un seul salon 11e tenait dans un appel, 2501 salons sur tout Paris non).
- Testé sur l'émulateur : déplacement vers le 7e/16e (Champ de Mars, Trocadéro, École Militaire) → vrais salons affichés (Coiffeur Bea..., Marc coiffure, Atelier Bona...), confirmant la couverture sur des arrondissements jamais importés jusqu'ici.
- Réimporter avec un rayon plus grand (ou une autre ville) reste possible à tout moment de la même façon, sans migration ni changement de code — c'est une donnée, pas un schéma.

### Boutons zoom +/− sur la carte ✅ (à la demande, 2026-07-26)
- Deux boutons (`+` / `−`) ajoutés en bas à droite de la carte (`app/(client)/(tabs)/carte.native.tsx`), pour zoomer/dézoomer sans geste de pincement — utile notamment sur émulateur ou pour les utilisateurs qui préfèrent des boutons tactiles.
- Le zoom actuel est suivi via `onRegionDidChange` (déjà branché pour la recherche par zone) et chaque appui appelle `cameraRef.current?.zoomTo(zoomActuel ± 1)`, borné entre les niveaux 3 et 18.
- Testé sur l'émulateur : zoom avant (clusters qui éclatent en pins individuels) et zoom arrière (plusieurs arrondissements visibles, gros clusters) fonctionnent dans les deux sens.

### Icônes de la barre d'onglets ✅ (correction, 2026-07-26)
- **Bug signalé** : les onglets en bas de l'app (Carte/Recherche/Mes RDV/Profil côté client, Tableau de bord/Agenda/Prestations/Réservations côté salon) affichaient des glyphes « ×» (tofu — caractère de remplacement) à la place d'icônes. Cause : `Tabs.Screen` n'avait jamais de prop `tabBarIcon` définie dans aucun des deux layouts (`app/(client)/(tabs)/_layout.tsx`, `app/(salon)/(tabs)/_layout.tsx`), et `@expo/vector-icons` n'était même pas installé.
- **Corrigé** : `@expo/vector-icons` installé (`npx expo install`), icônes Ionicons ajoutées pour chaque onglet, pleines quand actif / contour quand inactif (via `focused`) :
  - Client : Carte → `map`, Recherche → `search`, Mes RDV → `calendar`, Profil → `person`.
  - Salon : Tableau de bord → `grid`, Agenda → `calendar`, Prestations → `cut` (ciseaux, clin d'œil au métier), Réservations → `book`.
- `expo-font` (nécessaire au rendu des polices d'icônes) était déjà présent comme dépendance transitive d'Expo — pas de nouveau build EAS nécessaire, un simple rechargement JS a suffi.
- Testé sur l'émulateur des deux côtés (compte client et compte salon) : icônes correctement affichées, actives en or, inactives en gris clair.

### Programme de fidélité, palier partenaire, notifications push, sécurité de l'annuaire public et tests automatisés ✅ (batch complet, à la demande, 2026-07-26/27)
Suite à l'analyse complète de l'application et du plan d'action proposé, l'utilisateur a demandé de tout réaliser sauf Stripe, l'hébergement et la publication sur les stores — ce lot couvre l'intégralité du reste.

- **Programme de fidélité client** (`supabase/migrations/0015_fidelite.sql`) : une récompense (« pot de cire offert ») est créée automatiquement tous les 20 rendez-vous `terminee` d'un client (trigger `attribuer_recompense_fidelite`, `security definer`, se déclenche sur passage à `terminee`). RPC `ma_progression_fidelite()` (utilise `auth.uid()`, aucun paramètre) exposée côté client (`services/supabase/fidelite.ts`) et affichée dans `app/(client)/(tabs)/profil.tsx` (barre de progression + liste des récompenses à réclamer soi-même, sans validation salon).
- **Palier partenaire salon** (`supabase/migrations/0016_palier_partenaire.sql`) : dès 40 réservations `terminee` prises par la plateforme sur le mois civil en cours (`rdv_valides_mois_courant(salon_id)`, calculé sur la date `debut`), la commission est divisée par deux (`services/supabase/monetisation.ts` → `calculerCommission`), appliqué réellement au moment de la réservation (`app/(client)/reservation/[salonId]/confirmation.tsx`). Affiché côté salon (`tableau-de-bord.tsx`) avec barre de progression et badge « -50 % atteint » une fois le seuil franchi.
- **Notifications push** (`supabase/migrations/0017_notifications_push.sql`) : extension `pg_net`, colonne `profiles.expo_push_token`, fonction `envoyer_notification_push` (appelle directement le relais gratuit d'Expo `https://exp.host/--/api/v2/push/send` depuis un trigger Postgres, sans Edge Function séparée), déclenchée à la création d'une réservation (prévient le salon) et au changement de statut (prévient le client). Un « ★ Prioritaire » a aussi été ajouté sur les réservations confirmées du jour côté salon (`app/(salon)/(tabs)/reservations.tsx`), pour rappeler visuellement la promesse de priorité faite aux clients de l'app.
- **Faille de sécurité trouvée et corrigée avant de brancher le site vitrine sur les vraies données** (`supabase/migrations/0018_vues_publiques_site.sql`) : les policies RLS `salons`/`prestations` autorisaient `anon` à lire toutes les colonnes (adresse, téléphone, prix) — sans risque tant que seule l'app (toujours authentifiée) les appelait, mais une vraie fuite dès que le site statique interroge en `anon`. Corrigé en restreignant ces policies à `authenticated` et en créant des vues dédiées (`salons_annuaire_public`, `prestations_annuaire_public`) n'exposant que les colonnes sans risque, seules ouvertes à `anon`. Vérifié par `curl` : la table brute renvoie `[]` en anonyme, la vue renvoie les vraies données non sensibles.
- **Site vitrine branché sur les vraies données** : `salons.html` (annuaire, 60 salons réels affichés triés par avis/note, vrai compteur « 2 502+ ») et `salon-detail.html` (fiche réelle via `?id=`, horaires réels affichés en clair, adresse/téléphone restent des placeholders floutés puisqu'absents de la vue publique) lisent désormais `salons_annuaire_public`/`prestations_annuaire_public`/`avis`/`photos_salon` via `assets/supabase-config.js`.
- **Pages CGU et confidentialité** (`site-vitrine/cgu.html`, `confidentialite.html`) créées et liées dans le pied de page des 7 pages existantes + reprises dans la case à cocher des deux formulaires d'inscription.
- **Tests automatisés** : `jest` + `jest-expo` installés (absents jusqu'ici). Deux fichiers de tests créés en extrayant la logique pure des fonctions couplées à Supabase (sans mock réseau, conformément à la philosophie du projet) : `utils/distance.test.ts` (formule de haversine extraite de `carte.native.tsx` vers `utils/distance.ts`) et `services/supabase/creneaux.test.ts` (logique de calcul extraite vers `calculerCreneauxDepuisRegles`, `calculerCreneauxDisponibles` ne fait plus que les requêtes puis délègue). **10 tests, tous passants.**
  - Deux problèmes de configuration Jest résolus au passage : `jest-expo` nécessite désormais `@react-native/jest-preset` en peer dependency (package séparé depuis une récente version de React Native) ; `@react-native-async-storage/async-storage` casse tout import de `services/supabase/client.ts` sous Jest sans mock (résolu via `moduleNameMapper` pointant vers le mock officiel de la librairie) ; les variables `EXPO_PUBLIC_SUPABASE_*` ne sont pas injectées par Jest comme elles le sont par Expo (résolu en ajoutant `dotenv/config` aux `setupFiles`).
- **Vérification de bout en bout sur l'émulateur Android et le vrai projet Supabase** (2026-07-27) :
  - Fidélité : profil client affiche bien « Encore 19 coupes avant votre prochain pot de cire » avec la barre de progression, cohérent avec l'historique réel du compte de test.
  - Palier partenaire : 39 réservations `terminee` de test ajoutées puis supprimées après vérification pour amener le compteur à 40/40 — le tableau de bord salon affiche alors correctement la barre pleine et le badge « -50 % atteint ».
  - Badge « ★ Prioritaire » : vérifié sur une réservation confirmée du jour, s'affiche bien à côté du badge de statut.
  - Tri de recherche : bascule réelle « Plus proche » → « Mieux notés » vérifiée, le salon avec la meilleure note (5.0★) remonte bien en tête.
  - Site vitrine : les 8 pages (accueil, annuaire, fiche salon, barbiers, barbus, 2 inscriptions, CGU, confidentialité) chargent sans aucune erreur console ; annuaire et fiche salon confirmés branchés sur les vraies données ; soumission du formulaire d'inscription client vérifiée jusqu'à l'état de succès.
  - **Limite trouvée et non résolue, à documenter honnêtement** : l'enregistrement du token push (`obtenirTokenPush()`) échoue silencieusement sur l'émulateur avec `Cannot find native module 'ExpoPushTokenManager'` (visible dans `adb logcat`). Ce module natif d'`expo-notifications` nécessite une configuration Firebase Cloud Messaging (fichier `google-services.json`, généré depuis un projet Firebase) et très probablement un nouveau build EAS — contrairement aux rappels de RDV locaux (déjà fonctionnels), l'envoi de push distant sur Android passe obligatoirement par FCM même via le relais gratuit d'Expo. Toute la chaîne serveur (migration, trigger, RPC `envoyer_notification_push`) est écrite et ne plante pas (comportement best-effort respecté), mais **aucune notification push distante n'a pu être réellement reçue** faute de token enregistrable en l'état. Créer le projet Firebase (gratuit) nécessite un compte Google de l'utilisateur — à faire quand il le souhaitera, avant un nouveau build EAS.

---

## 13. Arborescence de dossiers (validée en Phase 0)

```
barbershop-app/
├── app/                          # Expo Router : chaque fichier = un écran
│   ├── (auth)/                   # Écrans non protégés
│   │   ├── connexion.tsx
│   │   ├── inscription.tsx
│   │   └── _layout.tsx
│   ├── (client)/                 # Espace client (protégé, rôle "client")
│   │   ├── (tabs)/
│   │   │   ├── carte.tsx
│   │   │   ├── recherche.tsx
│   │   │   ├── mes-rdv.tsx
│   │   │   ├── profil.tsx
│   │   │   └── _layout.tsx
│   │   ├── salon/[id].tsx        # Fiche salon (route dynamique)
│   │   ├── reservation/
│   │   │   ├── [salonId]/prestation.tsx
│   │   │   ├── [salonId]/creneau.tsx
│   │   │   └── [salonId]/confirmation.tsx
│   │   └── _layout.tsx
│   ├── (salon)/                  # Espace gérant (protégé, rôle "salon_owner")
│   │   ├── (tabs)/
│   │   │   ├── tableau-de-bord.tsx
│   │   │   ├── agenda.tsx
│   │   │   ├── prestations.tsx
│   │   │   ├── reservations.tsx
│   │   │   └── _layout.tsx
│   │   ├── fiche-salon.tsx
│   │   └── _layout.tsx
│   ├── _layout.tsx               # Layout racine : providers globaux, routage selon rôle/auth
│   └── index.tsx                 # Redirection selon état de connexion
├── components/
│   ├── ui/                       # Boutons, inputs, cards (design system barber)
│   ├── carte/                    # Pins, marqueurs réservable/affiché
│   ├── salon/                    # Card salon, badge "non partenaire"
│   └── reservation/               # Étapes du tunnel de réservation
├── hooks/
│   ├── useAuth.ts                # État d'authentification + rôle
│   ├── useLocation.ts            # Géolocalisation utilisateur
│   ├── useSalonsProches.ts       # Appel à la fonction PostGIS "rayon"
│   └── useReservations.ts
├── services/
│   ├── supabase/
│   │   ├── client.ts             # Initialisation du client Supabase
│   │   ├── salons.ts
│   │   ├── reservations.ts
│   │   ├── prestations.ts
│   │   └── disponibilites.ts
│   ├── overpass/
│   │   └── importSalons.ts       # Import OSM (Overpass API)
│   └── nominatim/
│       └── geocode.ts            # Géocodage d'adresses
├── types/
│   ├── database.types.ts         # Types générés depuis le schéma Supabase
│   ├── salon.ts
│   ├── reservation.ts
│   └── navigation.ts
├── constants/
│   ├── theme.ts                  # Couleurs/typo univers barber
│   └── map.ts                    # Config style de carte
├── config/
│   └── env.ts                    # Lecture typée des variables d'environnement
├── assets/                       # Images, polices, icônes
├── supabase/
│   ├── migrations/                # Migrations SQL
│   └── functions/                 # Fonctions SQL (ex: recherche géospatiale)
├── scripts/                      # Scripts one-off (ex: lancer l'import Overpass en CLI)
├── .env.example
├── .env                          # jamais commité
├── app.json
├── package.json
├── tsconfig.json
└── README.md
```

---

## 14. Dépendances

Aucune de ces dépendances n'a de coût variable ni ne nécessite de carte bancaire.

### Installées

| Dépendance | Rôle |
|---|---|
| `expo` | Framework de base (build, runtime, outillage) |
| `expo-router` | Navigation par fichiers |
| `typescript`, `@types/react` | Typage statique |
| `expo-status-bar`, `expo-constants`, `expo-linking` | Requis par Expo Router |
| `react-native-safe-area-context`, `react-native-screens` | Requis par Expo Router (navigation native) |
| `@supabase/supabase-js` | Client Supabase (auth, base, storage) |
| `react-native-url-polyfill` | Requis par `supabase-js` sur React Native |
| `@react-native-async-storage/async-storage` | Persistance de la session Supabase |
| `zod`, `react-hook-form`, `@hookform/resolvers` | Validation et gestion des formulaires (connexion/inscription) |
| `expo-location` | Géolocalisation de l'utilisateur |
| `@maplibre/maplibre-react-native`, `expo-dev-client` | Carte interactive (OSM, gratuit) — nécessite un build EAS, pas Expo Go |
| `expo-notifications` | Rappels de RDV (notifications locales, pas de push/serveur) |
| `react-native-web`, `react-dom`, `@expo/metro-runtime` | Version web (débogage rapide, secours si Expo Go incompatible) |
| `tsx`, `dotenv`, `eas-cli` (dev) | Scripts (import Overpass) et pilotage EAS en local |
| `jest`, `jest-expo`, `@react-native/jest-preset` (dev) | Tests automatisés (`npm test`) |

### Non utilisées, écartées en cours de route

| Dépendance | Pourquoi finalement pas utilisée |
|---|---|
| `expo-image` | Pas encore de vraies photos de salon (vignettes à initiale pour l'instant) — à réintroduire si `medias/` est exploité. |
| `date-fns` | Les manipulations de date restent simples, couvertes par l'API `Date` native. |

---

## 15. Comptes de test

⚠️ Comptes de développement uniquement, sur le vrai projet Supabase — à supprimer ou changer de mot de passe avant toute mise en production réelle.

| Rôle | Email | Mot de passe |
|---|---|---|
| Client | `client.test@barbershop.app` | `Barbier123test` |
| Salon | `salon.test@barbershop.app` | `Barbier123test` |

Le compte salon gère **"The Barbs Test Salon"** (créé via l'app, statut `reservable`, une prestation "Coupe classique" à 25€, agenda ouvert 7j/7 de 9h à 19h) — utile pour retester le parcours complet (recherche → réservation → confirmation → avis) sans tout reconfigurer.

---

*Fin du document. Ce fichier est mis à jour au fil du projet et sert de référence unique.*
