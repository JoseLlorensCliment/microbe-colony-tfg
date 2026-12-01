import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp, AppOptions } from '../../src/app';
import { prisma } from '../../src/lib/prisma';

/*
 * Pruebas de las protecciones del backend: cabeceras de seguridad, CORS, límites de
 * peticiones, validación de entrada y respuestas de error. Cada servidor tiene sus
 * propios contadores, así que los límites bajos de estas pruebas no afectan a las demás.
 */

const servers: Server[] = [];
const createdUsernames: string[] = [];

async function start(options: AppOptions = {}) {
  const server = createApp(options).listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  servers.push(server);
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return (path: string, init: RequestInit & { json?: unknown } = {}) =>
    fetch(`${base}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init.headers as Record<string, string>) },
      body: init.json === undefined ? init.body : JSON.stringify(init.json)
    });
}

const uniqueName = () => {
  const name = `sec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  createdUsernames.push(name);
  return name;
};

let call: Awaited<ReturnType<typeof start>>;

before(async () => {
  delete process.env.CORS_ORIGINS;
  call = await start();
});

after(async () => {
  await prisma.user.deleteMany({ where: { username: { in: createdUsernames } } });
  await prisma.$disconnect();
  await Promise.all(servers.map((s) => new Promise((resolve) => s.close(resolve))));
});

test('añade cabeceras de seguridad y oculta X-Powered-By', async () => {
  const res = await call('/health');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(res.headers.get('x-frame-options'));
  assert.equal(res.headers.get('x-powered-by'), null);
});

test('por defecto no se autoriza ningún origen externo (CORS)', async () => {
  const res = await call('/api/v1/starter/options', { headers: { Origin: 'https://sitio-ajeno.example' } });
  assert.equal(res.headers.get('access-control-allow-origin'), null);
});

test('CORS_ORIGINS autoriza solo los orígenes indicados', async () => {
  process.env.CORS_ORIGINS = 'https://profesor.example, https://otro.example';
  const local = await start();
  delete process.env.CORS_ORIGINS;

  const allowed = await local('/api/v1/starter/options', { headers: { Origin: 'https://profesor.example' } });
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://profesor.example');

  const denied = await local('/api/v1/starter/options', { headers: { Origin: 'https://sitio-ajeno.example' } });
  assert.equal(denied.headers.get('access-control-allow-origin'), null);
});

test('las rutas inexistentes responden 404 en JSON', async () => {
  const res = await call('/api/v1/no-existe');
  assert.equal(res.status, 404);
  assert.match(((await res.json()) as any).error, /no encontrada/);
});

test('un JSON mal formado responde 400 en JSON', async () => {
  const res = await call('/api/v1/auth/login', { method: 'POST', body: '{"username": ' });
  assert.equal(res.status, 400);
  assert.match(((await res.json()) as any).error, /JSON/);
});

test('un cuerpo de más de 100 kB responde 413', async () => {
  const res = await call('/api/v1/auth/login', { method: 'POST', json: { username: 'x', password: 'y'.repeat(150_000) } });
  assert.equal(res.status, 413);
});

test('el registro valida el formato del nombre de usuario', async () => {
  const res = await call('/api/v1/auth/register', { method: 'POST', json: { username: '<script>', password: 'secreto123' } });
  assert.equal(res.status, 400);
  assert.match(((await res.json()) as any).error, /solo puede contener/);

  const long = await call('/api/v1/auth/register', { method: 'POST', json: { username: 'a'.repeat(33), password: 'secreto123' } });
  assert.equal(long.status, 400);
});

test('el login bloquea tras demasiados intentos fallidos y los correctos no cuentan', async () => {
  const local = await start({ rateLimits: { failedLoginsPer15Min: 3 } });
  const username = uniqueName();
  const reg = await local('/api/v1/auth/register', { method: 'POST', json: { username, password: 'secreto123' } });
  assert.equal(reg.status, 201);

  for (let i = 0; i < 5; i++) {
    const ok = await local('/api/v1/auth/login', { method: 'POST', json: { username, password: 'secreto123' } });
    assert.equal(ok.status, 200, 'los inicios de sesión correctos no consumen el límite');
  }
  for (let i = 0; i < 3; i++) {
    const bad = await local('/api/v1/auth/login', { method: 'POST', json: { username, password: 'incorrecta' } });
    assert.equal(bad.status, 401);
  }
  const blocked = await local('/api/v1/auth/login', { method: 'POST', json: { username, password: 'secreto123' } });
  assert.equal(blocked.status, 429);
  assert.match(((await blocked.json()) as any).error, /Demasiados intentos/);
  assert.ok(blocked.headers.get('ratelimit'), 'informa del límite en las cabeceras estándar');
});

test('el registro está limitado por IP', async () => {
  const local = await start({ rateLimits: { registrationsPerHour: 2 } });
  for (let i = 0; i < 2; i++) {
    const res = await local('/api/v1/auth/register', { method: 'POST', json: { username: uniqueName(), password: 'secreto123' } });
    assert.equal(res.status, 201);
  }
  const blocked = await local('/api/v1/auth/register', { method: 'POST', json: { username: uniqueName(), password: 'secreto123' } });
  assert.equal(blocked.status, 429);
});

test('el chat rechaza mensajes demasiado largos y limita la frecuencia', async () => {
  const local = await start({ rateLimits: { chatMessagesPerMinute: 2 } });
  const reg = await local('/api/v1/auth/register', { method: 'POST', json: { username: uniqueName(), password: 'secreto123' } });
  const { token } = (await reg.json()) as any;
  const auth = { Authorization: `Bearer ${token}` };

  const tooLong = await local('/api/v1/chat/unidad-inexistente/send', { method: 'POST', headers: auth, json: { message: 'a'.repeat(501) } });
  assert.equal(tooLong.status, 400);
  assert.match(((await tooLong.json()) as any).error, /500 caracteres/);

  await local('/api/v1/chat/unidad-inexistente/send', { method: 'POST', headers: auth, json: { message: 'hola' } });
  const blocked = await local('/api/v1/chat/unidad-inexistente/send', { method: 'POST', headers: auth, json: { message: 'hola' } });
  assert.equal(blocked.status, 429);
});

test('los errores internos de base de datos no se filtran al cliente', async () => {
  const reg = await call('/api/v1/auth/register', { method: 'POST', json: { username: uniqueName(), password: 'secreto123' } });
  const { token } = (await reg.json()) as any;
  // Un byte nulo en el identificador provoca un error de PostgreSQL dentro de Prisma
  const res = await call('/api/v1/inventory/%00/heal', { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
  const body = (await res.json()) as any;
  assert.ok(res.status >= 400);
  assert.doesNotMatch(body.error, /prisma|invocation|\.ts|C:\\|\/app\//i);
});
