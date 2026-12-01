import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DiseaseType } from '@prisma/client';
import { ascensionBonuses, ascensionCost, ascensionInfo, assertCanAscend, MAX_STARS, STAR_BONUSES } from '../src/services/ascension';
import { campBonuses, fighterStats } from '../src/services/contagionStats';

/* Pruebas del sistema de ascensión con duplicados */

const camp = campBonuses({ dojo: 1, infirmary: 1, command: 1 });
const unit = (stars: number, extra: Partial<Parameters<typeof fighterStats>[0]> = {}) =>
  fighterStats(
    { level: 1, rarity: 'RARE', baseAttack: 50, baseSpeed: 40, diseaseType: DiseaseType.VIRAL, currentHp: 100, maxHp: 100, items: [], stars, ...extra },
    camp
  );

test('el coste crece con cada estrella: n+1 fragmentos y 200 monedas por fragmento', () => {
  assert.deepEqual(ascensionCost(0), { fragments: 1, coins: 200 });
  assert.deepEqual(ascensionCost(2), { fragments: 3, coins: 600 });
  assert.deepEqual(ascensionCost(4), { fragments: 5, coins: 1000 });
  assert.equal(ascensionCost(MAX_STARS), null);
});

test('llegar a la ascensión máxima requiere 15 duplicados', () => {
  let total = 0;
  for (let s = 0; s < MAX_STARS; s++) total += ascensionCost(s)!.fragments;
  assert.equal(total, 15);
});

test('hay una mejora por estrella y se acumulan', () => {
  assert.equal(STAR_BONUSES.length, MAX_STARS);
  assert.deepEqual(ascensionBonuses(0), { pv: 0, startLoad: 0, dmg: 0, maxLoad: 0 });
  assert.deepEqual(ascensionBonuses(3), { pv: 1, startLoad: 1, dmg: 1, maxLoad: 0 });
  assert.deepEqual(ascensionBonuses(5), { pv: 2, startLoad: 1, dmg: 1, maxLoad: 1 });
});

test('las estrellas mejoran las estadísticas de combate y aparecen en el desglose', () => {
  const base = unit(0);
  const s1 = unit(1);
  assert.equal(s1.maxPv, base.maxPv + 1);
  assert.ok(s1.breakdown.pv.includes('+1 ascensión'));

  assert.equal(unit(2).load, base.load + 1, '★2: carga inicial');

  const s3 = unit(3);
  assert.equal(s3.dmg, base.dmg + 1, '★3: daño');
  assert.ok(s3.breakdown.dmg.includes('+1 ascensión'));

  const s5 = unit(5);
  assert.equal(s5.maxPv, base.maxPv + 2);
  assert.equal(s5.maxLoad, base.maxLoad + 1, '★5: carga máxima');
});

test('la ascensión respeta los topes de PV y daño del combate', () => {
  const strong = { level: 30, rarity: 'LEGENDARY', baseAttack: 120, items: [{ bonusAttack: 80, bonusDefense: 40, bonusHp: 40 }, { bonusAttack: 80, bonusDefense: 40, bonusHp: 40 }] };
  const st = unit(5, strong);
  assert.equal(st.maxPv, 10);
  assert.equal(st.dmg, 5);
});

test('sin estrellas el resultado es el mismo que antes de existir la ascensión', () => {
  const withoutField = fighterStats(
    { level: 7, rarity: 'EPIC', baseAttack: 80, baseSpeed: 40, diseaseType: DiseaseType.FUNGAL, currentHp: 50, maxHp: 100, items: [] },
    camp
  );
  assert.deepEqual(unit(0, { level: 7, rarity: 'EPIC', baseAttack: 80, diseaseType: DiseaseType.FUNGAL, currentHp: 50 }), withoutField);
});

test('assertCanAscend explica por qué no se puede ascender', () => {
  assert.throws(() => assertCanAscend(MAX_STARS, 99, 99_999), /ascensión máxima/);
  assert.throws(() => assertCanAscend(1, 1, 99_999), /Fragmentos insuficientes: necesitas 2/);
  assert.throws(() => assertCanAscend(1, 2, 399), /Monedas insuficientes/);
  assert.deepEqual(assertCanAscend(1, 2, 400), { fragments: 2, coins: 400 });
});

test('ascensionInfo describe la siguiente mejora y las desbloqueadas', () => {
  const info = ascensionInfo(2, 1);
  assert.equal(info.nextBonus, STAR_BONUSES[2].label);
  assert.deepEqual(info.unlocked, [STAR_BONUSES[0].label, STAR_BONUSES[1].label]);
  assert.deepEqual(info.nextCost, { fragments: 3, coins: 600 });

  const maxed = ascensionInfo(MAX_STARS, 4);
  assert.equal(maxed.nextCost, null);
  assert.equal(maxed.nextBonus, null);
});
