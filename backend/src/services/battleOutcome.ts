import { Prisma, Mission } from '@prisma/client';
import { RewardFormula } from './rewardFormula';
import { StoryService } from './storyService';

/* Lógica compartida por la expedición automática y el combate Contagio */

export type InventoryUnitWithGear = Prisma.UserInventoryGetPayload<{
  include: { character: true; equippedItems: { include: { item: true } } };
}>;

/**
 * Aplica el resultado de un combate: recompensas, daño y experiencia de cada
 * unidad, desbloqueo de las unidades y progreso del modo historia.
 */
export async function applyBattleOutcome(
  tx: Prisma.TransactionClient,
  params: {
    userId: string;
    mission: Mission;
    units: InventoryUnitWithGear[];
    victory: boolean;
    hpRemaining: Record<string, number>;
    damageTaken: Record<string, number>;
    /** Cepa del monstruo que remató al médico (colorea la provincia en el mapa) */
    infectedBy?: string;
    rounds?: number;
  }
) {
  const { userId, mission, units, victory, hpRemaining, damageTaken } = params;

  const user = await tx.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error('Usuario no encontrado');

  const rewards = RewardFormula.computeRewards(mission, victory, user.coins);

  const updatedUnits = [];
  for (const u of units) {
    const finalHp = hpRemaining[u.id] ?? u.currentHp;
    const multiplier = u.expMultiplierNextMission || 1.0;
    const effectiveGainedExp = Math.round(rewards.baseExp * multiplier);

    const levelResult = RewardFormula.processExperienceGain(
      {
        attack: u.character.baseAttack,
        defense: u.character.baseDefense,
        speed: u.character.baseSpeed,
        maxHp: u.character.maxHp
      },
      u.level,
      u.experience,
      effectiveGainedExp,
      finalHp
    );

    const savedUnit = await tx.userInventory.update({
      where: { id: u.id },
      data: {
        currentHp: levelResult.newCurrentHp,
        maxHp: levelResult.newMaxHp,
        level: levelResult.newLevel,
        experience: levelResult.newExperience,
        expMultiplierNextMission: 1.0, // Se consume el potenciador si lo tenía
        isBusy: false
      },
      include: { character: true }
    });

    updatedUnits.push({
      id: savedUnit.id,
      name: savedUnit.character.name,
      diseaseType: savedUnit.character.diseaseType,
      currentHp: savedUnit.currentHp,
      maxHp: savedUnit.maxHp,
      damageTaken: damageTaken[u.id] || 0,
      expGained: effectiveGainedExp,
      level: savedUnit.level,
      hasLeveledUp: levelResult.hasLeveledUp
    });
  }

  const updatedUser = await tx.user.update({
    where: { id: userId },
    data: {
      coins: { increment: rewards.coinsDelta },
      gems: { increment: rewards.gemsDelta },
      campResources: { increment: rewards.resourcesDelta },
      foodHeals: { increment: rewards.foodDelta }
    }
  });

  let storyResult = { worldCompleted: false, freePackAwarded: false, firstInfection: false };
  if (victory) {
    storyResult = await StoryService.handleMissionVictory(tx, userId, mission.id, params.infectedBy, params.rounds);
  }

  return {
    rawRewards: rewards,
    rewards: {
      coins: rewards.coinsDelta,
      gems: rewards.gemsDelta,
      resources: rewards.resourcesDelta,
      food: rewards.foodDelta,
      exp: rewards.baseExp,
      summary: rewards.summary
    },
    storyResult,
    updatedUnits,
    user: {
      coins: updatedUser.coins,
      gems: updatedUser.gems,
      campResources: updatedUser.campResources,
      foodHeals: updatedUser.foodHeals,
      freePacks: updatedUser.freePacks
    }
  };
}
