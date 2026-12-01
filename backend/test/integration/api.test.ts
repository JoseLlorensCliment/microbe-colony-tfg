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
