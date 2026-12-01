import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Prisma } from '@prisma/client';
import { buildDataModelDoc, buildErDiagram } from '../src/docs/erDiagram';

/* Comprueba que la documentación generada del modelo de datos está al día */

const normalize = (s: string) => s.replace(/\r\n/g, '\n');

test('docs/modelo-datos.md está sincronizado con schema.prisma (ejecuta `npm run docs:er`)', () => {
  const file = readFileSync(join(__dirname, '..', '..', 'docs', 'modelo-datos.md'), 'utf8');
  assert.equal(normalize(file), normalize(buildDataModelDoc()));
});

test('el diagrama ER incluye todas las entidades y una relación por cada clave foránea', () => {
  const diagram = buildErDiagram();
  for (const model of Prisma.dmmf.datamodel.models) {
    assert.match(diagram, new RegExp(`^  ${model.name} \\{$`, 'm'), `falta la entidad ${model.name}`);
  }
  const foreignKeys = Prisma.dmmf.datamodel.models.flatMap((m) => m.fields.filter((f) => f.relationFromFields?.length));
  const relations = diagram.split('\n').filter((l) => /--/.test(l));
  assert.equal(relations.length, foreignKeys.length);
});
