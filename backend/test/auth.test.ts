import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { authenticateJWT, AuthenticatedRequest } from '../src/middlewares/authMiddleware';
import { getJwtSecret } from '../src/lib/config';

/* Pruebas del middleware JWT y de la configuración del secreto */

function run(authorization?: string) {
  const req = { headers: authorization ? { authorization } : {} } as AuthenticatedRequest;
  const res: any = { statusCode: 200, body: undefined };
  res.status = (code: number) => {
    res.statusCode = code;
    return res;
  };
  res.json = (body: unknown) => {
    res.body = body;
    return res;
  };
  let nextCalled = false;
  authenticateJWT(req, res, () => {
    nextCalled = true;
  });
  return { req, res, nextCalled };
}

beforeEach(() => {
  process.env.JWT_SECRET = 'secreto-de-prueba';
  delete process.env.NODE_ENV;
});

test('sin cabecera Authorization responde 401', () => {
  const { res, nextCalled } = run();
  assert.equal(res.statusCode, 401);
  assert.equal(nextCalled, false);
});

test('una cabecera sin esquema Bearer responde 401', () => {
  assert.equal(run('Basic abc').res.statusCode, 401);
});

test('un token firmado con otro secreto responde 403', () => {
  const token = jwt.sign({ userId: 'u1', username: 'ana' }, 'otro-secreto');
  const { res, nextCalled } = run(`Bearer ${token}`);
  assert.equal(res.statusCode, 403);
  assert.equal(nextCalled, false);
});

test('un token caducado responde 403', () => {
  const token = jwt.sign({ userId: 'u1', username: 'ana', exp: Math.floor(Date.now() / 1000) - 10 }, getJwtSecret());
  assert.equal(run(`Bearer ${token}`).res.statusCode, 403);
});

test('un token válido deja pasar y expone el usuario en la petición', () => {
  const token = jwt.sign({ userId: 'u1', username: 'ana' }, getJwtSecret());
  const { req, nextCalled } = run(`Bearer ${token}`);
  assert.equal(nextCalled, true);
  assert.equal(req.user?.userId, 'u1');
  assert.equal(req.user?.username, 'ana');
});

test('el secreto se lee en cada uso y no al importar el módulo', () => {
  process.env.JWT_SECRET = 'cambiado';
  const token = jwt.sign({ userId: 'u2', username: 'bea' }, 'cambiado');
  assert.equal(run(`Bearer ${token}`).nextCalled, true);
});

test('en producción es obligatorio definir JWT_SECRET', () => {
  delete process.env.JWT_SECRET;
  process.env.NODE_ENV = 'production';
  assert.throws(() => getJwtSecret(), /JWT_SECRET/);
});
