import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RewardFormula } from '../src/services/rewardFormula';

/* Pruebas de la progresión de experiencia y de las recompensas de misión */

const base = { attack: 20, defense: 10, speed: 30, maxHp: 100 };
const mission = { rewardCoins: 200, rewardGems: 5, rewardResources: 30, rewardFood: 2, rewardExp: 80, isBoss: false };

test('la EXP necesaria crece con el nivel', () => {
  assert.equal(RewardFormula.expForNextLevel(1), 50);
  for (let lvl = 1; lvl < 50; lvl++) {
    assert.ok(RewardFormula.expForNextLevel(lvl + 1) > RewardFormula.expForNextLevel(lvl));
  }
});

test('sin EXP suficiente no se sube de nivel y se conserva la vida', () => {
  const r = RewardFormula.processExperienceGain(base, 1, 0, 49, 40);
  assert.equal(r.hasLeveledUp, false);
  assert.equal(r.newLevel, 1);
  assert.equal(r.newExperience, 49);
  assert.equal(r.newCurrentHp, 40);
  assert.equal(r.newMaxHp, 100);
});

test('subir de nivel restaura la vida y escala las estadísticas un 12% por nivel', () => {
  const r = RewardFormula.processExperienceGain(base, 1, 0, 50, 10);
  assert.equal(r.hasLeveledUp, true);
  assert.equal(r.newLevel, 2);
  assert.equal(r.newExperience, 0);
  assert.equal(r.newMaxHp, 112);
  assert.equal(r.newCurrentHp, 112);
  assert.deepEqual(r.stats, { attack: 22, defense: 11, speed: 34 });
});

test('una gran cantidad de EXP produce subidas de nivel en cascada', () => {
  const needed = RewardFormula.expForNextLevel(1) + RewardFormula.expForNextLevel(2) + RewardFormula.expForNextLevel(3);
  const r = RewardFormula.processExperienceGain(base, 1, 0, needed + 7, 100);
  assert.equal(r.newLevel, 4);
  assert.equal(r.newExperience, 7);
  assert.equal(r.expNeededNext, RewardFormula.expForNextLevel(4));
});

test('el nivel máximo es 50', () => {
  const r = RewardFormula.processExperienceGain(base, 49, 0, 10_000_000, 100);
  assert.equal(r.newLevel, 50);
});

test('la victoria otorga todas las recompensas de la misión', () => {
  const r = RewardFormula.computeRewards(mission, true, 0);
  assert.equal(r.coinsDelta, 200);
  assert.equal(r.gemsDelta, 5);
  assert.equal(r.resourcesDelta, 30);
  assert.equal(r.foodDelta, 2);
  assert.equal(r.baseExp, 80);
});

test('la derrota cobra un 25% (mínimo 20) y da EXP de consolación', () => {
  const r = RewardFormula.computeRewards(mission, false, 1000);
  assert.equal(r.coinsDelta, -50);
  assert.equal(r.gemsDelta, 0);
  assert.equal(r.resourcesDelta, 0);
  assert.equal(r.foodDelta, 1);
  assert.equal(r.baseExp, 20);

  const cheap = RewardFormula.computeRewards({ ...mission, rewardCoins: 10, rewardExp: 8 }, false, 1000);
  assert.equal(cheap.coinsDelta, -20);
  assert.equal(cheap.baseExp, 10);
});

test('la penalización por derrota nunca deja al jugador con monedas negativas', () => {
  assert.equal(RewardFormula.computeRewards(mission, false, 12).coinsDelta, -12);
  assert.equal(Math.abs(RewardFormula.computeRewards(mission, false, 0).coinsDelta), 0);
});
