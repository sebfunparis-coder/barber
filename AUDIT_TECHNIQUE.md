# 🔍 Audit technique — The Barbs

> Revue de code approfondie de toute la codebase (app React Native/Expo, migrations Supabase, site vitrine, outillage), réalisée le 2026-07-27.
> **Aucune modification de code n'a été faite pendant cet audit** — ce document est une liste de tickets à traiter ensuite, dans l'ordre de priorité proposé.
> Chaque ticket indique le fichier concerné, le problème, l'impact concret, et une piste de correction. Rien ici ne remet en cause une décision produit déjà prise (Stripe, hébergement, publication restent hors périmètre).

## Méthode

Lecture ligne par ligne de :
- les 18 migrations SQL (`supabase/migrations/`) et toutes les policies RLS ;
- tous les services (`services/supabase/*.ts`, `services/notifications.ts`, `services/nominatim/`, `services/overpass/`) ;
- tous les écrans de l'app (`app/**/*.tsx`) et les hooks (`hooks/`) ;
- le site vitrine (`site-vitrine/*.html`, `assets/*.js`, `assets/style.css`) ;
- l'outillage (`package.json`, `tsconfig.json`, `app.json`, `eas.json`, `.gitignore`, `.env.example`, l'état git).

**27 tickets** identifiés, classés par priorité. Aucun ne casse quoi que ce soit dans l'existant si corrigé isolément — chaque fiche précise le risque de la correction elle-même.

---

## 🔴 Priorité critique

### T01 — Aucun commit git n'a jamais été fait
**Où :** dépôt racine (`.git` initialisé, `git log` → *"does not have any commits yet"*).
**Problème :** tout le travail effectué depuis le début du projet (des dizaines de phases, migrations, écrans, site vitrine) n'existe qu'en un seul état sur disque, sans aucun historique. Une mauvaise manipulation, un crash disque ou une régression introduite sans s'en rendre compte, et il n'y a **aucun point de retour**.
**Impact :** risque de perte totale de plusieurs semaines de travail, aucune traçabilité des changements.
**Correction proposée :** faire un premier commit complet dès maintenant (`git add` + commit unique "état initial du projet"), puis committer régulièrement à partir de maintenant. Risque de la correction : nul.

