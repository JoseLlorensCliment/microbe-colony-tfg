import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../../src/app';
import { prisma } from '../../src/lib/prisma';

/*
 * Pruebas de integración de la API REST contra una base de datos PostgreSQL real
 * (con el catálogo cargado mediante el seed). Solo borran los usuarios que crean.
 */

let server: Server;
let baseUrl = '';
const createdUsernames: string[] = [];

async function call(method: string, path: string, body?: unknown, token?: string) {
  const res = await fetch(`${baseUrl}/api/v1${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: res.status, body: (await res.json()) as any };
}

async function register() {
  const username = `test_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  createdUsernames.push(username);
  const res = await call('POST', '/auth/register', { username, password: 'secreto123' });
  assert.equal(res.status, 201);
  return { username, token: res.body.token as string, user: res.body.user };
}

before(async () => {
  // Los límites de peticiones se prueban en security.test.ts; aquí se registran muchos jugadores
  server = createApp({ rateLimits: { registrationsPerHour: 10_000, apiPerMinute: 10_000 } }).listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  await prisma.user.deleteMany({ where: { username: { in: createdUsernames } } });
  await prisma.$disconnect();
  await new Promise((resolve) => server.close(resolve));
});

test('GET /health responde OK', async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.equal(res.status, 200);
  assert.equal(((await res.json()) as any).status, 'OK');
});

test('el registro valida la longitud de la contraseña', async () => {
  const res = await call('POST', '/auth/register', { username: 'corto', password: '123' });
  assert.equal(res.status, 400);
});

test('registro, login y /auth/me con el token emitido', async () => {
  const { username, token, user } = await register();
  assert.equal(user.coins, 1000);
  assert.equal(user.hasStarterChosen, false);
  assert.equal(user.passwordHash, undefined, 'nunca debe exponerse el hash');

  const me = await call('GET', '/auth/me', undefined, token);
  assert.equal(me.status, 200);
  assert.equal(me.body.username, username);

  const login = await call('POST', '/auth/login', { username, password: 'secreto123' });
  assert.equal(login.status, 200);
  assert.ok(login.body.token);

  const bad = await call('POST', '/auth/login', { username, password: 'incorrecta' });
  assert.equal(bad.status, 401);
});

test('no se permite registrar dos veces el mismo usuario', async () => {
  const { username } = await register();
  const res = await call('POST', '/auth/register', { username, password: 'secreto123' });
  assert.equal(res.status, 400);
});

test('las rutas protegidas exigen token', async () => {
  assert.equal((await call('GET', '/inventory')).status, 401);
  assert.equal((await call('GET', '/inventory', undefined, 'token-falso')).status, 403);
});

test('elegir starter: una sola vez y solo entre las opciones iniciales', async () => {
  const { token } = await register();
  const options = await call('GET', '/starter/options');
  assert.equal(options.status, 200);
  assert.equal(options.body.length, 3, 'un starter por cada tipo de patógeno');
  assert.deepEqual(new Set(options.body.map((o: any) => o.diseaseType)), new Set(['VIRAL', 'BACTERIAL', 'FUNGAL']));

  const first = await call('POST', '/starter/select', { characterId: options.body[0].id }, token);
  assert.equal(first.status, 200, JSON.stringify(first.body));

  const second = await call('POST', '/starter/select', { characterId: options.body[1].id }, token);
  assert.equal(second.status, 400);

  const inventory = await call('GET', '/inventory', undefined, token);
  assert.equal(inventory.status, 200);
  const units = Array.isArray(inventory.body) ? inventory.body : inventory.body.units ?? inventory.body.data;
  assert.equal(units.length, 1);
});

test('una invocación pagada con monedas descuenta el coste e incrementa el pity', async () => {
  const { token } = await register();
  const res = await call('POST', '/gacha/summon', { preferredPayment: 'coins' }, token);
  assert.equal(res.status, 200);
  const pull = res.body.data;
  assert.equal(pull.paymentMethod, 'coins');
  assert.equal(pull.remainingCoins, 1000 - 250);
  if (pull.obtainedCharacter.rarity === 'LEGENDARY') assert.equal(pull.pityCounter, 0);
  else assert.equal(pull.pityCounter, 1);

  // /auth/me debe devolver el pity para que el medidor de garantía legendaria se vea bien
  const me = await call('GET', '/auth/me', undefined, token);
  assert.equal(me.body.pityCounter, pull.pityCounter);
});

