import { test } from 'node:test';
import assert from 'node:assert/strict';
import apiRouter from '../src/routes/api';
import { openApiSpec } from '../src/docs/openapi';

/*
 * Mantiene sincronizada la documentación OpenAPI con las rutas reales de Express:
 * si se añade, elimina o protege una ruta sin actualizar la especificación, este test falla.
 */

interface RouteInfo {
  key: string;
  secured: boolean;
}

function expressRoutes(): RouteInfo[] {
  const routes: RouteInfo[] = [];
  for (const layer of (apiRouter as any).stack) {
    if (!layer.route) continue;
    // Express usa `:param` y OpenAPI `{param}`
    const path = (layer.route.path as string).replace(/:(\w+)/g, '{$1}');
    const secured = layer.route.stack.some((h: any) => h.name === 'authenticateJWT');
    for (const method of Object.keys(layer.route.methods)) {
      routes.push({ key: `${method.toUpperCase()} ${path}`, secured });
    }
  }
  return routes;
}

function documentedRoutes(): RouteInfo[] {
  const routes: RouteInfo[] = [];
  for (const [path, item] of Object.entries(openApiSpec.paths)) {
    for (const [method, op] of Object.entries(item as Record<string, any>)) {
      routes.push({ key: `${method.toUpperCase()} ${path}`, secured: Array.isArray(op.security) && op.security.length > 0 });
    }
  }
  return routes;
}

test('todas las rutas de la API están documentadas', () => {
  const documented = new Set(documentedRoutes().map((r) => r.key));
  const missing = expressRoutes().filter((r) => !documented.has(r.key)).map((r) => r.key);
  assert.deepEqual(missing, [], `rutas sin documentar: ${missing.join(', ')}`);
});

test('la documentación no describe rutas que no existen', () => {
  const real = new Set(expressRoutes().map((r) => r.key));
  const extra = documentedRoutes().filter((r) => !real.has(r.key)).map((r) => r.key);
  assert.deepEqual(extra, [], `rutas documentadas inexistentes: ${extra.join(', ')}`);
});

test('las rutas protegidas con JWT figuran como seguras en la documentación', () => {
  const documented = new Map(documentedRoutes().map((r) => [r.key, r.secured]));
  const mismatched = expressRoutes()
    .filter((r) => documented.get(r.key) !== r.secured)
    .map((r) => `${r.key} (JWT en Express: ${r.secured})`);
  assert.deepEqual(mismatched, []);
});

test('todas las referencias $ref apuntan a esquemas definidos', () => {
  const schemas = new Set(Object.keys(openApiSpec.components.schemas));
  const refs = JSON.stringify(openApiSpec).match(/#\/components\/schemas\/\w+/g) ?? [];
  const broken = [...new Set(refs)].map((r) => r.split('/').pop()!).filter((name) => !schemas.has(name));
  assert.deepEqual(broken, [], `esquemas inexistentes: ${broken.join(', ')}`);
});

test('cada parámetro de ruta está declarado en su operación', () => {
  const problems: string[] = [];
  for (const [path, item] of Object.entries(openApiSpec.paths)) {
    const params = [...path.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
    for (const [method, op] of Object.entries(item as Record<string, any>)) {
      const declared = (op.parameters ?? []).filter((p: any) => p.in === 'path').map((p: any) => p.name);
      for (const p of params) if (!declared.includes(p)) problems.push(`${method.toUpperCase()} ${path}: falta {${p}}`);
    }
  }
  assert.deepEqual(problems, []);
});
