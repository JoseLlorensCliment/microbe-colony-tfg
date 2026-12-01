import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BuildingType } from '@prisma/client';
import { elapsedMinutesSince, pendingProduction, upgradeCost } from '../src/services/campFormula';

/* Pruebas de las fórmulas del campamento */

test('el coste de mejora crece un 50% por nivel', () => {
  const base = { baseCostResources: 40, baseCostCoins: 200 };
  assert.deepEqual(upgradeCost(base, 1), { resources: 40, coins: 200 });
  assert.deepEqual(upgradeCost(base, 2), { resources: 60, coins: 300 });
  assert.deepEqual(upgradeCost(base, 3), { resources: 90, coins: 450 });
});

test('el extractor produce por ciclos completos de 10 minutos', () => {
  assert.deepEqual(pendingProduction(BuildingType.BIO_EXTRACTOR, 1, 9.9), { coins: 0, resources: 0, food: 0 });
  assert.deepEqual(pendingProduction(BuildingType.BIO_EXTRACTOR, 1, 25), { coins: 30, resources: 10, food: 0 });
  assert.deepEqual(pendingProduction(BuildingType.BIO_EXTRACTOR, 3, 10), { coins: 45, resources: 15, food: 0 });
});

test('el extractor deja de acumular a las 8 horas', () => {
  const at8h = pendingProduction(BuildingType.BIO_EXTRACTOR, 2, 8 * 60);
  assert.deepEqual(pendingProduction(BuildingType.BIO_EXTRACTOR, 2, 3 * 24 * 60), at8h);
  assert.equal(at8h.coins, 48 * 15 * 2);
});

test('la enfermería produce raciones cada 30 minutos con tope de 16 horas', () => {
  assert.equal(pendingProduction(BuildingType.INFIRMARY, 1, 29).food, 0);
  assert.equal(pendingProduction(BuildingType.INFIRMARY, 2, 60).food, 4);
  assert.equal(pendingProduction(BuildingType.INFIRMARY, 1, 100 * 60).food, 32);
});

test('los edificios de bonificación no producen recursos', () => {
  for (const t of [BuildingType.TRAINING_DOJO, BuildingType.COMMAND_POST]) {
    assert.deepEqual(pendingProduction(t, 10, 1000), { coins: 0, resources: 0, food: 0 });
  }
});

test('el tiempo transcurrido nunca es negativo', () => {
  const now = new Date('2026-01-01T12:00:00Z');
  assert.equal(elapsedMinutesSince(new Date('2026-01-01T11:30:00Z'), now), 30);
  assert.equal(elapsedMinutesSince(new Date('2026-01-01T13:00:00Z'), now), 0);
});
