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

## 🟢 Priorité basse (qualité, hygiène, dette technique)

### T23 — Types Supabase maintenus à la main
**Où :** `types/database.types.ts` (déjà documenté comme dette assumée dans le fichier lui-même).
**Problème :** les types ne sont pas régénérés automatiquement depuis le vrai schéma — un risque de dérive silencieuse si une migration future modifie une colonne sans que quelqu'un pense à mettre à jour ce fichier à la main.
**Correction proposée :** relier le CLI Supabase au projet (`npx supabase link`) puis régénérer via `npx supabase gen types typescript`, et envisager d'ajouter ça aux scripts npm pour que ce soit facile à refaire après chaque migration. Risque : nul, mais nécessite les identifiants du projet Supabase.

---

## Récapitulatif

| # | Titre | Priorité | Risque de la correction |
|---|-------|----------|--------------------------|
| T23 | Types Supabase maintenus à la main | 🟢 Basse | Nul |

## Ce qui est déjà bien fait (à ne pas casser)

- **Aucune faille XSS trouvée** dans le site vitrine : chaque insertion de données dynamiques dans le HTML passe par l'échappement `echapper()`, y compris les champs libres (description, commentaires d'avis).
- **Anti double-booking réel** au niveau base de données (contrainte d'exclusion PostgreSQL), pas seulement côté app.
- **Immutabilité des champs sensibles** des réservations et avis, bien protégée par triggers, avec de bons commentaires expliquant le raisonnement.
- **`.env` correctement ignoré**, aucune clé secrète trouvée committée ou en dur dans le code.
- **Gestion d'erreur exemplaire** sur les écrans d'authentification et le tunnel de réservation — le pattern à répliquer partout ailleurs (voir T07/T08).
