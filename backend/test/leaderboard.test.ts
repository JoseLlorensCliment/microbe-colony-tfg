import { test } from 'node:test';
import assert from 'node:assert/strict';
import { favoriteType, isLeaderboardMetric, LEADERBOARD_METRICS, METRIC_INFO, METRIC_SQL, rankedScoresSql } from '../src/services/leaderboard';

/* Pruebas de la definición de las clasificaciones */

test('solo se aceptan las métricas de la lista blanca', () => {
  for (const m of LEADERBOARD_METRICS) assert.equal(isLeaderboardMetric(m), true);
  for (const bad of ['', 'coins', 'infection; DROP TABLE users', undefined, 3, ['infection']]) {
    assert.equal(isLeaderboardMetric(bad), false, String(bad));
  }
});

test('cada métrica tiene descripción y una consulta SQL fija', () => {
  for (const m of LEADERBOARD_METRICS) {
    assert.ok(METRIC_INFO[m].label && METRIC_INFO[m].unit);
    assert.match(METRIC_SQL[m].sql, /GROUP BY user_id/);
  }
});

test('el ranking usa RANK() y no interpola valores en el texto SQL', () => {
  const q = rankedScoresSql('collection');
  assert.match(q.sql, /RANK\(\) OVER \(ORDER BY value DESC\)/);
  assert.match(q.sql, /has_starter_chosen = true/);
  assert.deepEqual(q.values, [], 'no hay parámetros: todo el SQL es fijo');
});

test('el tipo favorito es el más numeroso y el empate se resuelve por el orden del ciclo', () => {
  assert.equal(favoriteType({}), null);
  assert.equal(favoriteType({ FUNGAL: 2, VIRAL: 1 }), 'FUNGAL');
  assert.equal(favoriteType({ BACTERIAL: 2, FUNGAL: 2 }), 'BACTERIAL');
  assert.equal(favoriteType({ VIRAL: 0, BACTERIAL: 0, FUNGAL: 0 }), null);
});
