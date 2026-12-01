import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rarity } from '@prisma/client';
import { GachaService } from '../src/services/gachaService';

/* Pruebas del RNG ponderado del gacha con soft pity y hard pity */

const catalog = [
  { id: 'c', rarity: Rarity.COMMON, weight: 600 },
  { id: 'r', rarity: Rarity.RARE, weight: 300 },
  { id: 'e', rarity: Rarity.EPIC, weight: 90 },
  { id: 'l', rarity: Rarity.LEGENDARY, weight: 10 }
];
const pick = (pity: number, rng: () => number) => GachaService.selectWeightedRandomItem(catalog, pity, rng);

/** Generador pseudoaleatorio determinista (mulberry32) para que las estadísticas sean reproducibles */
function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function legendaryRate(pity: number, n = 20_000) {
  const rng = mulberry32(1234);
  let hits = 0;
  for (let i = 0; i < n; i++) if (pick(pity, rng).rarity === Rarity.LEGENDARY) hits++;
  return hits / n;
}

test('la selección respeta los tramos de peso acumulado', () => {
  assert.equal(pick(0, () => 0).id, 'c');
  assert.equal(pick(0, () => 0.59).id, 'c');
  assert.equal(pick(0, () => 0.61).id, 'r');
  assert.equal(pick(0, () => 0.95).id, 'e');
  assert.equal(pick(0, () => 0.995).id, 'l');
  assert.equal(pick(0, () => 0.9999999).id, 'l');
});

test('sin pity la probabilidad de legendario se aproxima a su peso (1%)', () => {
  const rate = legendaryRate(0);
  assert.ok(rate > 0.006 && rate < 0.014, `tasa observada ${rate}`);
});

test('el soft pity aumenta progresivamente la probabilidad de legendario', () => {
  const soft = GachaService.SOFT_PITY_THRESHOLD;
  const before = legendaryRate(soft - 1);
  const start = legendaryRate(soft);
  const later = legendaryRate(soft + 10);
  assert.ok(start > before, `${start} > ${before}`);
  assert.ok(later > start, `${later} > ${start}`);
});

test('el hard pity garantiza un legendario', () => {
  const hard = GachaService.HARD_PITY_THRESHOLD;
  for (const r of [0, 0.3, 0.999]) {
    assert.equal(pick(hard - 1, () => r).rarity, Rarity.LEGENDARY);
  }
});

test('sin legendarios en el catálogo el hard pity no rompe la tirada', () => {
  const noLegend = catalog.filter((c) => c.rarity !== Rarity.LEGENDARY);
  const item = GachaService.selectWeightedRandomItem(noLegend, 100, () => 0.5);
  assert.ok(noLegend.some((c) => c.id === item.id));
});
