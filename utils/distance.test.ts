import { distanceApproxKm } from './distance';

describe('distanceApproxKm', () => {
  it('retourne 0 pour deux points identiques', () => {
    expect(distanceApproxKm(48.8566, 2.3522, 48.8566, 2.3522)).toBeCloseTo(0, 6);
  });

  it('calcule une distance connue (Paris - Lyon ≈ 392 km à vol d\'oiseau)', () => {
    const distance = distanceApproxKm(48.8566, 2.3522, 45.764, 4.8357);
    expect(distance).toBeGreaterThan(380);
    expect(distance).toBeLessThan(400);
  });

  it('est symétrique (A→B == B→A)', () => {
    const aVersB = distanceApproxKm(48.8566, 2.3522, 45.764, 4.8357);
    const bVersA = distanceApproxKm(45.764, 4.8357, 48.8566, 2.3522);
    expect(aVersB).toBeCloseTo(bVersA, 9);
  });

  it('un petit déplacement (~500 m) reste sous le seuil utilisé pour ignorer les micro-recentrages', () => {
    // ~0.0045° de latitude ≈ 500 m
    const distance = distanceApproxKm(48.8566, 2.3522, 48.861, 2.3522);
    expect(distance).toBeLessThan(0.6);
    expect(distance).toBeGreaterThan(0.4);
  });
});
