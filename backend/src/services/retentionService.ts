import { prisma } from '../lib/prisma';
import { dailyStatus } from './dailyReward';
import { OnboardingFacts, onboardingStatus, ONBOARDING_REWARD_GEMS } from './onboarding';

/* Recompensa diaria y "Primeros pasos" (retención e introducción al juego) */

const PLAYER_RESOURCES = {
  coins: true,
  gems: true,
  campResources: true,
  foodHeals: true,
  expBoosters: true,
  freePacks: true
} as const;

export class RetentionService {
  static async getDaily(userId: string, now = new Date()) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error('Usuario no encontrado');
    return dailyStatus(user.lastDailyClaimAt, user.dailyStreak, now);
  }

  /**
   * Cobra la recompensa del día. La actualización exige que `lastDailyClaimAt` siga
   * siendo el valor leído, así dos peticiones simultáneas no pueden cobrarla dos veces.
   */
  static async claimDaily(userId: string, now = new Date()) {
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new Error('Usuario no encontrado');

      const status = dailyStatus(user.lastDailyClaimAt, user.dailyStreak, now);
      if (!status.canClaim) throw new Error('Ya has cobrado la recompensa de hoy. Vuelve mañana.');

      const r = status.nextReward;
      const updated = await tx.user.updateMany({
        where: { id: userId, lastDailyClaimAt: user.lastDailyClaimAt },
        data: {
          lastDailyClaimAt: now,
          dailyStreak: status.streakIfClaimed,
          coins: { increment: r.coins },
          gems: { increment: r.gems },
          campResources: { increment: r.campResources },
          foodHeals: { increment: r.foodHeals },
          expBoosters: { increment: r.expBoosters },
          freePacks: { increment: r.freePacks }
        }
      });
      if (updated.count !== 1) throw new Error('Ya has cobrado la recompensa de hoy. Vuelve mañana.');

      const resources = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: PLAYER_RESOURCES });
      return {
        claimedDay: status.nextCycleDay,
        streak: status.streakIfClaimed,
        reward: r,
        user: resources,
        status: dailyStatus(now, status.streakIfClaimed, now)
      };
    });
  }

  private static async facts(userId: string): Promise<{ facts: OnboardingFacts; rewardClaimed: boolean }> {
    const [user, conqueredProvinces, unitsOwned, withDuplicates, upgradedBuildings, equippedItems, chatMessages] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId } }),
      prisma.userMissionProgress.count({ where: { userId } }),
      prisma.userInventory.count({ where: { userId } }),
      prisma.userInventory.count({ where: { userId, OR: [{ duplicates: { gt: 0 } }, { stars: { gt: 0 } }] } }),
      prisma.userBuilding.count({ where: { userId, level: { gt: 1 } } }),
      prisma.userItem.count({ where: { userId, equippedToUnitId: { not: null } } }),
      prisma.chatMessage.count({ where: { userId, sender: 'USER' } })
    ]);
    if (!user) throw new Error('Usuario no encontrado');
    return {
      facts: {
        hasStarterChosen: user.hasStarterChosen,
        conqueredProvinces,
        unitsOwned,
        duplicatesObtained: withDuplicates > 0,
        upgradedBuildings,
        equippedItems,
        chatMessages
      },
      rewardClaimed: user.onboardingRewardClaimed
    };
  }

  static async getOnboarding(userId: string) {
    const { facts, rewardClaimed } = await this.facts(userId);
    return onboardingStatus(facts, rewardClaimed);
  }

  static async claimOnboarding(userId: string) {
    const { facts, rewardClaimed } = await this.facts(userId);
    const status = onboardingStatus(facts, rewardClaimed);
    if (rewardClaimed) throw new Error('Ya has cobrado el premio de primeros pasos.');
    if (!status.allDone) throw new Error(`Completa todos los pasos para cobrar el premio (${status.completed}/${status.total}).`);

    const updated = await prisma.user.updateMany({
      where: { id: userId, onboardingRewardClaimed: false },
      data: { onboardingRewardClaimed: true, gems: { increment: ONBOARDING_REWARD_GEMS } }
    });
    if (updated.count !== 1) throw new Error('Ya has cobrado el premio de primeros pasos.');

    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: PLAYER_RESOURCES });
    return { rewardGems: ONBOARDING_REWARD_GEMS, user, status: { ...status, rewardClaimed: true } };
  }
}
