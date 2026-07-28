// Tant qu'un salon n'a pas mis en ligne son propre logo, on affiche une vraie
// photo de salon plutôt qu'une initiale (qui peut être un chiffre pour les
// salons importés d'OpenStreetMap dont le nom commence par un numéro) — même
// logique que sur le site vitrine (site-vitrine/salons.html), pour rester
// cohérent entre l'app et le site. Le choix est stable par salon (basé sur
// son id), pas re-tiré au hasard à chaque rendu.
// `require` doit rester statique (contrainte Metro) : impossible de construire
// le chemin dynamiquement, d'où ce tableau explicite.
const PHOTOS = [
  require('../assets/photos/barbershop-1.jpg'),
  require('../assets/photos/barbershop-2.jpg'),
  require('../assets/photos/barbershop-3.jpg'),
  require('../assets/photos/barbershop-4.jpg'),
  require('../assets/photos/barbershop-5.jpg'),
  require('../assets/photos/barbershop-6.jpg'),
  require('../assets/photos/barbershop-7.jpg'),
  require('../assets/photos/barbershop-8.jpg'),
];

export function photoPlaceholder(id: string) {
  const somme = Array.from(id).reduce((acc, car) => acc + car.charCodeAt(0), 0);
  return PHOTOS[somme % PHOTOS.length];
}
