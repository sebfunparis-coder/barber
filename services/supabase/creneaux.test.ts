import { calculerCreneauxDepuisRegles, type Occupation, type RegleOuverture } from './creneaux';

// Jour de référence pour tous les tests — seule la partie "date" (année/mois/jour)
// compte, `calculerCreneauxDepuisRegles` réécrit toujours les heures dessus.
const JOUR = new Date(2026, 5, 15); // 15 juin 2026 (un lundi)

function heure(h: number, m: number): Date {
  const d = new Date(JOUR);
  d.setHours(h, m, 0, 0);
  return d;
}

// "Maintenant" fixé avant l'ouverture pour que tous les créneaux du jour
// soient dans le futur, sauf tests dédiés à l'exclusion du passé.
const AVANT_OUVERTURE = heure(0, 0);

describe('calculerCreneauxDepuisRegles', () => {
  it('génère un créneau par tranche de 30 min sur 09:00–19:00, sans occupation', () => {
    const regles: RegleOuverture[] = [{ heure_debut: '09:00', heure_fin: '19:00' }];
    const creneaux = calculerCreneauxDepuisRegles(regles, [], JOUR, 30, AVANT_OUVERTURE);

    expect(creneaux).toHaveLength(20); // 10h de créneaux de 30 min
    expect(creneaux[0].debut.getTime()).toBe(heure(9, 0).getTime());
    expect(creneaux[creneaux.length - 1].debut.getTime()).toBe(heure(18, 30).getTime());
  });

  it('exclut les créneaux qui chevauchent un blocage, mais garde ceux qui le touchent juste sans le recouvrir', () => {
    const regles: RegleOuverture[] = [{ heure_debut: '11:00', heure_fin: '14:00' }];
    const occupations: Occupation[] = [{ debut: heure(12, 0), fin: heure(13, 0) }];
    const creneaux = calculerCreneauxDepuisRegles(regles, occupations, JOUR, 30, AVANT_OUVERTURE);

    const debuts = creneaux.map((c) => c.debut.getTime());
    expect(debuts).toContain(heure(11, 30).getTime()); // se termine à 12:00 pile : ne chevauche pas
    expect(debuts).toContain(heure(13, 0).getTime()); // commence à 13:00 pile : ne chevauche pas
    expect(debuts).not.toContain(heure(12, 0).getTime());
    expect(debuts).not.toContain(heure(12, 30).getTime());
  });

  it('exclut les créneaux déjà passés par rapport à "maintenant"', () => {
    const regles: RegleOuverture[] = [{ heure_debut: '09:00', heure_fin: '12:00' }];
    const maintenant = heure(10, 15);
    const creneaux = calculerCreneauxDepuisRegles(regles, [], JOUR, 30, maintenant);

    const debuts = creneaux.map((c) => c.debut.getTime());
    expect(debuts).not.toContain(heure(9, 0).getTime());
    expect(debuts).not.toContain(heure(10, 0).getTime());
    expect(debuts).toContain(heure(10, 30).getTime());
  });

  it('accepte un créneau qui se termine exactement à la fermeture, mais pas un qui la dépasserait', () => {
    const regles: RegleOuverture[] = [{ heure_debut: '09:00', heure_fin: '10:00' }];

    const avecDureeExacte = calculerCreneauxDepuisRegles(regles, [], JOUR, 60, AVANT_OUVERTURE);
    expect(avecDureeExacte).toHaveLength(1);
    expect(avecDureeExacte[0].debut.getTime()).toBe(heure(9, 0).getTime());

    const avecDureeTropLongue = calculerCreneauxDepuisRegles(regles, [], JOUR, 61, AVANT_OUVERTURE);
    expect(avecDureeTropLongue).toHaveLength(0);
  });

  it('gère plusieurs plages dans la même journée sans combler le trou entre elles', () => {
    const regles: RegleOuverture[] = [
      { heure_debut: '09:00', heure_fin: '12:00' },
      { heure_debut: '14:00', heure_fin: '18:00' },
    ];
    const creneaux = calculerCreneauxDepuisRegles(regles, [], JOUR, 60, AVANT_OUVERTURE);
    const debuts = creneaux.map((c) => c.debut.getTime());

    expect(debuts).toContain(heure(11, 0).getTime());
    expect(debuts).not.toContain(heure(12, 0).getTime());
    expect(debuts).not.toContain(heure(13, 0).getTime());
    expect(debuts).toContain(heure(14, 0).getTime());
    expect(debuts).toContain(heure(17, 0).getTime());
  });

  it("renvoie une liste vide s'il n'y a aucune règle d'ouverture ce jour-là", () => {
    expect(calculerCreneauxDepuisRegles([], [], JOUR, 30, AVANT_OUVERTURE)).toEqual([]);
  });
});