test('sin monedas suficientes la invocación se rechaza sin cambiar el saldo', async () => {
  const { token, username } = await register();
  await prisma.user.update({ where: { username }, data: { coins: 100, gems: 0, freePacks: 0 } });

  const res = await call('POST', '/gacha/summon', { preferredPayment: 'coins' }, token);
  assert.equal(res.status, 400);

  const user = await prisma.user.findUnique({ where: { username } });
  assert.equal(user?.coins, 100);
  assert.equal(user?.pityCounter, 0);
});

/** Crea un jugador con un monstruo del catálogo y devuelve su token y el id de la unidad */
async function playerWithUnit() {
  const { token, username } = await register();
  const options = await call('GET', '/starter/options');
  const picked = await call('POST', '/starter/select', { characterId: options.body[0].id }, token);
  return { token, username, unitId: picked.body.unit.id as string };
}

test('ascender gasta fragmentos y monedas y sube una estrella', async () => {
  const { token, username, unitId } = await playerWithUnit();
  await prisma.userInventory.update({ where: { id: unitId }, data: { duplicates: 2 } });

  const res = await call('POST', `/inventory/${unitId}/ascend`, undefined, token);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.data.stars, 1);
  assert.deepEqual(res.body.data.costPaid, { fragments: 1, coins: 200 });

  const unit = await prisma.userInventory.findUnique({ where: { id: unitId } });
  const user = await prisma.user.findUnique({ where: { username } });
  assert.equal(unit?.stars, 1);
  assert.equal(unit?.duplicates, 1);
  assert.equal(user?.coins, 1000 - 200);

  const inventory = await call('GET', '/inventory', undefined, token);
  const listed = inventory.body.data.find((u: any) => u.id === unitId);
  assert.equal(listed.ascension.stars, 1);
  assert.deepEqual(listed.ascension.nextCost, { fragments: 2, coins: 400 });
  assert.ok(listed.combat.breakdown.pv.includes('+1 ascensión'));
});

test('sin fragmentos suficientes la ascensión se rechaza sin gastar nada', async () => {
  const { token, username, unitId } = await playerWithUnit();
  const res = await call('POST', `/inventory/${unitId}/ascend`, undefined, token);
  assert.equal(res.status, 400);
  assert.match(res.body.error, /Fragmentos insuficientes/);
  const user = await prisma.user.findUnique({ where: { username } });
  assert.equal(user?.coins, 1000);
});

test('no se puede ascender el monstruo de otro jugador', async () => {
  const { unitId } = await playerWithUnit();
  const other = await register();
  const res = await call('POST', `/inventory/${unitId}/ascend`, undefined, other.token);
  assert.equal(res.status, 400);
  assert.match(res.body.error, /no pertenece/);
});

test('dos ascensiones simultáneas no gastan dos veces el mismo fragmento', async () => {
  const { token, username, unitId } = await playerWithUnit();
  await prisma.userInventory.update({ where: { id: unitId }, data: { duplicates: 1 } });

  const results = await Promise.all([1, 2, 3].map(() => call('POST', `/inventory/${unitId}/ascend`, undefined, token)));
  assert.equal(results.filter((r) => r.status === 200).length, 1, 'solo una puede completarse');

  const unit = await prisma.userInventory.findUnique({ where: { id: unitId } });
  const user = await prisma.user.findUnique({ where: { username } });
  assert.equal(unit?.stars, 1);
  assert.equal(unit?.duplicates, 0);
  assert.equal(user?.coins, 800);
});

/** Da al jugador todos los personajes invocables: así cualquier tirada es un duplicado */
async function ownWholeCatalog(username: string, stars: number) {
  const user = await prisma.user.findUniqueOrThrow({ where: { username } });
  const catalog = await prisma.characterCatalog.findMany({ where: { weight: { gt: 0 } } });
  await prisma.userInventory.createMany({
    data: catalog.map((c) => ({ userId: user.id, characterId: c.id, currentHp: c.maxHp, maxHp: c.maxHp, stars, experience: 0 }))
  });
}

