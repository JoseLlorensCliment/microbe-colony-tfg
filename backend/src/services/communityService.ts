import { prisma } from '../lib/prisma';
import { HttpError } from '../lib/errors';
import { favoriteType, LEADERBOARD_METRICS, LeaderboardMetric, METRIC_INFO, rankedScoresSql } from './leaderboard';

/* Ranking de jugadores y perfiles públicos */

interface RankRow {
  id: string;
  username: string;
  value: number;
  position: number;
}

export class CommunityService {
  static async leaderboard(metric: LeaderboardMetric, userId: string, limit = 10) {
    const ranked = rankedScoresSql(metric);
    const [top, mine, total] = await Promise.all([
      prisma.$queryRaw<RankRow[]>`SELECT * FROM (${ranked}) r ORDER BY position, username LIMIT ${limit}`,
      prisma.$queryRaw<RankRow[]>`SELECT * FROM (${ranked}) r WHERE id = ${userId}`,
      prisma.user.count({ where: { hasStarterChosen: true } })
    ]);

    const toEntry = (r: RankRow) => ({ position: r.position, username: r.username, value: r.value, isMe: r.id === userId });
    return {
      metric,
      ...METRIC_INFO[metric],
      totalPlayers: total,
      entries: top.map(toEntry),
      me: mine[0] ? toEntry(mine[0]) : null
    };
  }

  /** Posición del jugador en cada clasificación */
  private static async positions(userId: string) {
    const rows = await Promise.all(
      LEADERBOARD_METRICS.map((m) => prisma.$queryRaw<RankRow[]>`SELECT * FROM (${rankedScoresSql(m)}) r WHERE id = ${userId}`)
    );
    return Object.fromEntries(LEADERBOARD_METRICS.map((m, i) => [m, rows[i][0] ? { position: rows[i][0].position, value: rows[i][0].value } : null]));
  }

  /**
   * Perfil público: solo progreso y colección. Nunca expone recursos (monedas, gemas…)
   * ni datos de la cuenta más allá del nombre y la fecha de alta.
   */
  static async publicProfile(username: string) {
    const user = await prisma.user.findUnique({
      where: { username },
      select: { id: true, username: true, createdAt: true, hasStarterChosen: true, dailyStreak: true }
    });
    if (!user || !user.hasStarterChosen) throw new HttpError(404, 'Jugador no encontrado');

    const [units, catalogSize, provinces, totalProvinces, continents, totalContinents, positions] = await Promise.all([
      prisma.userInventory.findMany({ where: { userId: user.id }, include: { character: true } }),
      prisma.characterCatalog.count(),
      prisma.userMissionProgress.count({ where: { userId: user.id } }),
      prisma.mission.count(),
      prisma.userMissionProgress.count({ where: { userId: user.id, mission: { isBoss: true } } }),
      prisma.world.count(),
      this.positions(user.id)
    ]);

    const typeCounts: Record<string, number> = {};
    for (const u of units) typeCounts[u.character.diseaseType] = (typeCounts[u.character.diseaseType] ?? 0) + 1;

    const topUnits = [...units]
      .sort((a, b) => b.level - a.level || b.stars - a.stars || a.obtainedAt.getTime() - b.obtainedAt.getTime())
      .slice(0, 3)
      .map((u) => ({
        name: u.character.name,
        rarity: u.character.rarity,
        diseaseType: u.character.diseaseType,
        level: u.level,
        stars: u.stars,
        seed: u.seed
      }));

    return {
      username: user.username,
      memberSince: user.createdAt,
      dailyStreak: user.dailyStreak,
      stats: {
        provinces,
        totalProvinces,
        continents,
        totalContinents,
        collection: new Set(units.map((u) => u.characterId)).size,
        catalogSize,
        legendaries: units.filter((u) => u.character.rarity === 'LEGENDARY').length,
        totalStars: units.reduce((s, u) => s + u.stars, 0),
        totalLevels: units.reduce((s, u) => s + u.level, 0),
        favoriteType: favoriteType(typeCounts)
      },
      topUnits,
      rankings: positions
    };
  }
}
