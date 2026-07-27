import { Platform } from 'react-native';

// Identité visuelle "The Barbs" : fond encre constant, accent or, et un rappel
// discret des couleurs de l'enseigne de barbier (rouge/blanc/bleu) réservé aux
// petites touches (séparateurs, puces) — jamais en fond plein.
export const couleurs = {
  encre: '#120f0c',
  encreDoux: '#1c1712',
  ligneEncre: 'rgba(245, 241, 232, 0.14)',

  papier: '#f5f1e8',
  ligneClaire: 'rgba(18, 15, 12, 0.12)',

  or: '#c9a24b',
  cuivre: '#b4863f',
  poleRouge: '#9c332b',
  poleBleu: '#2f4b63',

  texteSurEncre: '#f5f1e8',
  texteMuteSurEncre: '#a89d8a',
  texteSurPapier: '#1c1712',
  texteMuteSurPapier: '#6b6255',

  succes: '#4c7a52',
  erreur: '#b3382c',
} as const;

export const rayons = {
  petit: 4,
  moyen: 10,
  grand: 18,
  pilule: 999,
} as const;

export const espacements = {
  xs: 4,
  s: 8,
  m: 16,
  l: 24,
  xl: 32,
  xxl: 48,
} as const;

export const typographie = {
  serif: Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' }),
  sans: Platform.select({ ios: 'System', android: 'sans-serif', default: 'sans-serif' }),
} as const;
