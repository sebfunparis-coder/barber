import { supabase } from './client';

/** JS Date.getDay() : 0=dimanche...6=samedi. Notre schéma : 0=lundi...6=dimanche. */
function jourSemaineDB(date: Date): number {
  return (date.getDay() + 6) % 7;
}

function debutDeJournee(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function finDeJournee(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

function chevauche(debutA: Date, finA: Date, debutB: Date, finB: Date): boolean {
  return debutA < finB && finA > debutB;
}

export type CreneauCalcule = { debut: Date; label: string };
export type RegleOuverture = { heure_debut: string; heure_fin: string };
export type Occupation = { debut: Date; fin: Date };

/**
 * Cœur pur du calcul de créneaux (aucun accès réseau) : à partir des règles
 * d'ouverture d'un jour donné et des occupations déjà connues (blocages +
 * réservations actives fusionnés), génère tous les créneaux de la durée
 * demandée qui sont à la fois dans le futur et libres. Séparée de
 * `calculerCreneauxDisponibles` (qui s'occupe de la partie Supabase)
 * uniquement pour rester testable sans base de données.
 */
export function calculerCreneauxDepuisRegles(
  regles: RegleOuverture[],
  occupations: Occupation[],
  date: Date,
  dureeMinutes: number,
  maintenant: Date = new Date()
): CreneauCalcule[] {
  const creneaux: CreneauCalcule[] = [];

  for (const regle of regles) {
    const [heureDebutH, heureDebutM] = regle.heure_debut.split(':').map(Number);
    const [heureFinH, heureFinM] = regle.heure_fin.split(':').map(Number);

    const ouverture = new Date(date);
    ouverture.setHours(heureDebutH, heureDebutM, 0, 0);
    const fermeture = new Date(date);
    fermeture.setHours(heureFinH, heureFinM, 0, 0);

    let curseur = new Date(ouverture);
    while (curseur.getTime() + dureeMinutes * 60_000 <= fermeture.getTime()) {
      const finCreneau = new Date(curseur.getTime() + dureeMinutes * 60_000);

      const disponible =
        curseur > maintenant && !occupations.some((o) => chevauche(curseur, finCreneau, o.debut, o.fin));

      if (disponible) {
        creneaux.push({
          debut: new Date(curseur),
          label: curseur.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
        });
      }

      curseur = new Date(curseur.getTime() + dureeMinutes * 60_000);
    }
  }

  return creneaux;
}

/**
 * Calcule les créneaux réellement disponibles pour un salon, une date et une
 * durée de prestation données : à partir des règles d'ouverture
 * (disponibilites) de ce jour de la semaine, moins les blocages ponctuels et
 * les réservations déjà actives (en_attente/confirmee) qui se chevauchent.
 */
export async function calculerCreneauxDisponibles(
  salonId: string,
  date: Date,
  dureeMinutes: number
): Promise<CreneauCalcule[]> {
  const jour = jourSemaineDB(date);
  const debutJournee = debutDeJournee(date);
  const finJournee = finDeJournee(date);

  const [{ data: disponibilites, error: erreurDispo }, { data: blocages, error: erreurBlocages }, { data: reservations, error: erreurReservations }] =
    await Promise.all([
      supabase.from('disponibilites').select('heure_debut, heure_fin').eq('salon_id', salonId).eq('jour_semaine', jour),
      supabase
        .from('blocages')
        .select('debut, fin')
        .eq('salon_id', salonId)
        .lt('debut', finJournee.toISOString())
        .gt('fin', debutJournee.toISOString()),
      supabase
        .from('reservations')
        .select('debut, fin')
        .eq('salon_id', salonId)
        .in('statut', ['en_attente', 'confirmee'])
        .lt('debut', finJournee.toISOString())
        .gt('fin', debutJournee.toISOString()),
    ]);

  if (erreurDispo) throw erreurDispo;
  if (erreurBlocages) throw erreurBlocages;
  if (erreurReservations) throw erreurReservations;

  const occupations = [
    ...(blocages ?? []).map((b) => ({ debut: new Date(b.debut), fin: new Date(b.fin) })),
    ...(reservations ?? []).map((r) => ({ debut: new Date(r.debut), fin: new Date(r.fin) })),
  ];

  return calculerCreneauxDepuisRegles(disponibilites ?? [], occupations, date, dureeMinutes);
}