test('un duplicado suma un fragmento y su EXP aplica las subidas de nivel', async () => {
  const { token, username } = await register();
  await ownWholeCatalog(username, 0);

  const res = await call('POST', '/gacha/summon', { preferredPayment: 'coins' }, token);
  assert.equal(res.status, 200);
  const pull = res.body.data;
  assert.equal(pull.isDuplicate, true);
  assert.deepEqual(pull.duplicateReward, { type: 'fragment', amount: 1 });
  assert.equal(pull.currentDuplicatesCount, 1);

  // 60 de EXP desde nivel 1 (necesita 50) → nivel 2 con 10 de EXP
  const unit = await prisma.userInventory.findUniqueOrThrow({ where: { id: pull.inventoryItemId } });
  assert.equal(unit.level, 2);
  assert.equal(unit.experience, 10);
});

test('con ascensión máxima el duplicado se convierte en gemas', async () => {
  const { token, username } = await register();
  await ownWholeCatalog(username, 5);
  const before = await prisma.user.findUniqueOrThrow({ where: { username } });

  const res = await call('POST', '/gacha/summon', { preferredPayment: 'coins' }, token);
  assert.equal(res.status, 200);
  const pull = res.body.data;
  assert.deepEqual(pull.duplicateReward, { type: 'gems', amount: 10 });
  assert.equal(pull.currentDuplicatesCount, 0, 'no acumula fragmentos inútiles');
  assert.equal(pull.remainingGems, before.gems + 10);
  assert.equal(pull.remainingCoins, before.coins - 250);
});

test('la recompensa diaria se cobra una vez al día y suma los recursos', async () => {
  const { token, username } = await playerWithUnit();
  const before = await prisma.user.findUniqueOrThrow({ where: { username } });

  const status = await call('GET', '/daily', undefined, token);
  assert.equal(status.status, 200);
  assert.equal(status.body.data.canClaim, true);
  assert.equal(status.body.data.nextCycleDay, 1);

  const claim = await call('POST', '/daily/claim', undefined, token);
  assert.equal(claim.status, 200, JSON.stringify(claim.body));
  assert.equal(claim.body.data.claimedDay, 1);
  assert.equal(claim.body.data.user.coins, before.coins + 200);

  const again = await call('POST', '/daily/claim', undefined, token);
  assert.equal(again.status, 400);
  assert.match(again.body.error, /Ya has cobrado/);
  assert.equal((await call('GET', '/daily', undefined, token)).body.data.canClaim, false);
});

test('la racha del día 7 da un sobre y saltarse un día la reinicia', async () => {
  const { token, username } = await playerWithUnit();
  const yesterday = new Date(Date.now() - 24 * 3600 * 1000);
  await prisma.user.update({ where: { username }, data: { lastDailyClaimAt: yesterday, dailyStreak: 6, freePacks: 0 } });

  const day7 = await call('POST', '/daily/claim', undefined, token);
  assert.equal(day7.status, 200);
  assert.equal(day7.body.data.claimedDay, 7);
  assert.equal(day7.body.data.streak, 7);
  assert.equal(day7.body.data.user.freePacks, 1);

  const threeDaysAgo = new Date(Date.now() - 3 * 24 * 3600 * 1000);
  await prisma.user.update({ where: { username }, data: { lastDailyClaimAt: threeDaysAgo, dailyStreak: 4 } });
  const reset = await call('POST', '/daily/claim', undefined, token);
  assert.equal(reset.body.data.claimedDay, 1);
  assert.equal(reset.body.data.streak, 1);
});

test('dos cobros simultáneos de la recompensa diaria solo pagan una vez', async () => {
  const { token, username } = await playerWithUnit();
  const before = await prisma.user.findUniqueOrThrow({ where: { username } });
  const results = await Promise.all([1, 2, 3].map(() => call('POST', '/daily/claim', undefined, token)));
  assert.equal(results.filter((r) => r.status === 200).length, 1);
  const after = await prisma.user.findUniqueOrThrow({ where: { username } });
  assert.equal(after.coins, before.coins + 200);
});

