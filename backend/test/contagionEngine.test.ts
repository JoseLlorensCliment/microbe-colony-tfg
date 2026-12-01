import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DiseaseType } from '@prisma/client';
import { availableActions, createContagion, doctorOdds, playRound, simulateContagion, typeBonus, BossSkill, CState, GUARD_LIMIT } from '../src/services/contagionEngine';
import { campBonuses, fighterStats, hpFromPv } from '../src/services/contagionStats';

/* Pruebas de las reglas del combate Contagio (node --test) */

type T = DiseaseType;
const V = DiseaseType.VIRAL;
const B = DiseaseType.BACTERIAL;
const F = DiseaseType.FUNGAL;

function unit(id: string, type: T = B, o: Partial<{ pv: number; maxPv: number; dmg: number; speed: number; load: number; maxLoad: number }> = {}) {
  return { id, name: id, diseaseType: type, level: 1, maxPv: o.maxPv ?? o.pv ?? 3, pv: o.pv ?? 3, dmg: o.dmg ?? 1, speed: o.speed ?? 50, maxLoad: o.maxLoad ?? 3, load: o.load ?? 0 };
}
function doctor(o: Partial<{ pv: number; dmg: number; speed: number; doses: number; type: T; isBoss: boolean }> = {}) {
  return {
    name: 'Dra. Test',
    diseaseType: o.type ?? B,
    maxPv: o.pv ?? 3,
    pv: o.pv ?? 3,
    dmg: o.dmg ?? 1,
    speed: o.speed ?? 40,
    maxDoses: 3,
    doses: o.doses ?? 0,
    personality: 'calculating' as const,
    isBoss: o.isBoss ?? false,
    bossSkill: 'none' as BossSkill,
    seed: 'x'
  };
}
const battle = (units: ReturnType<typeof unit>[], d = doctor()): CState => createContagion(units, d, { maxSerums: 1, seed: 7 });

test('sin carga no se puede infectar', () => {
  const s = battle([unit('a')]);
  assert.equal(availableActions(s, 0).infect, false);
  assert.throws(() => playRound(s, { action: 'infect' }, 0, 'prepare'));
});

test('infectar mientras el médico prepara le hace daño y gasta la carga', () => {
  const s = battle([unit('a', B, { load: 1, dmg: 2 })]);
  const r = playRound(s, { action: 'infect' }, 0, 'prepare');
  assert.equal(r.doctorDamage, 2);
  assert.equal(s.doctor.pv, 1);
  assert.equal(s.units[0].load, 0);
  assert.equal(s.doctor.doses, 1);
});

test('la mascarilla bloquea la infección', () => {
  const s = battle([unit('a', B, { load: 1 })]);
  const r = playRound(s, { action: 'infect' }, 0, 'mask');
  assert.equal(r.playerBlocked, true);
  assert.equal(s.doctor.pv, 3);
});

test('el quiste bloquea la vacuna', () => {
  const s = battle([unit('a')], doctor({ doses: 1 }));
  const r = playRound(s, { action: 'encyst' }, 0, 'vaccinate');
  assert.equal(r.doctorBlocked, true);
  assert.equal(s.units[0].pv, 3);
});

test('si ambos atacan, ambos reciben daño', () => {
  const s = battle([unit('a', B, { load: 1, pv: 4 })], doctor({ doses: 1, pv: 4 }));
  const r = playRound(s, { action: 'infect' }, 0, 'vaccinate');
  assert.equal(r.clash, true);
  assert.equal(s.units[0].pv, 3);
  assert.equal(s.doctor.pv, 3);
});

test('si ambos caerían, el más rápido aguanta con 1 PV', () => {
  const fast = battle([unit('a', B, { load: 1, pv: 1, speed: 99 })], doctor({ doses: 1, pv: 1, speed: 10 }));
  const r1 = playRound(fast, { action: 'infect' }, 0, 'vaccinate');
  assert.equal(r1.survivedBySpeed, 'unit');
  assert.equal(fast.status, 'VICTORY');

  const slow = battle([unit('a', B, { load: 1, pv: 1, speed: 5 })], doctor({ doses: 1, pv: 1, speed: 90 }));
  playRound(slow, { action: 'infect' }, 0, 'vaccinate');
  assert.equal(slow.doctor.pv, 1);
  assert.equal(slow.status, 'DEFEAT');
});

test(`no se puede proteger más de ${GUARD_LIMIT} rondas seguidas`, () => {
  const s = battle([unit('a')]);
  for (let i = 0; i < GUARD_LIMIT; i++) playRound(s, { action: 'encyst' }, 0, 'prepare');
  assert.equal(availableActions(s, 0).encyst, false);
  assert.throws(() => playRound(s, { action: 'encyst' }, 0, 'prepare'));
  playRound(s, { action: 'incubate' }, 0, 'prepare');
  assert.equal(availableActions(s, 0).encyst, true);
});