### T02 — `rdv_valides_mois_courant` expose le volume d'activité de n'importe quel salon à n'importe qui
**Où :** `supabase/migrations/0016_palier_partenaire.sql:7-20`.
**Problème :** la fonction est `security definer` (contourne RLS), prend un `p_salon_id` arbitraire **sans vérifier que l'appelant est propriétaire de ce salon**, et est accordée (`grant execute`) à `authenticated` **et `anon`**. N'importe quel visiteur, même non connecté, peut appeler `POST /rest/v1/rpc/rdv_valides_mois_courant` avec l'UUID de n'importe quel salon (récupérable via l'annuaire public) et obtenir le nombre exact de RDV honorés ce mois-ci — une donnée d'activité commerciale qui devrait rester privée au salon concerné.
**Impact :** fuite de données métier sensibles (volume d'affaires) pour tous les salons, exploitable à grande échelle (script qui boucle sur tous les salons).
**Correction proposée :** retirer le `grant ... to anon`, et à l'intérieur de la fonction vérifier `exists (select 1 from salons where id = p_salon_id and owner_id = auth.uid())` avant de renvoyer un chiffre (sinon renvoyer `null` ou lever une exception). L'app (`services/supabase/monetisation.ts`) n'a besoin de ce chiffre que pour le salon du propriétaire connecté et pour calculer la commission au moment d'une réservation — un appel authentifié suffit très largement. Risque de la correction : faible, mais **bien vérifier que `calculerCommission` (appelée côté client lors d'une réservation) fonctionne encore** puisqu'elle interroge le salon réservé, pas forcément celui du propriétaire connecté — il faudra probablement séparer en deux fonctions : une version "publique" ne renvoyant qu'un booléen (`palier_atteint`), utilisée pour le calcul de commission, et une version détaillée réservée au propriétaire pour le tableau de bord.

### T03 — `disponibilites` et `blocages` restent lisibles par `anon` sans restriction
**Où :** `supabase/migrations/0009_rls_policies.sql:100-103` et `:119-122` (jamais corrigées par la migration 0018, qui n'a restreint que `salons`/`prestations`).
**Problème :** la migration 0018 a corrigé la fuite `anon` sur `salons`/`prestations` en la restreignant à `authenticated` + vues dédiées, mais **a oublié `disponibilites` et `blocages`**. N'importe qui avec la clé anon publique (embarquée dans l'app et le site) peut dumper l'intégralité de ces deux tables pour tous les salons : les horaires d'ouverture complets, et surtout le champ libre `blocages.motif` que les gérants remplissent eux-mêmes (ex. "congé maladie", motifs personnels) — jamais pensé pour être public.
**Impact :** fuite de données potentiellement personnelles (`motif`), cohérence avec le principe déjà appliqué ailleurs.
**Correction proposée :** `alter policy "disponibilites_select_public" on public.disponibilites to authenticated;` et pareil pour `blocages_select_public`. Vérifié : **le site vitrine n'appelle jamais ces deux tables** (recherché dans tout `site-vitrine/`), donc ce changement est sans risque de casse visible.

### T04 — Aucun moyen pour un client d'annuler son propre rendez-vous
**Où :** absent de `app/(client)/(tabs)/mes-rdv.tsx` (et de tout le reste de l'app).
**Problème :** la base de données et les policies RLS supportent déjà entièrement cette action (`reservations_update_client`, migration 0009, + le trigger `controler_transition_statut_reservation` qui autorise explicitement un client à passer sa réservation à `annulee` tant qu'elle est `en_attente`/`confirmee`), et les CGU du site mentionnent même cette possibilité ("s'engage à... l'annuler dans un délai raisonnable") — mais **aucun bouton n'existe dans l'app** pour déclencher cette transition. Un client qui veut annuler n'a aujourd'hui aucun recours dans l'app.
**Impact :** fonctionnalité cœur manquante, attendue dans n'importe quelle app de réservation, promesse implicite (CGU) non tenue par le produit.
**Correction proposée :** ajouter un bouton "Annuler ce rendez-vous" sur les cartes de `mes-rdv.tsx` pour les statuts `en_attente`/`confirmee`, appelant `mettreAJourStatutReservation(id, 'annulee')` (déjà exposée dans `services/supabase/reservations.ts`) avec une confirmation avant l'action (voir T13). Risque : nul, n'affecte aucun code existant.

### T05 — `agenda.tsx` peut effacer silencieusement les horaires d'un jour sur une simple faute de frappe
**Où :** `app/(salon)/(tabs)/agenda.tsx:75-80` (`enregistrerHeure`) + `services/supabase/disponibilites.ts:20-40` (`definirJourAgenda`).
**Problème :** `definirJourAgenda` fait un **DELETE puis un INSERT**, pas dans une transaction. `enregistrerHeure` valide que les heures sont au format `HH:MM`, mais **ne vérifie jamais que l'heure de fin est après l'heure de début** avant d'appeler `definirJourAgenda`. Si un gérant tape par erreur "19:00" en début et "09:00" en fin : la ligne existante est supprimée, puis l'insertion échoue à cause de la contrainte SQL `disponibilites_horaires_valides` (`heure_fin > heure_debut`) — et comme l'appel n'est entouré d'aucun `try/catch`, l'erreur est silencieuse (aucun message affiché). Résultat : **le salon se retrouve sans aucune règle d'ouverture ce jour-là**, invisible aux réservations, sans que le gérant s'en rende compte (les champs affichent toujours ses valeurs tapées).
**Impact :** perte de créneaux réservables pour un salon réel, sans aucun signal d'erreur — bug silencieux avec un vrai impact business.
**Correction proposée :** (1) valider `heureFin > heureDebut` côté app avant d'appeler le service, avec un message clair ; (2) entourer l'appel d'un `try/catch` qui restaure l'affichage précédent et montre une erreur ; (3) idéalement, faire l'opération delete+insert dans une seule fonction RPC côté base pour la rendre atomique. Risque : faible, correction purement additive (validation + gestion d'erreur).

### T06 — `ajouterUnBlocage` plante silencieusement sur une date mal formée
**Où :** `app/(salon)/(tabs)/agenda.tsx:82-95`.
**Problème :** le champ "Date (AAAA-MM-JJ)" est un simple `TextInput` libre, sans validation de format. `new Date(`${dateBlocage}T00:00:00`).toISOString()` lève une exception (`RangeError: Invalid time value`) si le texte n'est pas une date valide — non interceptée (pas de `try/catch`), ce qui casse silencieusement l'ajout du blocage sans aucun retour à l'utilisateur.
**Impact :** un gérant qui tape une date au mauvais format (très probable sans masque de saisie) ne comprend pas pourquoi "Bloquer cette journée" ne fait rien.
**Correction proposée :** valider le format avec une regex avant de construire la `Date` (même pattern que `FORMAT_HEURE` déjà présent dans le même fichier), afficher un message d'erreur clair si invalide. Risque : nul.

---

## 🟠 Priorité haute

### T07 — Pattern systémique : échecs silencieux sans retour utilisateur côté salon
**Où :** `app/(salon)/(tabs)/prestations.tsx` (`ajouter`, `enregistrerEdition`), `app/(salon)/(tabs)/reservations.tsx` (`changerStatut`), `app/(salon)/fiche-salon.tsx` (`basculerAbonnement`), `app/(client)/(tabs)/profil.tsx` (`reclamer`).
**Problème :** ces fonctions utilisent `try { ... } finally { ... }` **sans bloc `catch`** — si l'appel Supabase échoue (réseau, contrainte SQL, RLS), l'exception remonte silencieusement (le bouton arrête juste de tourner), sans aucun message à l'utilisateur. C'est le même pattern que T05/T06 mais généralisé. À l'inverse, `app/(auth)/connexion.tsx`, `inscription.tsx`, `app/(client)/reservation/[salonId]/confirmation.tsx` et `avis/[reservationId].tsx` font ça très bien (état d'erreur + message affiché) — la cohérence casse ailleurs.
**Impact :** confusion utilisateur généralisée ("j'ai cliqué, rien ne s'est passé") sur les écrans de gestion salon.
**Correction proposée :** ajouter un état d'erreur (`useState<string | null>`) + bloc `catch` affichant un message, sur le modèle déjà existant dans `confirmation.tsx`. Risque : nul, ajout pur.

### T08 — Aucune traduction des erreurs Postgres brutes en français convivial (hors auth)
**Où :** partout où une erreur Supabase peut remonter au-delà de l'auth — en particulier `confirmation.tsx` (double-booking : la contrainte `reservations_pas_de_chevauchement` peut être déclenchée si deux clients réservent le même créneau en même temps).
**Problème :** `connexion.tsx`/`inscription.tsx` ont une fonction `traduireErreur()` qui transforme les messages Postgres/Supabase en phrases françaises compréhensibles. Ce pattern n'existe nulle part ailleurs. Si la contrainte anti-double-booking se déclenche (cas réel et probable une fois l'app utilisée par plusieurs clients), le client verrait un message technique du type *"new row for relation reservations violates exclusion constraint..."*.
**Impact :** mauvaise expérience sur un cas d'erreur pourtant déjà anticipé et protégé côté base — la protection technique existe, mais son message n'est pas présentable.
**Correction proposée :** ajouter une fonction de traduction similaire dans `confirmation.tsx`, avec au minimum un cas dédié pour "ce créneau vient d'être pris, merci d'en choisir un autre". Risque : nul.

### T09 — `envoyer_notification_push` et les fonctions déclencheurs n'ont pas de `REVOKE EXECUTE` explicite
**Où :** `supabase/migrations/0017_notifications_push.sql:14-33` (`envoyer_notification_push`), `:36-55` et `:62-92` (les deux fonctions `notifier_*`).
**Problème :** ces fonctions sont `security definer` sans qu'aucun `grant`/`revoke` explicite ne soit posé dessus. Sur un projet Supabase standard, les privilèges par défaut (`ALTER DEFAULT PRIVILEGES ... REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC`) empêchent normalement `anon`/`authenticated` de les appeler directement — mais ça repose sur une configuration implicite du projet, jamais vérifiée ni durcie explicitement dans les migrations elles-mêmes. Si cette hypothèse s'avère fausse (ancien projet, changement de config Supabase), `envoyer_notification_push` deviendrait appelable par n'importe qui avec la clé anon, permettant d'envoyer une notification push arbitraire (titre + corps libres) à **n'importe quel utilisateur** de la plateforme en connaissant/devinant son `profile_id`.
**Impact :** vecteur de spam/spoofing de notification si l'hypothèse de configuration par défaut ne tient pas — coût de la correction très faible pour une vraie protection en profondeur.
**Correction proposée :** ajouter explicitement `revoke execute on function public.envoyer_notification_push(uuid, text, text) from public, anon, authenticated;` (et pareil pour les deux fonctions `notifier_*`, qui ne sont censées être appelées que par les triggers). Risque : nul si les triggers restent `security definer` (ils continueront de fonctionner, le revoke ne bloque que l'appel direct via l'API REST).

### T10 — `salons_dans_rayon` conserve un droit d'exécution `anon` obsolète et expose `adresse` directement
**Où :** `supabase/migrations/0014_logo_recherche.sql:47-48` (dernière version de la fonction).
**Problème :** depuis la migration 0018, `anon` n'a plus accès direct à la table `salons` — mais cette fonction `security invoker` reste accordée à `anon` (`grant execute ... to anon, authenticated`) et sélectionne directement la colonne `adresse` (sensible). Concrètement l'appel échouerait aujourd'hui pour `anon` (RLS filtre tout), donc ce n'est pas exploitable *en l'état* — mais c'est une permission fantôme, trompeuse, qui pourrait redevenir dangereuse au moindre changement futur de policy sur `salons` (le jour où quelqu'un rouvre `salons_select_public` à `anon` pour une autre raison, cette fonction se remet immédiatement à fuiter les adresses).
**Impact :** dette de sécurité silencieuse — rien d'exploitable aujourd'hui, mais un piège pour l'avenir.
**Correction proposée :** `revoke execute on function public.salons_dans_rayon(...) from anon;` — le site vitrine n'utilise pas cette fonction (il passe par les vues dédiées `salons_annuaire_public`), donc aucune casse à prévoir. Si un jour la recherche géospatiale doit être ouverte au site vitrine, créer une fonction dédiée qui ne renvoie pas `adresse`.

---

## 🟡 Priorité moyenne

### T11 — La recherche client ne porte que sur les 60 salons les plus proches
**Où :** `app/(client)/(tabs)/recherche.tsx:34-53` + `supabase/migrations/0012_limite_recherche_salons.sql`.
**Problème :** `salons_dans_rayon` limite ses résultats à 60 lignes (triées par distance) pour des raisons de performance — un choix pertinent pour la carte, mais la recherche par nom (`recherche.tsx`) filtre **ensuite, côté client, uniquement parmi ces 60 résultats déjà tronqués**. Un salon existant mais situé au-delà des 60 plus proches (zone dense) ne remontera jamais dans la recherche, même en tapant son nom exact.
**Impact :** la recherche par nom peut sembler "cassée" ("aucun résultat") pour un salon qui existe pourtant bien.
**Correction proposée :** ajouter une fonction de recherche dédiée côté base (`select ... where nom ilike '%...%'`, sans la limite de distance) utilisée quand le champ recherche n'est pas vide, en complément de la recherche géospatiale par défaut. Risque : modéré (nouvelle fonction SQL + branchement) mais isolé, ne touche pas l'existant.

### T12 — Aucune restriction sur les transitions de statut autorisées à un salon (risque de collusion théorique)
**Où :** `supabase/migrations/0007_reservations.sql:80-108` (`controler_transition_statut_reservation`).
**Problème :** pour un salon propriétaire, la fonction autorise **n'importe quelle transition** vers `confirmee`/`refusee`/`terminee`/`annulee`, sans vérifier le statut de départ (`old.statut`). Un salon pourrait par exemple repasser une réservation `annulee` à `terminee`. Combiné à un compte client complice, ce n'est pas totalement anodin : ça pourrait en théorie être utilisé pour gonfler artificiellement le compteur "RDV validés ce mois" (palier partenaire, -50 % commission) ou le programme de fidélité du client complice.
**Impact :** faible en pratique (nécessite une vraie collusion entre deux comptes), mais c'est un garde-fou métier qui manque alors que le reste du fichier est très soigné sur ce point (immutabilité des champs, contrôle des transitions côté client).
**Correction proposée :** restreindre les transitions valides selon l'état de départ, ex. `terminee`/`refusee`/`annulee` → aucune transition possible ensuite (états terminaux), `en_attente` → `confirmee`/`refusee`, `confirmee` → `terminee`/`annulee`. Risque : modéré, à valider avec les flux existants (le bouton "Marquer comme terminé" ne part que de `confirmee`, donc compatible).

### T13 — Aucune confirmation avant des actions irréversibles
**Où :** `app/(salon)/(tabs)/prestations.tsx:85-88` (`retirerPrestation`), `app/(client)/(tabs)/profil.tsx:36-44` (`reclamer`).
**Problème :** ces actions se déclenchent en un seul tap, sans "Êtes-vous sûr ?". Pour la réclamation d'une récompense de fidélité c'est particulièrement grave : le trigger `proteger_champs_immuables_recompense` (migration 0015) **interdit explicitement de redevenir non-réclamée** — un tap accidentel fait perdre définitivement l'accès au suivi de cette récompense pour le client, sans recours.
**Impact :** perte de données/avantages accidentelle et irréversible, sur une fonctionnalité orientée client (fidélité).
**Correction proposée :** ajouter une confirmation (`Alert.alert` en React Native) avant ces deux actions. Risque : nul.

### T14 — Fichiers Storage orphelins jamais nettoyés
**Où :** `services/supabase/storage.ts:28-36` (`mettreAJourLogoSalon`) et `:64-74` (`supprimerPhotoSalon`).
**Problème :** (1) le chemin du logo inclut l'extension du fichier (`{salonId}/logo.{extension}`) — si un gérant change son logo d'un `.png` vers un `.jpg`, l'ancien fichier n'est jamais supprimé, juste abandonné dans le bucket. (2) `supprimerPhotoSalon` supprime d'abord la ligne en base, puis tente `supabase.storage.from(BUCKET).remove([chemin])` **sans jamais vérifier ni logger l'erreur** — si la suppression physique échoue, la photo disparaît de l'app mais le fichier reste dans le bucket indéfiniment.
**Impact :** accumulation silencieuse de fichiers orphelins dans le Storage (facturation au volume à terme, même si le tier gratuit est généreux).
**Correction proposée :** normaliser le chemin du logo indépendamment de l'extension (toujours `logo` sans suffixe, ou toujours convertir en un format fixe avant upload) ; vérifier/logger l'erreur de `storage.remove()`. Risque : faible, mais à tester avec un vrai changement de logo pour confirmer que rien ne casse l'affichage existant.

### T15 — `chargerProfil` (useAuth) avale silencieusement les erreurs réseau
**Où :** `hooks/useAuth.tsx:26-30`.
**Problème :** `const { data } = await supabase.from('profiles').select('*')...` — l'`error` retourné par Supabase n'est jamais lu. Si cette requête échoue (coupure réseau pile au moment de la connexion), `profile` reste `null` indéfiniment, sans retry ni état d'erreur exposé. Comme tout le routage protégé (`app/_layout.tsx`) dépend de `profile?.role` pour rediriger vers le bon espace, l'utilisateur peut rester bloqué sur un écran de chargement (ou renvoyé à l'auth) sans comprendre pourquoi, après une coupure réseau pourtant très ponctuelle.
**Impact :** blocage potentiel au login sur un simple aléa réseau, avec aucun message ni moyen de réessayer autrement qu'en tuant l'app.
**Correction proposée :** vérifier l'`error`, exposer un état d'erreur récupérable dans le contexte `useAuth`, permettre un nouvel essai. Risque : faible, mais à tester soigneusement (chemin critique de toute l'app).

### T16 — Incohérence app/site : avatar par défaut toujours une initiale/chiffre dans l'app
**Où :** `components/salon/SalonCard.tsx:26-38`, `app/(client)/salon/[id].tsx:52-58`, `app/(salon)/fiche-salon.tsx:144-152`.
**Problème :** le site vitrine affiche désormais une vraie photo de salon aléatoire (mais stable par salon) en l'absence de logo — corrigé cette session suite à un retour direct. **Le même correctif n'a jamais été répliqué dans l'app**, qui affiche encore l'initiale (parfois un chiffre, pour les salons OSM dont le nom commence par un numéro) sur la carte, la recherche et la fiche salon.
**Impact :** incohérence visuelle entre le site vitrine et l'app pour la même donnée, l'app garde le défaut jugé peu satisfaisant sur le site.
**Correction proposée :** créer un petit utilitaire partagé (`utils/photoPlaceholder.ts`, même logique de hash stable que sur le site) réutilisé par `SalonCard`, la fiche salon client et la fiche salon gérant. Nécessite d'embarquer quelques photos génériques dans `assets/` (déjà disponibles dans `site-vitrine/assets/photos/`). Risque : faible, purement visuel.

### T17 — Icône de l'application encore celle du template Expo par défaut
**Où :** `app.json:8` (`icon`), `android.adaptiveIcon`, `assets/icon.png`, `assets/splash-icon.png`.
**Problème :** l'icône affichée sur l'écran d'accueil du téléphone, le splash screen et le favicon web utilisent toujours l'icône générique bleue du template Expo (jamais personnalisée), alors que le vrai logo "The Barbs" existe déjà (`assets/logo-embleme.png`, ajouté cette session pour le header de l'app).
**Impact :** manque de professionnalisme sur le premier point de contact visuel de l'app (icône du téléphone), alors que le reste de l'identité visuelle est maintenant cohérent partout.
**Correction proposée :** générer les variantes d'icône (icon.png, adaptive icon Android, favicon) à partir du logo, remplacer les fichiers, nécessite un nouveau build EAS pour voir l'icône changer sur l'écran d'accueil (les icônes sont compilées dans le binaire natif, pas rechargeables à chaud). Risque : nul niveau code, mais implique un nouveau build.

---

## 🟢 Priorité basse (qualité, hygiène, dette technique)

### T18 — `components/ui/EcranProvisoire.tsx` est du code mort
**Où :** `components/ui/EcranProvisoire.tsx`.
**Problème :** ce composant n'est plus importé nulle part (vérifié par recherche globale) depuis que tous les écrans placeholder ont reçu du vrai contenu (Phase 5/6). Il ne fait que traîner dans le repo.
**Correction proposée :** supprimer le fichier. Risque : nul (confirmé aucune référence).

### T19 — `@types/jest` manquant → `tsc --noEmit` échoue sur les fichiers de test
**Où :** `package.json` devDependencies, affecte `utils/distance.test.ts` et `services/supabase/creneaux.test.ts`.
**Problème :** les tests s'exécutent très bien via `npm test` (jest-expo fournit son propre environnement), mais `npx tsc --noEmit` lève des dizaines d'erreurs `Cannot find name 'describe'/'it'/'expect'` sur les fichiers `.test.ts`, faute du typage Jest. Aucun impact runtime, mais pollue la vérification TypeScript et l'expérience IDE.
**Correction proposée :** `npx expo install @types/jest --dev`. Risque : nul.

### T20 — Constante `RAYON_KM` dupliquée
**Où :** `app/(client)/(tabs)/recherche.tsx:11` (`const RAYON_KM = 5`) vs `hooks/useSalonsProches.ts:7` (`export const RAYON_KM = 5`).
**Problème :** même valeur définie à deux endroits différents — si l'une change sans l'autre, le rayon de recherche affiché sur la carte et celui de l'écran "Recherche" divergeraient silencieusement.
**Correction proposée :** importer la constante exportée de `useSalonsProches.ts` dans `recherche.tsx` au lieu de la redéfinir. Risque : nul.

### T21 — Commentaire obsolète dans `services/nominatim/geocode.ts`
**Où :** `services/nominatim/geocode.ts:1-4`.
**Problème :** le commentaire affirme que ce module "n'est appelé qu'une seule fois par exécution du script d'import" — c'est devenu faux depuis que `app/(salon)/fiche-salon.tsx` l'appelle aussi à chaque modification d'adresse par un gérant. Le risque réel reste faible (peu de gérants modifient leur adresse en boucle), mais le commentaire induit en erreur sur les contraintes réelles du module.
**Correction proposée :** mettre à jour le commentaire pour refléter les deux points d'appel réels. Risque : nul (changement de commentaire uniquement).

### T22 — Message de succès/erreur toujours en couleur "or" dans `fiche-salon.tsx`
**Où :** `app/(salon)/fiche-salon.tsx:352` (style `message`).
**Problème :** le même style (couleur or) est utilisé pour afficher aussi bien "Fiche enregistrée." (succès) que "Échec de l'envoi du logo." (erreur) — alors que d'autres écrans de l'app (ex. `confirmation.tsx`) utilisent une couleur dédiée (`#e28a7d`) pour les messages d'erreur.
**Correction proposée :** distinguer les deux avec une couleur d'erreur cohérente avec le reste de l'app. Risque : nul, changement de style pur.

### T23 — Types Supabase maintenus à la main
**Où :** `types/database.types.ts` (déjà documenté comme dette assumée dans le fichier lui-même).
**Problème :** les types ne sont pas régénérés automatiquement depuis le vrai schéma — un risque de dérive silencieuse si une migration future modifie une colonne sans que quelqu'un pense à mettre à jour ce fichier à la main.
**Correction proposée :** relier le CLI Supabase au projet (`npx supabase link`) puis régénérer via `npx supabase gen types typescript`, et envisager d'ajouter ça aux scripts npm pour que ce soit facile à refaire après chaque migration. Risque : nul, mais nécessite les identifiants du projet Supabase.

### T24 — Prestation "supprimée" reste invisible pour son propre gérant
**Où :** `services/supabase/prestations.ts:4-13` (`listerPrestationsDuSalon` filtre `actif = true`), utilisée aussi bien côté client que côté gérant dans `app/(salon)/(tabs)/prestations.tsx`.
**Problème :** la désactivation (plutôt que suppression) est une bonne pratique pour préserver l'historique des réservations passées — mais comme le gérant utilise la **même** fonction de liste que le client, il n'a aucun moyen de voir ni de réactiver une prestation désactivée par erreur. Du point de vue du gérant, "Supprimer" est donc fonctionnellement irréversible dans l'UI, même si la donnée existe toujours en base.
**Correction proposée :** exposer une liste séparée pour le gérant (incluant les prestations `actif = false`, avec un bouton "Réactiver"). Risque : faible, nouvelle fonctionnalité additive.

### T25 — Palier partenaire et fidélité : aucun test automatisé
**Où :** `supabase/migrations/0015_fidelite.sql`, `0016_palier_partenaire.sql` — seule la logique pure de `creneaux.ts` a des tests (`services/supabase/creneaux.test.ts`).
**Problème :** la logique d'attribution de récompense (tous les 20 RDV) et de palier partenaire (40 RDV/mois) est entièrement côté SQL (triggers, fonctions) — aucun test automatisé ne la couvre, seule une vérification manuelle en base a été faite. Une régression future dans une migration pourrait casser ce calcul sans qu'aucun test ne l'attrape.
**Correction proposée :** si l'équipe a accès à un environnement Supabase de test dédié, ajouter des tests d'intégration SQL (ex. via `pgTAP` ou un script Node qui insère des données de test et vérifie le résultat). Risque : nul, ajout pur ; nécessite un peu d'outillage supplémentaire.

### T26 — Pas de multi-employé / choix du coiffeur dans le tunnel de réservation
**Où :** absent du tunnel de réservation (`app/(client)/reservation/[salonId]/`).
**Problème :** un salon avec plusieurs coiffeurs ne peut pas gérer des agendas séparés par employé — toutes les disponibilités sont au niveau du salon entier. Ce n'est pas un bug, mais une limite d'architecture déjà identifiée en interne comme un chantier plus lourd, non promis à ce stade.
**Correction proposée :** aucune action requise maintenant — noté ici pour mémoire, à threater comme une évolution produit à part si le besoin se confirme (pas un ticket de correction).

### T27 — `README.md` à revérifier après ce lot de fonctionnalités
**Où :** `README.md` (racine).
**Problème :** non relu en détail pendant cet audit (le focus a été mis sur GUIDE_PROJET.md, qui est déjà à jour) — à vérifier que les instructions d'installation/lancement n'ont pas divergé depuis (ex. mention des nouvelles dépendances de test `jest`/`jest-expo`).
**Correction proposée :** relecture rapide de `README.md` en parallèle du traitement des autres tickets. Risque : nul.

---

## Récapitulatif

| # | Titre | Priorité | Risque de la correction |
|---|-------|----------|--------------------------|
| T01 | Aucun commit git | 🔴 Critique | Nul |
| T02 | `rdv_valides_mois_courant` fuit à tout le monde | 🔴 Critique | Faible (bien tester `calculerCommission`) |
| T03 | `disponibilites`/`blocages` ouverts à `anon` | 🔴 Critique | Nul |
| T04 | Pas d'annulation de RDV côté client | 🔴 Critique | Nul (ajout pur) |
| T05 | Agenda : effacement silencieux d'un jour | 🔴 Critique | Faible |
| T06 | Agenda : crash silencieux sur date invalide | 🔴 Critique | Nul |
| T07 | Échecs silencieux généralisés (salon) | 🟠 Haute | Nul |
| T08 | Pas de traduction d'erreurs hors auth | 🟠 Haute | Nul |
| T09 | `envoyer_notification_push` sans REVOKE explicite | 🟠 Haute | Nul |
| T10 | `salons_dans_rayon` grant `anon` obsolète | 🟠 Haute | Nul |
| T11 | Recherche limitée aux 60 salons proches | 🟡 Moyenne | Modéré |
| T12 | Transitions de statut salon non restreintes | 🟡 Moyenne | Modéré |
| T13 | Pas de confirmation avant actions irréversibles | 🟡 Moyenne | Nul |
| T14 | Fichiers Storage orphelins | 🟡 Moyenne | Faible |
| T15 | `chargerProfil` avale les erreurs réseau | 🟡 Moyenne | Faible |
| T16 | Avatar initiale/chiffre encore dans l'app | 🟡 Moyenne | Faible |
| T17 | Icône app par défaut (jamais changée) | 🟡 Moyenne | Nul (build requis) |
| T18 | `EcranProvisoire.tsx` mort | 🟢 Basse | Nul |
| T19 | `@types/jest` manquant | 🟢 Basse | Nul |
| T20 | `RAYON_KM` dupliqué | 🟢 Basse | Nul |
| T21 | Commentaire obsolète (geocode.ts) | 🟢 Basse | Nul |
| T22 | Message succès/erreur même couleur | 🟢 Basse | Nul |
| T23 | Types Supabase maintenus à la main | 🟢 Basse | Nul |
| T24 | Prestation désactivée invisible au gérant | 🟢 Basse | Faible |
| T25 | Fidélité/palier : aucun test automatisé | 🟢 Basse | Nul |
| T26 | Pas de multi-employé (architecture) | 🟢 Info | — |
| T27 | README à revérifier | 🟢 Basse | Nul |

## Ce qui est déjà bien fait (à ne pas casser)

- **Aucune faille XSS trouvée** dans le site vitrine : chaque insertion de données dynamiques dans le HTML passe par l'échappement `echapper()`, y compris les champs libres (description, commentaires d'avis).
- **Anti double-booking réel** au niveau base de données (contrainte d'exclusion PostgreSQL), pas seulement côté app.
- **Immutabilité des champs sensibles** des réservations et avis, bien protégée par triggers, avec de bons commentaires expliquant le raisonnement.
- **`.env` correctement ignoré**, aucune clé secrète trouvée committée ou en dur dans le code.
- **Gestion d'erreur exemplaire** sur les écrans d'authentification et le tunnel de réservation — le pattern à répliquer partout ailleurs (voir T07/T08).
