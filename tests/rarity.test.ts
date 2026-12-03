import { describe, expect, it } from 'vitest';
import { DROP_RATES, deriveStats, formatViews, rarityFromViews, rollRarity } from '../src/domain/rarity';

describe('rarity', () => {
  it('maps 60-day page views to tiers at the thresholds', () => {
    expect(rarityFromViews(0)).toBe(0);
    expect(rarityFromViews(899)).toBe(0);
    expect(rarityFromViews(900)).toBe(1);
    expect(rarityFromViews(6000)).toBe(2);
    expect(rarityFromViews(30000)).toBe(3);
    expect(rarityFromViews(120000)).toBe(4);
    expect(rarityFromViews(400000)).toBe(5);
    expect(rarityFromViews(9e9)).toBe(5);
  });

  it('drop rates sum to 100 and the roll covers every tier', () => {
    expect(DROP_RATES.reduce((a, b) => a + b, 0)).toBeCloseTo(100);
    expect(rollRarity(() => 0)).toBe(5);
    expect(rollRarity(() => 0.0019)).toBe(5);
    expect(rollRarity(() => 0.002)).toBe(4);
    expect(rollRarity(() => 0.9999)).toBe(0);
  });

  it('follows the published rates over many rolls', () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const n = 200000, c = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < n; i++) c[rollRarity(rand)]++;
    DROP_RATES.forEach((p, r) => expect(Math.abs((c[r] / n) * 100 - p)).toBeLessThan(0.6));
  });

  it('derives deterministic, bounded stats', () => {
    const a = deriveStats(50000, 600, 123), b = deriveStats(50000, 600, 123);
    expect(a).toEqual(b);
    expect(a.attack).toBeGreaterThan(0);
    expect(deriveStats(1e7, 900, 1).attack).toBeGreaterThan(deriveStats(100, 900, 1).attack);
  });

  it('formats views the French way', () => {
    expect(formatViews(1234567)).toBe('1,2 M');
    expect(formatViews(35400)).toBe('35 k');
    expect(formatViews(950).replace(/\s/g, ' ')).toBe('950');
  });
});

import { cardType } from '../src/domain/cardType';
describe('card types', () => {
  it('reads the type from the Wikidata description', () => {
    expect(cardType('footballeur français', '')).toBe('sport');
    expect(cardType('actrice britannique', '')).toBe('cinema');
    expect(cardType('chanteuse française', '')).toBe('musique');
    expect(cardType('jeu vidéo de plates-formes', '')).toBe('jeux');
    expect(cardType('fromage français au lait de vache', '')).toBe('gastronomie');
    expect(cardType('peintre néerlandais', '')).toBe('arts');
    expect(cardType('commune française du département de la Gironde', '')).toBe('lieu');
    expect(cardType("espèce d'oiseaux", '')).toBe('nature');
    expect(cardType('planète du Système solaire', '')).toBe('science');
    expect(cardType('bataille de la guerre de Cent Ans', '')).toBe('histoire');
    expect(cardType('', 'Jean Dupont, né le 3 mai 1950 à Lyon, est…')).toBe('personne');
    expect(cardType('', 'Le mot désigne…')).toBe('savoir');
  });
});
