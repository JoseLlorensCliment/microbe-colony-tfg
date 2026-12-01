import { Prisma } from '@prisma/client';

/*
 * Genera el diagrama entidad-relación (Mermaid) a partir del modelo de Prisma,
 * para que la documentación nunca se desincronice del esquema real.
 *   npm run docs:er   → escribe docs/modelo-datos.md
 */

type Field = (typeof Prisma.dmmf.datamodel.models)[number]['fields'][number];

const scalarType = (f: Field) => (f.kind === 'enum' ? f.type : f.type.toLowerCase());

function fieldLine(model: (typeof Prisma.dmmf.datamodel.models)[number], f: Field): string {
  const keys: string[] = [];
  if (f.isId) keys.push('PK');
  if (model.fields.some((r) => r.relationFromFields?.includes(f.name))) keys.push('FK');
  if (f.isUnique) keys.push('UK');
  const column = f.dbName ?? f.name;
  return `    ${scalarType(f)} ${f.name}${keys.length ? ' ' + keys.join(',') : ''}${column !== f.name ? ` "${column}"` : ''}`;
}

export function buildErDiagram(): string {
  const models = Prisma.dmmf.datamodel.models;
  const lines: string[] = ['erDiagram'];

  // Relaciones: se dibujan desde el lado que tiene la clave foránea
  for (const model of models) {
    for (const f of model.fields) {
      if (f.kind !== 'object' || !f.relationFromFields?.length) continue;
      const target = models.find((m) => m.name === f.type)!;
      const back = target.fields.find((b) => b.relationName === f.relationName && b !== f);
      const optional = !f.isRequired;
      // target ||--o{ model   (uno a muchos)   ·   target ||--o| model (uno a uno)
      const many = back?.isList ?? true;
      const left = optional ? '|o' : '||';
      const right = many ? 'o{' : 'o|';
      lines.push(`  ${target.name} ${left}--${right} ${model.name} : "${f.name}"`);
    }
  }

  for (const model of models) {
    lines.push(`  ${model.name} {`);
    for (const f of model.fields) {
      if (f.kind === 'object') continue;
      lines.push(fieldLine(model, f));
    }
    lines.push('  }');
  }
  return lines.join('\n');
}

export function buildDataModelDoc(): string {
  const enums = Prisma.dmmf.datamodel.enums
    .map((e) => `| \`${e.name}\` | ${e.values.map((v) => `\`${v.name}\``).join(', ')} |`)
    .join('\n');
  const tables = Prisma.dmmf.datamodel.models
    .map((m) => `| \`${m.name}\` | \`${m.dbName ?? m.name}\` | ${m.fields.filter((f) => f.kind !== 'object').length} |`)
    .join('\n');

  return `# Modelo de datos

> Documento generado automáticamente a partir de \`backend/prisma/schema.prisma\` con \`npm run docs:er\`.
> No lo edites a mano: un test comprueba que está sincronizado con el esquema.

## Diagrama entidad-relación

\`\`\`mermaid
${buildErDiagram()}
\`\`\`

## Tablas

| Modelo | Tabla | Columnas |
|--------|-------|----------|
${tables}

## Enumerados

| Enumerado | Valores |
|-----------|---------|
${enums}
`;
}
