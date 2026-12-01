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
  server = createApp().listen(0);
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