test('primeros pasos: el premio solo se cobra una vez y con todo completado', async () => {
  const { token, username, unitId } = await playerWithUnit();
  const user = await prisma.user.findUniqueOrThrow({ where: { username } });

  const initial = await call('GET', '/onboarding', undefined, token);
  assert.equal(initial.status, 200);
  assert.equal(initial.body.data.completed, 1);
  assert.equal((await call('POST', '/onboarding/claim', undefined, token)).status, 400);

  // Se reproduce el estado de un jugador que ha hecho cada paso
  const mission = await prisma.mission.findFirstOrThrow();
  const item = await prisma.itemCatalog.findFirstOrThrow();
  const building = await prisma.userBuilding.findFirstOrThrow({ where: { userId: user.id } });
  await prisma.userMissionProgress.create({ data: { userId: user.id, missionId: mission.id } });
  await prisma.userInventory.update({ where: { id: unitId }, data: { duplicates: 1 } });
  await prisma.userBuilding.update({ where: { id: building.id }, data: { level: 2 } });
  await prisma.userItem.create({ data: { userId: user.id, itemId: item.id, equippedToUnitId: unitId } });
  await prisma.chatMessage.create({ data: { userId: user.id, unitId, sender: 'USER', content: 'hola' } });

  const done = await call('GET', '/onboarding', undefined, token);
  assert.equal(done.body.data.allDone, true, JSON.stringify(done.body.data.steps.filter((s: any) => !s.done)));

  const claim = await call('POST', '/onboarding/claim', undefined, token);
  assert.equal(claim.status, 200);
  assert.equal(claim.body.data.user.gems, user.gems + 100);

  assert.equal((await call('POST', '/onboarding/claim', undefined, token)).status, 400);
  assert.equal((await call('GET', '/onboarding', undefined, token)).body.data.rewardClaimed, true);
});

/** Infecta `n` provincias para un jugador (estado equivalente a haberlas conquistado) */
async function conquer(username: string, n: number) {
  const user = await prisma.user.findUniqueOrThrow({ where: { username } });
  const missions = await prisma.mission.findMany({ take: n, orderBy: { id: 'asc' } });
  await prisma.userMissionProgress.createMany({ data: missions.map((m) => ({ userId: user.id, missionId: m.id })) });
}

test('ranking de infección: orden, empates con el mismo puesto y posición propia', async () => {
  const a = await playerWithUnit();
  const b = await playerWithUnit();
  const c = await playerWithUnit();
  await conquer(a.username, 39);
  await conquer(b.username, 38);
  await conquer(c.username, 38);

  const res = await call('GET', '/leaderboard?metric=infection&limit=50', undefined, a.token);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const board = res.body.data;
  const pos = (u: string) => board.entries.find((e: any) => e.username === u)?.position;

  assert.ok(pos(a.username) < pos(b.username), 'más provincias, mejor puesto');
  assert.equal(pos(b.username), pos(c.username), 'los empates comparten puesto');
  assert.equal(board.me.username, a.username);
  assert.equal(board.me.isMe, true);
  assert.equal(board.me.value, 39);
  const positions = board.entries.map((e: any) => e.position);
  assert.deepEqual(positions, [...positions].sort((x: number, y: number) => x - y), 'ordenadas por puesto');
});

test('el ranking incluye la posición propia aunque quede fuera del top', async () => {
  const { token, username } = await playerWithUnit();
  const res = await call('GET', '/leaderboard?metric=infection&limit=1', undefined, token);
  assert.equal(res.body.data.entries.length, 1);
  assert.equal(res.body.data.me.username, username);
});

test('una clasificación desconocida responde 400', async () => {
  const { token } = await playerWithUnit();
  const res = await call('GET', '/leaderboard?metric=coins', undefined, token);
  assert.equal(res.status, 400);
});

test('el perfil público muestra progreso y colección pero nunca recursos', async () => {
  const { token, username, unitId } = await playerWithUnit();
  await conquer(username, 2);
  await prisma.userInventory.update({ where: { id: unitId }, data: { level: 7, stars: 2 } });

  const other = await register();
  const res = await call('GET', `/players/${username}`, undefined, other.token);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const p = res.body.data;
  assert.equal(p.username, username);
  assert.equal(p.stats.provinces, 2);
  assert.equal(p.stats.collection, 1);
  assert.equal(p.stats.totalStars, 2);
  assert.equal(p.topUnits[0].level, 7);
  assert.ok(p.rankings.infection.position >= 1);

  const serialized = JSON.stringify(p);
  for (const secret of ['coins', 'gems', 'passwordHash', 'password_hash', 'campResources', 'foodHeals', '"id"']) {
    assert.ok(!serialized.includes(secret), `el perfil no debe incluir ${secret}`);
  }
  assert.equal((await call('GET', `/players/${username}`, undefined, token)).status, 200);
});

test('un jugador inexistente o sin starter responde 404', async () => {
  const { token } = await playerWithUnit();
  assert.equal((await call('GET', '/players/no_existe_este_jugador', undefined, token)).status, 404);
  const noStarter = await register();
  assert.equal((await call('GET', `/players/${noStarter.username}`, undefined, token)).status, 404);
});
