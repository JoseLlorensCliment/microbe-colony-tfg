# Microbe Colony: Gacha Incremental, Warfare & Campamento - Proyecto TFG

[![CI](https://github.com/JoseLlorensCliment/microbe-colony-tfg/actions/workflows/ci.yml/badge.svg)](https://github.com/JoseLlorensCliment/microbe-colony-tfg/actions/workflows/ci.yml)

Este proyecto implementa la arquitectura y código base para una aplicación web Full-Stack centrada en un **Sistema Gacha Incremental de Patógenos Biológicos, Combates Celulares Simulados y Gestión de Campamento**. Ha sido diseñado bajo estándares de alta calidad técnica orientados a un **Trabajo de Fin de Grado (TFG)** en Ingeniería Informática.

---

## 🛠️ Stack Tecnológico

- **Frontend**: React 18 (Vite) + TypeScript + Tailwind CSS (SPA Dashboard).
- **Backend**: Node.js + Express + TypeScript (API RESTful).
- **Base de Datos**: PostgreSQL con **Prisma ORM**.
- **Generación Procedural**: Motor vectorial SVG determinista por semillas para renderizado de avatares (estilo *headdds*).
- **Inteligencia Artificial**: Integración con **Gemini API** para conversación interactiva con la personalidad de cada patógeno.
- **Seguridad**: Autenticación JWT + Hasheado Bcrypt de contraseñas, cabeceras `helmet`, limitación de peticiones y validación de entrada con `zod` (ver [Seguridad del backend](#-seguridad-del-backend)).
- **Transaccionalidad**: Prisma Interactive Transactions (`$transaction`) para consistencia ACID.
- **Despliegue**: Orquestación en contenedores Docker y Docker Compose (`db`, `backend`, `frontend`).

---

## 🏗️ Arquitectura y documentación

```mermaid
flowchart LR
  SPA["SPA React"] -- "HTTP/JSON" --> NGINX["nginx :80"]
  NGINX -- "/api/*" --> API["API Express<br/>rutas → controladores → servicios"]
  API --> PURE["Lógica pura<br/>combate · gacha · recompensas"]
  API -- "Prisma" --> DB[("PostgreSQL")]
  API -- "chat" --> GEM["Gemini"]
```

| Documento | Contenido |
|-----------|-----------|
| [docs/arquitectura.md](docs/arquitectura.md) | Componentes, capas del backend y diagramas de secuencia (turno de combate e invocación del gacha). |
| [docs/modelo-datos.md](docs/modelo-datos.md) | Diagrama entidad-relación, tablas y enumerados, **generado desde `schema.prisma`** con `npm run docs:er`. |
| **Swagger UI** en `http://localhost/api/docs` | Documentación interactiva de los 28 endpoints (OpenAPI 3.0) con opción de probarlos. JSON en `/api/docs/openapi.json`. |

Un test comprueba que la especificación OpenAPI y las rutas de Express coinciden, y otro que el diagrama ER está al día con el esquema.

---

## 🦠 Mecánicas y Lógica de Negocio Implementadas

### 1. Sistema de Afinidad de Patógenos (Ventaja Elemental)
Círculo de efectividad biológica con multiplicador de daño x1.5 / x0.7:
- **VIRAL** vence a **FÚNGICO** (infiltración y lisis celular).
- **FÚNGICO** vence a **BACTERIANO** (secreción de micotoxinas y antibióticos).
- **BACTERIANO** vence a **VIRAL** (pared celular de peptidoglicano y bloqueo de fagos).

### 2. Modo Historia y Mundos Celulares
- Mapeado por mundos temáticos:
  - **Mundo 1: Cripta Pulmonar (Viral)**
  - **Mundo 2: Ciénaga Micótica (Fúngica)**
  - **Mundo 3: Necrópolis Celular (Bacteriana)**
- Cada mundo cuenta con etapas progresivas y culmina en un **Jefe de Mundo**.
- Al derrotar al Jefe de Mundo se desbloquea el siguiente mundo y se otorga **1 Sobre de Monstruo Gratis** al jugador.

### 3. Combate Táctico por Turnos (dirigido por el jugador)
- Al desplegar un escuadrón se elige entre **Combatir ahora** (táctico) o **Expedición automática** (simulación con tiempo de espera).
- En cada turno el monstruo activo elige: **Atacar** (+1 ATP), **Habilidad de tipo** (3 ATP), **Defender** (½ daño, +2 ATP) o **Suero** (gasta una curación del inventario, máx. 2 por combate).
  - Viral — *Replicación vírica*: dos golpes e infección que daña durante 3 turnos.
  - Bacteriano — *Biopelícula*: escudo para todo el equipo y provoca al enemigo.
  - Fúngico — *Nube de esporas*: cura al equipo y debilita el ataque enemigo.
- El enemigo **anuncia su próxima acción** (objetivo y daño estimado, o un *brote* que golpea a todos cada 3 acciones); los jefes se enfurecen por debajo del 35% de vida.
- Autoridad del servidor: el estado se guarda en `TacticalBattle`, cada acción se valida en `tacticalEngine.ts` (lógica pura) y la partida puede reanudarse si se cierra la ventana.

### 3b. Simulador Visual de Combates Automáticos
- Despliegue de escuadrones tácticos de **1 a 3 monstruos**.
- Simulación determinista en servidor con cálculo de iniciativa por velocidad, golpes críticos, ventajas de tipo y absorción de defensa.
- Visor interactivo en frontend con barras de vida animadas, selector de velocidad (1x, 2x, 4x, saltar), narrativa de cada turno y pantalla de victoria/derrota.

### 4. Zona de Campamento e Instalaciones
- Cuatro instalaciones construibles y mejorables con materiales y monedas:
  - **Enfermería Bio-Regenerativa**: producción pasiva de raciones medicinales.
  - **Extractor de Biomasa**: acumulación continua de monedas y recursos de campamento.
  - **Incubadora de Entrenamiento**: potenciador de experiencia de expediciones.
  - **Torre de Mando**: optimización de despliegues.

### 5. Generador Procedural de Criaturas (SVG Vectorial)
- Cada monstruo posee una semilla determinista (`seed`) que genera su anatomía según el tipo de patógeno:
  - **Viral**: coronavirus con espículas, bacteriófago o virión espinoso.
  - **Bacteriano**: bacilo con flagelos, coco con pili o cadena de estreptococos.
  - **Fúngico**: seta moteada, bejín que libera esporas o moho con hifas.
- Ojos (1–3, redondos, de reptil, luminosos, somnolientos…), boca, orgánulos internos y paleta también salen de la semilla. La rareza añade aura, partículas orbitando (Épico) y halo dorado (Legendario).
- Al ser SVG + CSS no consume contextos WebGL, así que se pueden pintar cientos de avatares a la vez.
- Galería de desarrollo sin backend en `http://localhost:5173/#galeria` (incluye un combate de demostración).

### Sistema visual
- Temática de **laboratorio de bioseguridad**: fondo de tejido hexagonal, paneles tipo portaobjetos y acento verde bioluminiscente.
- Colores únicos por tipo definidos en `frontend/src/theme.ts` (Viral carmesí, Bacteriano cian, Fúngico violeta) y componentes compartidos en `frontend/src/components/ui.tsx`.
- La base es una **colonia isométrica en SVG** (falso 3D estilo juego de construir base) con edificios de laboratorio (módulos, biorreactores, cristal y metal) de contorno grueso y acentos bioluminiscentes. Los monstruos del jugador pasean por ella.
- **Evolución visual**: cada instalación cambia de forma en 4 fases según su nivel (Brote 1-2, Cultivo 3-5, Colonia 6-8, Ápice 9-10) y la colonia entera crece en 4 etapas según la suma de niveles (la isla se amplía y aparecen cristales, valla de hifas, farolas, árboles-hongo…). Previsualización sin backend en `/#galeria`.

### 6. Chat con Inteligencia Artificial (Gemini)
- Endpoint dedicado `POST /api/v1/chat/:unitId/send`.
- Adapta la personalidad del monstruo a su tipo de patógeno, rareza, nivel de experiencia y estado de salud actual.

### 7. Armería y Equipamiento
- Armas y armaduras equipables (+ATQ, +DEF, +HP) comprables en el mercado con monedas y materiales de campamento.

### 8. Ascensión con duplicados
- Cada duplicado obtenido en la Incubadora da **60 EXP** y un **fragmento de ascensión** de ese monstruo.
- Subir de ★n a ★n+1 cuesta **n+1 fragmentos y 200·(n+1) monedas** (15 duplicados para llegar a ★5). Cada estrella desbloquea una mejora de combate acumulativa: ★1 +1 PV · ★2 +1 carga inicial · ★3 +1 daño · ★4 +1 PV · ★5 +1 carga máxima.
- Con ★5 los duplicados se convierten en **10 gemas**, así ninguna tirada se desperdicia.
- La lógica es pura (`services/ascension.ts`) y la operación usa actualizaciones condicionales para que dos peticiones simultáneas no gasten dos veces los mismos fragmentos.

### 9. Recompensa diaria y primeros pasos
- **Recompensa diaria con racha**: ciclo de 7 días (monedas → curación → gemas → materiales → potenciador → gemas → **sobre gratis**). Saltarse un día reinicia la racha. Los días se cuentan en la hora de España (`Europe/Madrid`) para que el cambio de día coincida con la medianoche del jugador. Se abre sola al entrar si hay recompensa pendiente.
- **Primeros pasos**: seis misiones de introducción (infectar una provincia, abrir un sobre, mejorar un edificio, equipar un objeto, hablar con un monstruo…) que **se deducen del estado real del jugador**, sin registrar eventos. Cada paso lleva a su sección y completarlos todos da **100 gemas** una sola vez.
- Lógica pura en `services/dailyReward.ts` y `services/onboarding.ts`; los cobros usan actualizaciones condicionales para no pagarse dos veces.

### 10. Clasificación y perfiles
- Tres clasificaciones: **Infección** (provincias infectadas), **Colección** (especímenes distintos) y **Poder** (suma de niveles). Se muestran los 10 primeros y siempre la posición del propio jugador.
- Se calculan en una sola consulta con la función de ventana **`RANK() OVER (ORDER BY value DESC)`** de PostgreSQL, así que los empates comparten puesto. La métrica se elige de una lista blanca de fragmentos SQL fijos, sin interpolar texto del usuario.
- **Perfil público** (desde el ranking o el avatar de la cabecera): provincias, continentes, colección, legendarios, estrellas, racha, cepa favorita, los 3 mejores especímenes y el puesto en cada clasificación. Nunca muestra recursos ni identificadores internos.

---

## 🔒 Seguridad del backend

| Medida | Detalle |
|--------|---------|
| Autenticación | JWT firmado con `JWT_SECRET` (obligatorio en producción, nunca en el repositorio) y contraseñas con bcrypt. |
| Cabeceras HTTP | `helmet` en la API (`nosniff`, `frameguard`, HSTS, sin `X-Powered-By`) y cabeceras equivalentes en nginx para la SPA. |
| CORS | Cerrado por defecto: el frontend usa el mismo origen (proxy de Vite / nginx). Orígenes externos solo vía `CORS_ORIGINS`. |
| Limitación de peticiones | 300 peticiones/min por IP en la API, 10 logins **fallidos** cada 15 min, 20 registros/hora y 20 mensajes/min al chat con IA (cada uno consume la API de Gemini). Responde `429` con cabeceras `RateLimit` estándar. |
| IP real tras el proxy | nginx sobrescribe `X-Forwarded-For` y el backend confía solo en ese salto (`TRUST_PROXY=1`), así que el cliente no puede falsear su IP. El puerto 4000 solo se publica en `127.0.0.1`. |
| Validación de entrada | `zod` en registro/login (formato de usuario, longitudes compatibles con bcrypt), mensajes del chat de 500 caracteres como máximo y cuerpos JSON de 100 kB como máximo. |
| Errores | Las reglas de negocio devuelven su mensaje, pero los errores internos (Prisma, base de datos) se registran en el servidor y el cliente recibe un mensaje genérico. Las rutas inexistentes y el JSON mal formado responden en JSON (`404`/`400`). |

Las pruebas de `backend/test/integration/security.test.ts` verifican cada una de estas medidas.

---

## 🚀 Despliegue y Ejecución

### Opción A: Despliegue Completo con Docker Compose (Recomendado)

```bash
cp .env.example .env   # y rellena JWT_SECRET (obligatorio) y GEMINI_API_KEY (opcional)
docker compose up --build -d
```
- **Frontend SPA**: `http://localhost` (Puerto 80)
- **Backend API**: `http://localhost/api/v1` (a través de nginx; también `http://localhost:4000/api/v1` desde la propia máquina)
- **Documentación de la API (Swagger UI)**: `http://localhost/api/docs`
- **Base de Datos PostgreSQL**: `localhost:5433` (internamente en `db:5432`)

**Persistencia de datos.** Al arrancar, el backend aplica las migraciones pendientes (`prisma migrate deploy`) y ejecuta el seed, que solo carga datos si la base de datos está vacía. Las cuentas y el progreso se conservan entre reinicios en el volumen `pgdata`.

- **Tras cambiar el código o el esquema**, reconstruye las imágenes con `docker compose up --build -d`. Se aplicarán solo las migraciones nuevas.
- **Tras cambiar el mapa del modo historia** (`prisma/storyData.ts`): `docker compose exec backend node dist/prisma/resetStory.js`. Regenera mundos y misiones y reinicia solo el progreso de historia.
- **Reinicio completo de la base de datos** (borra usuarios): `docker compose run --rm -e SEED_RESET=true backend sh -c "npx prisma db seed"`.

### Opción B: Ejecución en Desarrollo Local

1. **Backend**:
   ```bash
   cd backend
   npm install
   npx prisma generate
   npx prisma migrate deploy
   npm run build && npx prisma db seed
   npm run dev
   ```

2. **Frontend**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Accede a `http://localhost:5173`.

### Cambios en el esquema de la base de datos (migraciones)

El esquema evoluciona mediante **migraciones versionadas** en `backend/prisma/migrations/` (la primera, `0_init`, crea el esquema completo). Para modificarlo:

1. Edita `backend/prisma/schema.prisma`.
2. Genera la migración contra tu base de datos local: `npm run prisma:migrate -- --name descripcion_del_cambio`.
3. Revisa el SQL generado y súbelo al repositorio junto con el cambio del esquema.

Docker y el CI aplican las migraciones con `prisma migrate deploy`. Además, el CI comprueba que las migraciones reproducen exactamente `schema.prisma`, así que falla si se cambia el esquema sin crear su migración.

> Una base de datos creada antes de existir las migraciones (con `db push`) se adopta una sola vez, tras comprobar con `npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma` que no hay diferencias, mediante `npx prisma migrate resolve --applied 0_init`.

---

## 🧪 Pruebas e Integración Continua

| Tipo | Comando (en `backend/`) | Qué cubre |
|------|------|-----------|
| Unitarias | `npm test` | Motor de combate Contagio, curva de EXP y recompensas, RNG del gacha (soft/hard pity), fórmulas del campamento, middleware JWT, filtrado de errores y sincronización de la documentación (OpenAPI y diagrama ER). No necesitan base de datos. |
| Integración | `npm run test:integration` | API REST real contra PostgreSQL: registro/login, rutas protegidas, selección de starter, invocaciones y medidas de seguridad (cabeceras, CORS, límites, validación y errores). Requieren `DATABASE_URL` con el seed cargado y solo borran los usuarios que crean. |
| Tipos | `npm run typecheck` | Compilación estricta de `src/` y `test/`. |

El workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) se ejecuta en cada push y pull request:
1. **Backend**: tipos, tests unitarios, build y tests de integración sobre un PostgreSQL 16 de servicio.
2. **Frontend**: `tsc` + build de Vite.
3. **Docker**: construcción de las imágenes de `docker compose`.
