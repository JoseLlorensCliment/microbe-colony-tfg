import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cycleDay, DAILY_REWARDS, dailyStatus, dayKey, daysBetween } from '../src/services/dailyReward';
import { OnboardingFacts, onboardingStatus } from '../src/services/onboarding';

/* Pruebas de la recompensa diaria con racha y de los "Primeros pasos" */

const at = (iso: string) => new Date(iso);

test('el día se cuenta en la hora de España, no en UTC', () => {
  // 23:30 UTC del 1 de julio ya es día 2 en Madrid (UTC+2 en verano)
  assert.equal(dayKey(at('2026-07-01T23:30:00Z')), '2026-07-02');
  // 22:30 UTC del 15 de enero sigue siendo día 15 en Madrid (UTC+1 en invierno)
  assert.equal(dayKey(at('2026-01-15T22:30:00Z')), '2026-01-15');
  assert.equal(dayKey(at('2026-01-15T23:30:00Z')), '2026-01-16');
});

test('daysBetween cuenta días naturales, también al cambiar de mes y de año', () => {
  assert.equal(daysBetween('2026-01-31', '2026-02-01'), 1);
  assert.equal(daysBetween('2025-12-31', '2026-01-01'), 1);
  assert.equal(daysBetween('2026-03-01', '2026-03-01'), 0);
  assert.equal(daysBetween('2026-03-01', '2026-03-04'), 3);
});

test('el ciclo dura 7 días, el día 7 da un sobre y después vuelve a empezar', () => {
  assert.equal(DAILY_REWARDS.length, 7);
  assert.equal(DAILY_REWARDS[6].freePacks, 1);
  assert.deepEqual([1, 6, 7, 8, 14, 15].map(cycleDay), [1, 6, 7, 1, 7, 1]);
});

test('un jugador nuevo puede cobrar el día 1', () => {
  const s = dailyStatus(null, 0, at('2026-03-10T10:00:00Z'));
  assert.equal(s.canClaim, true);
  assert.equal(s.streak, 0);
  assert.equal(s.nextCycleDay, 1);
  assert.equal(s.streakIfClaimed, 1);
  assert.deepEqual(s.nextReward, DAILY_REWARDS[0]);
});

test('no se puede cobrar dos veces el mismo día', () => {
  const s = dailyStatus(at('2026-03-10T08:00:00Z'), 3, at('2026-03-10T21:00:00Z'));
  assert.equal(s.canClaim, false);
  assert.equal(s.streak, 3);
  assert.equal(s.nextCycleDay, 4, 'muestra la recompensa de mañana');
});

test('cobrar al día siguiente continúa la racha', () => {
  const s = dailyStatus(at('2026-03-10T08:00:00Z'), 3, at('2026-03-11T07:00:00Z'));
  assert.equal(s.canClaim, true);
  assert.equal(s.streak, 3);
  assert.equal(s.streakIfClaimed, 4);
  assert.equal(s.nextCycleDay, 4);
});

test('saltarse un día reinicia la racha', () => {
  const s = dailyStatus(at('2026-03-10T08:00:00Z'), 5, at('2026-03-12T08:00:00Z'));
  assert.equal(s.canClaim, true);
  assert.equal(s.streak, 0);
  assert.equal(s.streakIfClaimed, 1);
  assert.equal(s.nextCycleDay, 1);
});

test('tras el día 7 la racha sigue contando y el ciclo vuelve al día 1', () => {
  const s = dailyStatus(at('2026-03-10T08:00:00Z'), 7, at('2026-03-11T08:00:00Z'));
  assert.equal(s.streakIfClaimed, 8);
  assert.equal(s.nextCycleDay, 1);
});

const noProgress: OnboardingFacts = {
  hasStarterChosen: true,
  conqueredProvinces: 0,
  unitsOwned: 1,
  duplicatesObtained: false,
  upgradedBuildings: 0,
  equippedItems: 0,
  chatMessages: 0
};

test('primeros pasos: recién elegido el starter solo está hecho el primer paso', () => {
  const s = onboardingStatus(noProgress, false);
  assert.equal(s.total, 6);
  assert.equal(s.completed, 1);
  assert.equal(s.allDone, false);
  assert.deepEqual(
    s.steps.filter((x) => x.done).map((x) => x.id),
    ['starter']
  );
});

test('primeros pasos: cada paso se completa con el estado real del jugador', () => {
  const s = onboardingStatus(
    { ...noProgress, conqueredProvinces: 1, unitsOwned: 1, duplicatesObtained: true, upgradedBuildings: 1, equippedItems: 1, chatMessages: 2 },
    false
  );
  assert.equal(s.allDone, true, 'un duplicado también cuenta como haber abierto un sobre');
});

test('primeros pasos: cada paso pendiente indica a qué sección ir', () => {
  const targets = new Set(['story', 'camp', 'inventory', 'gacha', 'shop']);
  for (const step of onboardingStatus(noProgress, false).steps) assert.ok(targets.has(step.target), step.id);
});
