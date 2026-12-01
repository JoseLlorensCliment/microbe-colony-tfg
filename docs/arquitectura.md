# Arquitectura

## Vista general

Aplicación web en tres capas desplegada con Docker Compose. El navegador solo habla con **nginx**, que sirve la SPA y reenvía `/api` al backend; la base de datos no se expone fuera de la red interna salvo para desarrollo.

```mermaid
flowchart LR
  subgraph Cliente["Navegador"]
    SPA["SPA React 18 + Vite<br/>Tailwind · SVG procedural"]
  end

  subgraph Docker["Docker Compose"]
    NGINX["nginx<br/>:80"]
    subgraph API["Backend Node.js + Express"]
      MW["Middlewares<br/>helmet · CORS · rate limit · JWT"]
      R["Rutas /api/v1"]
      C["Controladores<br/>validación (zod) y HTTP"]
      S["Servicios<br/>reglas de negocio"]
      E["Motores puros<br/>combate · recompensas · campamento · gacha"]
      DOCS["Swagger UI<br/>/api/docs"]
    end
    DB[("PostgreSQL 16<br/>volumen pgdata")]
  end

  GEM["Google Gemini API"]

  SPA -- "HTTP / JSON" --> NGINX
  NGINX -- "estáticos" --> SPA
  NGINX -- "/api/*" --> MW --> R --> C --> S
  S --> E
  S -- "Prisma ORM<br/>transacciones ACID" --> DB
  S -- "chat con IA" --> GEM
  R -.-> DOCS
```

## Capas del backend

| Capa | Carpeta | Responsabilidad |
|------|---------|-----------------|
| Rutas | `src/routes` | Mapa de endpoints y qué rutas exigen JWT. |
| Middlewares | `src/middlewares` | Autenticación, cabeceras de seguridad, límites de peticiones, 404 y errores. |
| Controladores | `src/controllers` | Traducen HTTP ↔ servicios: validan la entrada y eligen el código de estado. |
| Servicios | `src/services/*Service.ts` | Reglas de negocio y acceso a datos dentro de transacciones de Prisma. |
| Lógica pura | `contagionEngine`, `rewardFormula`, `campFormula`, selección del gacha | Cálculos deterministas sin base de datos, probados con tests unitarios. |
| Datos | `prisma/` | Esquema, migraciones versionadas y datos iniciales (seed). |

Separar la **lógica pura** de los servicios permite probar las reglas del juego (combate, pity, progresión, producción) sin base de datos, y que el servidor sea la única autoridad: el cliente solo envía intenciones y el servidor valida y resuelve.

## Flujo de un turno de combate táctico

```mermaid
sequenceDiagram
  actor J as Jugador
  participant F as SPA
  participant A as API (Express)
  participant S as TacticalBattleService
  participant M as contagionEngine (puro)
  participant D as PostgreSQL

  J->>F: Elige acción (p. ej. infectar)
  F->>A: POST /battles/{id}/action {type}
  A->>A: Verifica JWT y límite de peticiones
  A->>S: act(userId, battleId, acción)
  S->>D: BEGIN · lee combate y jugador
  S->>M: playRound(estado, acción)
  M-->>S: nuevo estado + respuesta del médico rival
  alt combate terminado
    S->>D: recompensas, EXP, progreso de historia
  end
  S->>D: guarda estado · COMMIT
  S-->>A: estado actualizado
  A-->>F: 200 { data }
  F-->>J: Animación del turno e intención del rival
```

## Flujo de una invocación del gacha

```mermaid
sequenceDiagram
  actor J as Jugador
  participant A as API
  participant G as GachaService
  participant D as PostgreSQL

  J->>A: POST /gacha/summon {preferredPayment}
  A->>G: pullGacha(userId)
  G->>D: BEGIN · lee jugador
  G->>G: Elige pago (sobre gratis → gemas → monedas)
  G->>G: RNG ponderado con soft pity (≥45) y hard pity (75)
  G->>D: descuenta coste · actualiza pity
  alt personaje repetido
    G->>D: duplicates + 1
  else personaje nuevo
    G->>D: crea unidad con semilla procedural
  end
  G->>D: COMMIT
  G-->>A: resultado
  A-->>J: 200 { data }
```

## Modelo de datos

El diagrama entidad-relación completo se genera desde el esquema de Prisma: ver [modelo-datos.md](modelo-datos.md).
