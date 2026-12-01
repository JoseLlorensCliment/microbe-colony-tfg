import { DiseaseType } from '@prisma/client';
import { createContagion, simulateContagion } from '../src/services/contagionEngine';
import { campBonuses, fighterStats } from '../src/services/contagionStats';
import { CONTINENTS, doctorStats, bossStats } from '../prisma/storyData';

/* Tabla de equilibrio: % de victorias del piloto automático por provincia y nivel de progreso */
const types = [DiseaseType.VIRAL, DiseaseType.BACTERIAL, DiseaseType.FUNGAL];
function team(level: number, rarity: string, atk: number, items: any[], camp: any) {
  return types.map((t, i) => {
    const st = fighterStats({ level, rarity, baseAttack: atk, baseSpeed: 40, diseaseType: t, currentHp: 100, maxHp: 100, items }, camp);
    return { id: 'u' + i, name: 'u' + i, diseaseType: t, level, ...st, seed: '' };
  });
}
const c = (n: number) => campBonuses({ dojo: n, infirmary: n, command: n });
const profiles: [string, () => any[], any][] = [
  ['solo', () => team(1, 'RARE', 50, [], c(1)).slice(0, 1), c(1)],
  ['inicial', () => team(1, 'RARE', 50, [], c(1)), c(1)],
  ['medio', () => team(8, 'RARE', 60, [{ bonusAttack: 35, bonusDefense: 18, bonusHp: 0 }], c(4)), c(4)],
  ['avanzado', () => team(16, 'EPIC', 110, [{ bonusAttack: 35, bonusDefense: 38, bonusHp: 30 }], c(7)), c(7)],
  ['final', () => team(25, 'LEGENDARY', 160, [{ bonusAttack: 70, bonusDefense: 38, bonusHp: 30 }], c(10)), c(10)]
];
const N = 300;
console.log('continente         | ' + profiles.map((p) => p[0].padStart(8)).join(' | '));
CONTINENTS.forEach((cont, ci) => {
  const rows: [string, any][] = [
    ['prov1', { ...doctorStats(ci, 0), bossSkill: 'none' }],
    ['prov5', { ...doctorStats(ci, 4), bossSkill: 'none' }],
    ['JEFE', bossStats(ci)]
  ];
  for (const [label, d] of rows) {
    const cells = profiles.map(([, mk, camp]) => {
      let w = 0;
      for (let i = 0; i < N; i++) {
        const s = createContagion(
          mk(),
          { name: 'd', diseaseType: cont.provinces[0].type, maxPv: d.enemyHp, pv: d.enemyHp, dmg: d.enemyAttack, speed: d.enemySpeed, maxDoses: d.enemyDefense, doses: label === 'JEFE' ? 1 : 0, personality: d.personality, isBoss: label === 'JEFE', bossSkill: d.bossSkill, seed: '' },
          { maxSerums: camp.maxSerums, seed: i * 7919 + 1 }
        );
        if (simulateContagion(s, 10).state.status === 'VICTORY') w++;
      }
      return (Math.round((w / N) * 100) + '%').padStart(8);
    });
    console.log(`${cont.name.padEnd(12)} ${label.padEnd(5)} | ${cells.join(' | ')}`);
  }
});
