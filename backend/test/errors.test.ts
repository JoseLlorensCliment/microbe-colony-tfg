import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { Prisma } from '@prisma/client';
import { publicErrorMessage } from '../src/lib/errors';

/* Pruebas del filtrado de mensajes de error que llegan al cliente */

test('los errores de negocio conservan su mensaje', () => {
  assert.equal(publicErrorMessage(new Error('Gemas insuficientes'), 'fallback'), 'Gemas insuficientes');
});

test('los errores de Prisma se sustituyen por el mensaje genérico', () => {
  const log = mock.method(console, 'error', () => {});
  const prismaError = new Prisma.PrismaClientKnownRequestError(
    'Invalid `tx.world.findFirst()` invocation in C:\\ruta\\interna.ts: column does not exist',
    { code: 'P2022', clientVersion: '5.22.0' }
  );
  assert.equal(publicErrorMessage(prismaError, 'Error al obtener mundos'), 'Error al obtener mundos');
  assert.equal(log.mock.callCount(), 1, 'el detalle se registra en el servidor');
  log.mock.restore();
});

test('los valores que no son Error usan el mensaje genérico', () => {
  const log = mock.method(console, 'error', () => {});
  assert.equal(publicErrorMessage('cadena', 'fallback'), 'fallback');
  assert.equal(publicErrorMessage(undefined, 'fallback'), 'fallback');
  assert.equal(publicErrorMessage(new Error(''), 'fallback'), 'fallback');
  log.mock.restore();
});
