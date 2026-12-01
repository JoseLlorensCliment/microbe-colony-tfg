import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';

/* ==========================================================================
   Modo historia: infectar el mapa mundial
   --------------------------------------------------------------------------
   - Continente 1 abierto desde el principio; cada continente se abre al
     tomar el Hospital Central (jefe) del anterior.
   - La Antártida (secreta) se abre al conquistar los seis continentes.
   - Dentro de un continente: la provincia de entrada está abierta y cada
     provincia infectada abre sus vecinas. El Hospital Central sólo se abre
     con el resto del continente infectado.
   ========================================================================== */

type Db = Prisma.TransactionClient | typeof prisma;

const parseLinks = (s: string): string[] => {
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

export class StoryService {
  static async getUserWorlds(userId: string, db: Db = prisma) {
    const [worlds, progress] = await Promise.all([
      db.world.findMany({ orderBy: { order: 'asc' }, include: { missions: { orderBy: { order: 'asc' } } } }),
      db.userMissionProgress.findMany({ where: { userId } })
    ]);
    const done = new Map(progress.map((p) => [p.missionId, p]));

    const completedWorld = new Map<string, boolean>();
    for (const w of worlds) completedWorld.set(w.id, w.missions.some((m) => m.isBoss && done.has(m.id)));
    const mainWorlds = worlds.filter((w) => !w.isSecret);

    return worlds.map((w) => {
      const prev = worlds.find((x) => x.order === w.order - 1 && !x.isSecret);
      const isUnlocked = w.isSecret ? mainWorlds.every((x) => completedWorld.get(x.id)) : w.order === 1 || (!!prev && !!completedWorld.get(prev.id));
      const byKey = new Map(w.missions.map((m) => [m.regionKey, m]));
      const normals = w.missions.filter((m) => !m.isBoss);
      const allNormalsDone = normals.every((m) => done.has(m.id));
      const infectedCount = w.missions.filter((m) => done.has(m.id)).length;
      const hidden = w.isSecret && !isUnlocked;

      return {
        id: w.id,
        name: hidden ? '???' : w.name,
        description: hidden ? 'Infecta los seis continentes para descubrir qué se esconde en el confín helado.' : w.description,
        diseaseType: w.diseaseType,
        order: w.order,
        mapKey: w.mapKey,
        isSecret: w.isSecret,
        isUnlocked,
        isCompleted: !!completedWorld.get(w.id),
        infectedCount,
        totalProvinces: w.missions.length,
        missions: w.missions.map((m) => {
          const links = parseLinks(m.links);
          const p = done.get(m.id);
          const isUnlocked2 =
            isUnlocked && (!!p || (m.isBoss ? allNormalsDone : m.isEntry || links.some((k) => { const n = byKey.get(k); return !!n && done.has(n.id); })));
          return {
            id: m.id,
            title: hidden ? '???' : m.title,
            description: hidden ? '' : m.description,
            order: m.order,
            difficulty: m.difficulty,
            enemyName: hidden ? '???' : m.enemyName,
            enemyDiseaseType: m.enemyDiseaseType,
            doctorPv: m.enemyHp,
            doctorDmg: m.enemyAttack,
            doctorDoses: m.enemyDefense,
            doctorSpeed: m.enemySpeed,
            personality: m.personality,
            bossSkill: m.bossSkill,
            durationSeconds: m.durationSeconds,
            rewardCoins: m.rewardCoins,
            rewardGems: m.rewardGems,
            rewardResources: m.rewardResources,
            rewardFood: m.rewardFood,
            rewardExp: m.rewardExp,
            isBoss: m.isBoss,
            regionKey: m.regionKey,
            mapX: m.mapX,
            mapY: m.mapY,
            links,
            isEntry: m.isEntry,
            isUnlocked: isUnlocked2,
            isInfected: !!p,
            infectedBy: p?.infectedBy ?? null,
            bestRounds: p?.bestRounds ?? null
          };
        })
      };
    });
  }

  /** Lanza un error si la provincia todavía no está accesible (evita saltarse el mapa) */
  static async assertMissionUnlocked(userId: string, missionId: string, db: Db = prisma) {
    const worlds = await this.getUserWorlds(userId, db);
    const mission = worlds.flatMap((w) => w.missions).find((m) => m.id === missionId);
    if (!mission) throw new Error('La provincia especificada no existe');
    if (!mission.isUnlocked) throw new Error('Esta provincia todavía no es accesible: infecta antes una provincia vecina');
  }

  /** Marca la provincia como infectada y, si es un Hospital Central, completa el continente */
  static async handleMissionVictory(tx: Prisma.TransactionClient, userId: string, missionId: string, infectedBy = 'VIRAL', rounds?: number) {
    const mission = await tx.mission.findUnique({ where: { id: missionId }, include: { world: true } });
    if (!mission || !mission.world) return { worldCompleted: false, freePackAwarded: false, firstInfection: false };

    const existing = await tx.userMissionProgress.findUnique({ where: { userId_missionId: { userId, missionId } } });
    if (existing) {
      if (rounds && (!existing.bestRounds || rounds < existing.bestRounds)) {
        await tx.userMissionProgress.update({ where: { id: existing.id }, data: { bestRounds: rounds } });
      }
      return { worldCompleted: false, freePackAwarded: false, firstInfection: false };
    }

    await tx.userMissionProgress.create({ data: { userId, missionId, infectedBy, bestRounds: rounds ?? null } });

    if (mission.isBoss) {
      await tx.user.update({ where: { id: userId }, data: { freePacks: { increment: 1 } } });
      return { worldCompleted: true, freePackAwarded: true, firstInfection: true };
    }
    return { worldCompleted: false, freePackAwarded: false, firstInfection: true };
  }
}
