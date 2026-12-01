import { Prisma } from '@prisma/client';

/* ==========================================================================
   Definición de las clasificaciones. Cada métrica es un fragmento SQL fijo
   (nunca texto del usuario) que devuelve (user_id, value). La lista blanca
   evita inyección SQL al elegir la métrica por parámetro.
   ========================================================================== */

export const LEADERBOARD_METRICS = ['infection', 'collection', 'power'] as const;
export type LeaderboardMetric = (typeof LEADERBOARD_METRICS)[number];

export const METRIC_INFO: Record<LeaderboardMetric, { label: string; unit: string; description: string }> = {
  infection: { label: 'Infección', unit: 'provincias', description: 'Provincias infectadas en el modo historia' },
  collection: { label: 'Colección', unit: 'especímenes', description: 'Especímenes distintos en la colección' },
  power: { label: 'Poder', unit: 'niveles', description: 'Suma de los niveles de todos los especímenes' }
};

export function isLeaderboardMetric(value: unknown): value is LeaderboardMetric {
  return typeof value === 'string' && (LEADERBOARD_METRICS as readonly string[]).includes(value);
}

/** Subconsulta (user_id, value) de cada métrica */
export const METRIC_SQL: Record<LeaderboardMetric, Prisma.Sql> = {
  infection: Prisma.sql`SELECT user_id, COUNT(*) AS value FROM user_mission_progress GROUP BY user_id`,
  collection: Prisma.sql`SELECT user_id, COUNT(DISTINCT character_id) AS value FROM user_inventory GROUP BY user_id`,
  power: Prisma.sql`SELECT user_id, SUM(level) AS value FROM user_inventory GROUP BY user_id`
};

/**
 * Consulta de ranking: puntuación de cada jugador que ya eligió starter y su
 * posición con RANK() (los empates comparten puesto y el siguiente se salta).
 */
export function rankedScoresSql(metric: LeaderboardMetric): Prisma.Sql {
  return Prisma.sql`
    WITH scores AS (
      SELECT u.id, u.username, u.created_at, COALESCE(s.value, 0)::int AS value
      FROM users u
      LEFT JOIN (${METRIC_SQL[metric]}) s ON s.user_id = u.id
      WHERE u.has_starter_chosen = true
    )
    SELECT id, username, value, (RANK() OVER (ORDER BY value DESC))::int AS position
    FROM scores
  `;
}

/** Tipo de patógeno con más especímenes (null si no tiene ninguno); empate → orden del ciclo */
export function favoriteType(counts: Partial<Record<'VIRAL' | 'BACTERIAL' | 'FUNGAL', number>>) {
  let best: 'VIRAL' | 'BACTERIAL' | 'FUNGAL' | null = null;
  for (const t of ['VIRAL', 'BACTERIAL', 'FUNGAL'] as const) {
    if ((counts[t] ?? 0) > 0 && (best === null || (counts[t] ?? 0) > (counts[best] ?? 0))) best = t;
  }
  return best;
}
