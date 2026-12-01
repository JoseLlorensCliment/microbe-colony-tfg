import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDataModelDoc } from '../src/docs/erDiagram';

/* Regenera docs/modelo-datos.md a partir del esquema de Prisma */
const out = join(__dirname, '..', '..', 'docs', 'modelo-datos.md');
writeFileSync(out, buildDataModelDoc());
console.log('Diagrama ER generado en', out);