test('al caer un monstruo entra el siguiente y sin reservas se pierde', () => {
  const s = battle([unit('a', B, { pv: 1 }), unit('b', B, { pv: 1 })], doctor({ doses: 3 }));
  const r = playRound(s, { action: 'incubate' }, 0, 'vaccinate');
  assert.deepEqual(r.fainted, ['a']);
  assert.equal(r.autoSwapTo, 'b');
  playRound(s, { action: 'incubate' }, 0, 'vaccinate');
  assert.equal(s.status, 'DEFEAT');
});

test('al cambiar de monstruo, el que entra recibe el golpe', () => {
  const s = battle([unit('a'), unit('b')], doctor({ doses: 1 }));
  const r = playRound(s, { action: 'swap', targetId: 'b' }, 0, 'vaccinate');
  assert.equal(s.activeId, 'b');
  assert.deepEqual(r.unitDamage, [{ id: 'b', amount: 1 }]);
});

test('Mutación (viral) atraviesa la mascarilla', () => {
  const s = battle([unit('a', V, { load: 1 })], doctor({ type: V }));
  const r = playRound(s, { action: 'skill' }, 0, 'mask');
  assert.equal(r.playerBlocked, false);
  assert.equal(s.doctor.pv, 2);
  assert.equal(availableActions(s, 0).skill, false);
});

test('Biopelícula (bacteriana) bloquea y devuelve 1 de daño', () => {
  const s = battle([unit('a', B)], doctor({ doses: 1 }));
  const r = playRound(s, { action: 'skill' }, 0, 'vaccinate');
  assert.equal(r.reflected, 1);
  assert.equal(s.doctor.pv, 2);
  assert.equal(s.units[0].pv, 3);
});

test('Esporulación (fúngica) incuba +2', () => {
  const s = battle([unit('a', F)]);
  playRound(s, { action: 'skill' }, 0, 'prepare');
  assert.equal(s.units[0].load, 2);
});

test('ventaja de tipo: +1 / -1 de daño (mínimo 1)', () => {
  assert.equal(typeBonus(V, F), 1);
  assert.equal(typeBonus(F, V), -1);
  assert.equal(typeBonus(V, V), 0);
  const s = battle([unit('a', V, { load: 1 })], doctor({ type: F }));
  playRound(s, { action: 'infect' }, 0, 'prepare');
  assert.equal(s.doctor.pv, 1);
});

test('el médico nunca se protege si el jugador no puede hacer daño', () => {
  const s = battle([unit('a', B, { load: 0 })], doctor({ doses: 1 }));
  assert.equal(doctorOdds(s).mask, undefined);
});

test('la cuarentena impide incubar', () => {
  const s = battle([unit('a')], { ...doctor({ isBoss: true }), bossSkill: 'quarantine' });
  playRound(s, { action: 'encyst' }, 0, 'quarantine');
  assert.equal(availableActions(s, 0).incubate, false);
});

test('estadísticas: rareza, nivel, equipo y base', () => {
  const camp = campBonuses({ dojo: 6, infirmary: 4, command: 3 });
  assert.deepEqual(camp, { startLoad: 1, maxLoadBonus: 1, maxSerums: 2, insight: 1 });
  const st = fighterStats(
    { level: 11, rarity: 'EPIC', baseAttack: 110, baseSpeed: 40, diseaseType: V, currentHp: 100, maxHp: 100, items: [{ bonusAttack: 35, bonusDefense: 5, bonusHp: 0 }] },
    camp
  );
  assert.equal(st.maxPv, 4 + 2 + 1);
  assert.equal(st.dmg, 1 + 1 + 1);
  assert.equal(st.maxLoad, 4);
  assert.equal(st.load, 1);
  assert.equal(hpFromPv(0, 5, 120), 0);
  assert.equal(hpFromPv(5, 5, 120), 120);
});

test('equilibrio: un equipo inicial suele ganar al primer médico y perder contra un jefe final', () => {
  const camp = campBonuses({ dojo: 1, infirmary: 1, command: 1 });
  const starter = (id: string, t: T) => {
    const st = fighterStats({ level: 1, rarity: 'RARE', baseAttack: 50, baseSpeed: 40, diseaseType: t, currentHp: 100, maxHp: 100, items: [] }, camp);
    return { ...unit(id, t), ...st };
  };
  let easyWins = 0;
  let bossWins = 0;
  for (let i = 0; i < 300; i++) {
    const e = createContagion([starter('a', V)], { ...doctor({ pv: 2, dmg: 1, type: B }), personality: 'cautious' }, { maxSerums: 1, seed: i * 31 + 1 });
    if (simulateContagion(e, 5).state.status === 'VICTORY') easyWins++;
    const b = createContagion([starter('a', V), starter('b', B), starter('c', F)], { ...doctor({ pv: 15, dmg: 4, type: V, speed: 120, isBoss: true }), maxDoses: 4, personality: 'boss', bossSkill: 'both' }, { maxSerums: 1, seed: i * 17 + 3 });
    if (simulateContagion(b, 5).state.status === 'VICTORY') bossWins++;
  }
  assert.ok(easyWins / 300 > 0.5, `primer médico: ${easyWins}/300 victorias`);
  assert.ok(bossWins / 300 < 0.1, `jefe final: ${bossWins}/300 victorias`);
});
