/*
 * Especificación OpenAPI 3.0 de la API REST de Microbe Colony.
 * Se sirve con Swagger UI en /api/docs y el JSON en /api/docs/openapi.json.
 * El test `test/integration/openapi.test.ts` comprueba que todas las rutas de
 * `routes/api.ts` están documentadas aquí y viceversa.
 */

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: object) => ({ 'application/json': { schema } });
const body = (schema: object, required = true) => ({ required, content: json(schema) });
const ok = (description: string, schema: object = ref('Mensaje')) => ({ description, content: json(schema) });
const envelope = (data: object, withMessage = false) => ({
  type: 'object',
  properties: { ...(withMessage ? { message: { type: 'string' } } : {}), data }
});
const err = (description: string) => ({ description, content: json(ref('Error')) });

const authErrors = {
  401: err('Falta el token JWT'),
  403: err('Token inválido o caducado')
};
const businessError = { 400: err('Petición inválida o regla de negocio incumplida (p. ej. recursos insuficientes)') };
const rateLimited = { 429: err('Límite de peticiones superado') };
const secured = [{ bearerAuth: [] }];
const pathId = (name: string, description: string) => ({ name, in: 'path', required: true, description, schema: { type: 'string', format: 'uuid' } });

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Microbe Colony API',
    version: '1.0.0',
    description:
      'API REST del juego gacha incremental de patógenos (TFG). Todas las rutas salvo registro, login y opciones de starter ' +
      'requieren un token JWT en la cabecera `Authorization: Bearer <token>`, obtenido en `/auth/register` o `/auth/login`.\n\n' +
      'Los errores siempre tienen la forma `{ "error": "mensaje" }`. La API aplica limitación de peticiones por IP ' +
      '(cabeceras `RateLimit` estándar y respuesta `429`).'
  },
  servers: [{ url: '/api/v1', description: 'Mismo origen (proxy de Vite en desarrollo, nginx en Docker)' }],
  tags: [
    { name: 'Autenticación' },
    { name: 'Starter', description: 'Elección del monstruo inicial' },
    { name: 'Gacha', description: 'Invocación de monstruos con sobres, gemas o monedas' },
    { name: 'Inventario', description: 'Monstruos del jugador: mejora, curación y potenciadores' },
    { name: 'Historia', description: 'Mundo, continentes y provincias del modo historia' },
    { name: 'Expediciones', description: 'Combate automático simulado en servidor' },
    { name: 'Combate táctico', description: 'Combate por turnos dirigido por el jugador' },
    { name: 'Campamento', description: 'Edificios y producción pasiva' },
    { name: 'Equipamiento', description: 'Armas, armaduras y accesorios' },
    { name: 'Chat IA', description: 'Conversación con los monstruos mediante Gemini' },
    { name: 'Tienda' },
    { name: 'Retención', description: 'Recompensa diaria con racha y misiones de primeros pasos' },
    { name: 'Comunidad', description: 'Clasificaciones y perfiles públicos de jugadores' }
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }
    },
    schemas: {
      Error: { type: 'object', required: ['error'], properties: { error: { type: 'string', example: 'Gemas insuficientes.' } } },
      Mensaje: { type: 'object', properties: { message: { type: 'string' }, data: { type: 'object' } } },
      DiseaseType: { type: 'string', enum: ['VIRAL', 'BACTERIAL', 'FUNGAL'] },
      Rarity: { type: 'string', enum: ['COMMON', 'RARE', 'EPIC', 'LEGENDARY'] },
      Credenciales: {
        type: 'object',
        required: ['username', 'password'],
        properties: {
          username: { type: 'string', minLength: 3, maxLength: 32, pattern: '^[a-zA-Z0-9_.-]+$', example: 'ComandanteTFG' },
          password: { type: 'string', minLength: 6, maxLength: 72, example: 'secreto123' }
        }
      },
      Usuario: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          username: { type: 'string' },
          coins: { type: 'integer', example: 1000 },
          gems: { type: 'integer', example: 100 },
          campResources: { type: 'integer', example: 50 },
          foodHeals: { type: 'integer', example: 5 },
          expBoosters: { type: 'integer', example: 2 },
          freePacks: { type: 'integer', example: 0 },
          hasStarterChosen: { type: 'boolean' },
          pityCounter: { type: 'integer', description: 'Tiradas seguidas sin legendario' }
        }
      },
      Sesion: {
        type: 'object',
        properties: { token: { type: 'string', description: 'JWT válido durante 24 horas' }, user: ref('Usuario') }
      },
      Personaje: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string' },
          rarity: ref('Rarity'),
          diseaseType: ref('DiseaseType'),
          description: { type: 'string', nullable: true },
          baseAttack: { type: 'integer' },
          baseDefense: { type: 'integer' },
          baseSpeed: { type: 'integer' },
          maxHp: { type: 'integer' }
        }
      },
      Unidad: {
        type: 'object',
        description: 'Monstruo en el inventario del jugador, con estadísticas ya escaladas por nivel y equipo',
        properties: {
          id: { type: 'string', format: 'uuid' },
          characterId: { type: 'string', format: 'uuid' },
          name: { type: 'string' },
          rarity: ref('Rarity'),
          diseaseType: ref('DiseaseType'),
          level: { type: 'integer' },
          experience: { type: 'integer' },
          currentHp: { type: 'integer' },
          maxHp: { type: 'integer' },
          duplicates: { type: 'integer', description: 'Fragmentos de ascensión (duplicados) sin usar' },
          stars: { type: 'integer', minimum: 0, maximum: 5 },
          ascension: ref('Ascension'),
          isBusy: { type: 'boolean', description: 'Está en una expedición o combate' },
          seed: { type: 'string', description: 'Semilla del avatar procedural' }
        }
      },
      Ascension: {
        type: 'object',
        description: 'Estado de ascensión: cada estrella cuesta n+1 duplicados y 200·(n+1) monedas y desbloquea una mejora de combate',
        properties: {
          stars: { type: 'integer', example: 2 },
          maxStars: { type: 'integer', example: 5 },
          fragments: { type: 'integer', example: 1 },
          nextCost: {
            type: 'object',
            nullable: true,
            description: 'null si ya tiene la ascensión máxima',
            properties: { fragments: { type: 'integer', example: 3 }, coins: { type: 'integer', example: 600 } }
          },
          nextBonus: { type: 'string', nullable: true, example: '+1 de daño al infectar' },
          unlocked: { type: 'array', items: { type: 'string' } }
        }
      },
      Lote: {
        type: 'object',
        description: 'Recursos que da una recompensa',
        properties: {
          coins: { type: 'integer' },
          gems: { type: 'integer' },
          campResources: { type: 'integer' },
          foodHeals: { type: 'integer' },
          expBoosters: { type: 'integer' },
          freePacks: { type: 'integer' }
        }
      },
      EstadoDiario: {
        type: 'object',
        properties: {
          canClaim: { type: 'boolean' },
          streak: { type: 'integer', description: 'Racha vigente (0 si se ha perdido)' },
          nextCycleDay: { type: 'integer', minimum: 1, maximum: 7 },
          streakIfClaimed: { type: 'integer' },
          nextReward: ref('Lote'),
          rewards: { type: 'array', minItems: 7, maxItems: 7, items: ref('Lote') }
        }
      },
      PrimerosPasos: {
        type: 'object',
        properties: {
          steps: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', example: 'conquer' },
                title: { type: 'string' },
                hint: { type: 'string' },
                target: { type: 'string', enum: ['story', 'camp', 'inventory', 'gacha', 'shop'] },
                done: { type: 'boolean' }
              }
            }
          },
          completed: { type: 'integer' },
          total: { type: 'integer' },
          allDone: { type: 'boolean' },
          rewardGems: { type: 'integer', example: 100 },
          rewardClaimed: { type: 'boolean' }
        }
      },
      EntradaRanking: {
        type: 'object',
        properties: {
          position: { type: 'integer', description: 'Puesto (los empates comparten puesto)' },
          username: { type: 'string' },
          value: { type: 'integer' },
          isMe: { type: 'boolean' }
        }
      },
      PerfilPublico: {
        type: 'object',
        description: 'Solo progreso y colección: nunca incluye recursos ni identificadores internos',
        properties: {
          username: { type: 'string' },
          memberSince: { type: 'string', format: 'date-time' },
          dailyStreak: { type: 'integer' },
          stats: {
            type: 'object',
            properties: {
              provinces: { type: 'integer' },
              totalProvinces: { type: 'integer' },
              continents: { type: 'integer' },
              totalContinents: { type: 'integer' },
              collection: { type: 'integer' },
              catalogSize: { type: 'integer' },
              legendaries: { type: 'integer' },
              totalStars: { type: 'integer' },
              totalLevels: { type: 'integer' },
              favoriteType: { ...ref('DiseaseType'), nullable: true }
            }
          },
          topUnits: {
            type: 'array',
            maxItems: 3,
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                rarity: ref('Rarity'),
                diseaseType: ref('DiseaseType'),
                level: { type: 'integer' },
                stars: { type: 'integer' },
                seed: { type: 'string' }
              }
            }
          },
          rankings: {
            type: 'object',
            properties: Object.fromEntries(
              ['infection', 'collection', 'power'].map((m) => [
                m,
                { type: 'object', nullable: true, properties: { position: { type: 'integer' }, value: { type: 'integer' } } }
              ])
            )
          }
        }
      },
      Invocacion: {
        type: 'object',
        properties: {
          obtainedCharacter: ref('Personaje'),
          isDuplicate: { type: 'boolean' },
          currentDuplicatesCount: { type: 'integer' },
          duplicateReward: {
            type: 'object',
            nullable: true,
            description: 'Un fragmento de ascensión, o 10 gemas si el monstruo ya tiene ★5',
            properties: { type: { type: 'string', enum: ['fragment', 'gems'] }, amount: { type: 'integer' } }
          },
          paymentMethod: { type: 'string', enum: ['free_pack', 'gems', 'coins'] },
          remainingCoins: { type: 'integer' },
          remainingGems: { type: 'integer' },
          remainingFreePacks: { type: 'integer' },
          pityCounter: { type: 'integer', description: 'Tiradas seguidas sin legendario (soft pity desde 45, garantizado en 75)' },
          inventoryItemId: { type: 'string', format: 'uuid' },
          seed: { type: 'string' }
        }
      },
      Edificio: {
        type: 'object',
        properties: {
          buildingId: { type: 'string', format: 'uuid' },
          name: { type: 'string' },
          type: { type: 'string', enum: ['INFIRMARY', 'BIO_EXTRACTOR', 'TRAINING_DOJO', 'COMMAND_POST'] },
          level: { type: 'integer' },
          maxLevel: { type: 'integer' },
          upgradeCost: { type: 'object', properties: { resources: { type: 'integer' }, coins: { type: 'integer' } } },
          pendingProduction: {
            type: 'object',
            properties: { coins: { type: 'integer' }, resources: { type: 'integer' }, food: { type: 'integer' }, elapsedMinutes: { type: 'integer' } }
          }
        }
      },
      Objeto: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string' },
          type: { type: 'string', enum: ['WEAPON', 'ARMOR', 'ACCESSORY'] },
          rarity: ref('Rarity'),
          bonusAttack: { type: 'integer' },
          bonusDefense: { type: 'integer' },
          bonusHp: { type: 'integer' },
          priceCoins: { type: 'integer' },
          priceResources: { type: 'integer' }
        }
      },
      Combate: {
        type: 'object',
        description: 'Estado del combate táctico: unidades, médico rival, intención anunciada y acciones disponibles',
        additionalProperties: true
      },
      MensajeChat: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          sender: { type: 'string', enum: ['USER', 'MONSTER'] },
          content: { type: 'string' },
          createdAt: { type: 'string', format: 'date-time' }
        }
      }
    }
  },
  paths: {
    '/auth/register': {
      post: {
        tags: ['Autenticación'],
        summary: 'Crea una cuenta y devuelve su token',
        requestBody: body(ref('Credenciales')),
        responses: { 201: ok('Cuenta creada', ref('Sesion')), 400: err('Datos inválidos o usuario ya registrado'), ...rateLimited }
      }
    },
    '/auth/login': {
      post: {
        tags: ['Autenticación'],
        summary: 'Inicia sesión',
        description: 'Tras 10 intentos fallidos en 15 minutos desde la misma IP se bloquea temporalmente (los correctos no cuentan).',
        requestBody: body(ref('Credenciales')),
        responses: { 200: ok('Sesión iniciada', ref('Sesion')), 400: err('Faltan datos'), 401: err('Credenciales inválidas'), ...rateLimited }
      }
    },
    '/auth/me': {
      get: {
        tags: ['Autenticación'],
        summary: 'Datos y recursos del jugador autenticado',
        security: secured,
        responses: { 200: ok('Jugador', ref('Usuario')), ...authErrors }
      }
    },
    '/starter/options': {
      get: {
        tags: ['Starter'],
        summary: 'Los tres monstruos iniciales (uno por tipo de patógeno)',
        responses: { 200: ok('Opciones', { type: 'array', items: ref('Personaje') }) }
      }
    },
    '/starter/select': {
      post: {
        tags: ['Starter'],
        summary: 'Elige el monstruo inicial (solo una vez)',
        description: 'Añade el monstruo al inventario, regala un sobre, desbloquea el primer continente y crea los edificios del campamento.',
        security: secured,
        requestBody: body({ type: 'object', required: ['characterId'], properties: { characterId: { type: 'string', format: 'uuid' } } }),
        responses: { 200: ok('Starter elegido', { type: 'object', properties: { message: { type: 'string' }, unit: ref('Unidad'), user: ref('Usuario') } }), ...businessError, ...authErrors }
      }
    },
    '/gacha/summon': {
      post: {
        tags: ['Gacha'],
        summary: 'Invoca un monstruo',
        description: 'Si no se indica método se usa, por prioridad: sobre gratis, 50 gemas o 250 monedas. Un personaje repetido da 60 de EXP y un fragmento de ascensión (o 10 gemas si ya tiene ★5).',
        security: secured,
        requestBody: body({ type: 'object', properties: { preferredPayment: { type: 'string', enum: ['free_pack', 'gems', 'coins'] } } }, false),
        responses: { 200: ok('Invocación realizada', envelope(ref('Invocacion'), true)), ...businessError, ...authErrors }
      }
    },
    '/inventory': {
      get: {
        tags: ['Inventario'],
        summary: 'Monstruos del jugador',
        security: secured,
        responses: { 200: ok('Inventario', envelope({ type: 'array', items: ref('Unidad') })), ...authErrors }
      }
    },
    '/inventory/{unitId}/upgrade': {
      post: {
        tags: ['Inventario'],
        summary: 'Sube un nivel al monstruo pagando monedas',
        security: secured,
        parameters: [pathId('unitId', 'Monstruo del inventario')],
        responses: { 200: ok('Monstruo mejorado'), ...businessError, ...authErrors }
      }
    },
    '/inventory/{unitId}/heal': {
      post: {
        tags: ['Inventario'],
        summary: 'Cura al monstruo gastando una ración',
        security: secured,
        parameters: [pathId('unitId', 'Monstruo del inventario')],
        responses: { 200: ok('Monstruo curado'), ...businessError, ...authErrors }
      }
    },
    '/inventory/{unitId}/boost-exp': {
      post: {
        tags: ['Inventario'],
        summary: 'Aplica un potenciador de experiencia para la próxima misión',
        security: secured,
        parameters: [pathId('unitId', 'Monstruo del inventario')],
        responses: { 200: ok('Potenciador aplicado'), ...businessError, ...authErrors }
      }
    },
    '/inventory/{unitId}/ascend': {
      post: {
        tags: ['Inventario'],
        summary: 'Asciende una estrella gastando duplicados y monedas',
        description:
          'Mejoras por estrella (acumulativas): ★1 +1 PV, ★2 +1 carga inicial, ★3 +1 daño, ★4 +1 PV, ★5 +1 carga máxima. ' +
          'Las actualizaciones son condicionales, así que peticiones simultáneas no gastan dos veces los mismos recursos.',
        security: secured,
        parameters: [pathId('unitId', 'Monstruo del inventario')],
        responses: {
          200: ok(
            'Ascensión completada',
            envelope(
              {
                type: 'object',
                properties: {
                  unitId: { type: 'string', format: 'uuid' },
                  name: { type: 'string' },
                  stars: { type: 'integer' },
                  costPaid: { type: 'object', properties: { fragments: { type: 'integer' }, coins: { type: 'integer' } } },
                  remainingCoins: { type: 'integer' },
                  ascension: ref('Ascension')
                }
              },
              true
            )
          ),
          ...businessError,
          ...authErrors
        }
      }
    },
    '/story/worlds': {
      get: {
        tags: ['Historia'],
        summary: 'Continentes y provincias con el progreso del jugador',
        security: secured,
        responses: { 200: ok('Mapa mundial', envelope({ type: 'array', items: { type: 'object', additionalProperties: true } })), ...authErrors }
      }
    },
    '/expeditions': {
      get: {
        tags: ['Expediciones'],
        summary: 'Expediciones del jugador (activas y terminadas)',
        security: secured,
        responses: { 200: ok('Expediciones', envelope({ type: 'array', items: { type: 'object', additionalProperties: true } })), ...authErrors }
      }
    },
    '/expeditions/start': {
      post: {
        tags: ['Expediciones'],
        summary: 'Envía un escuadrón de 1 a 3 monstruos a una provincia',
        security: secured,
        requestBody: body({
          type: 'object',
          required: ['missionId'],
          properties: {
            missionId: { type: 'string', format: 'uuid' },
            unitIds: { type: 'array', minItems: 1, maxItems: 3, items: { type: 'string', format: 'uuid' } },
            unitId: { type: 'string', format: 'uuid', deprecated: true, description: 'Compatibilidad: un solo monstruo' }
          }
        }),
        responses: { 201: ok('Expedición iniciada'), ...businessError, ...authErrors }
      }
    },
    '/expeditions/{expeditionId}/claim': {
      post: {
        tags: ['Expediciones'],
        summary: 'Resuelve el combate simulado y cobra las recompensas',
        security: secured,
        parameters: [pathId('expeditionId', 'Expedición terminada')],
        responses: { 200: ok('Resultado y recompensas, con el registro de turnos para la animación'), ...businessError, ...authErrors }
      }
    },
    '/battles/start': {
      post: {
        tags: ['Combate táctico'],
        summary: 'Empieza un combate por turnos contra el médico de una provincia',
        security: secured,
        requestBody: body({
          type: 'object',
          required: ['missionId', 'unitIds'],
          properties: { missionId: { type: 'string', format: 'uuid' }, unitIds: { type: 'array', minItems: 1, maxItems: 3, items: { type: 'string', format: 'uuid' } } }
        }),
        responses: { 201: ok('Combate creado', envelope(ref('Combate'))), ...businessError, ...authErrors }
      }
    },
    '/battles/active': {
      get: {
        tags: ['Combate táctico'],
        summary: 'Combate en curso del jugador (para reanudarlo)',
        security: secured,
        responses: { 200: ok('Combate activo o null', envelope({ ...ref('Combate'), nullable: true })), ...authErrors }
      }
    },
    '/battles/{battleId}/action': {
      post: {
        tags: ['Combate táctico'],
        summary: 'Juega un turno',
        description: 'El servidor valida la acción con el motor del combate y resuelve la respuesta del médico rival.',
        security: secured,
        parameters: [pathId('battleId', 'Combate en curso')],
        requestBody: body({
          type: 'object',
          required: ['type'],
          properties: {
            type: { type: 'string', enum: ['incubate', 'infect', 'encyst', 'skill', 'serum', 'swap', 'flee'] },
            targetId: { type: 'string', description: 'Unidad objetivo (para swap)' }
          }
        }),
        responses: { 200: ok('Estado tras el turno', envelope(ref('Combate'))), ...businessError, ...authErrors }
      }
    },
    '/camp': {
      get: {
        tags: ['Campamento'],
        summary: 'Edificios, costes de mejora y producción pendiente',
        security: secured,
        responses: { 200: ok('Campamento', envelope({ type: 'object', properties: { buildings: { type: 'array', items: ref('Edificio') } }, additionalProperties: true })), ...authErrors }
      }
    },
    '/camp/upgrade': {
      post: {
        tags: ['Campamento'],
        summary: 'Mejora un edificio (el coste crece un 50% por nivel)',
        security: secured,
        requestBody: body({ type: 'object', required: ['buildingId'], properties: { buildingId: { type: 'string', format: 'uuid' } } }),
        responses: { 200: ok('Edificio mejorado'), ...businessError, ...authErrors }
      }
    },
    '/camp/collect': {
      post: {
        tags: ['Campamento'],
        summary: 'Recoge la producción acumulada de un edificio',
        security: secured,
        requestBody: body({ type: 'object', required: ['buildingId'], properties: { buildingId: { type: 'string', format: 'uuid' } } }),
        responses: { 200: ok('Producción recogida'), ...businessError, ...authErrors }
      }
    },
    '/items/catalog': {
      get: {
        tags: ['Equipamiento'],
        summary: 'Catálogo de objetos a la venta',
        security: secured,
        responses: { 200: ok('Catálogo', envelope({ type: 'array', items: ref('Objeto') })), ...authErrors }
      }
    },
    '/items/my': {
      get: {
        tags: ['Equipamiento'],
        summary: 'Objetos del jugador y a quién están equipados',
        security: secured,
        responses: { 200: ok('Objetos del jugador', envelope({ type: 'array', items: { type: 'object', additionalProperties: true } })), ...authErrors }
      }
    },
    '/items/buy': {
      post: {
        tags: ['Equipamiento'],
        summary: 'Compra un objeto con monedas y materiales',
        security: secured,
        requestBody: body({ type: 'object', required: ['itemId'], properties: { itemId: { type: 'string', format: 'uuid' } } }),
        responses: { 200: ok('Objeto comprado'), ...businessError, ...authErrors }
      }
    },
    '/items/equip': {
      post: {
        tags: ['Equipamiento'],
        summary: 'Equipa un objeto a un monstruo',
        security: secured,
        requestBody: body({
          type: 'object',
          required: ['userItemId', 'unitId'],
          properties: { userItemId: { type: 'string', format: 'uuid' }, unitId: { type: 'string', format: 'uuid' } }
        }),
        responses: { 200: ok('Objeto equipado'), ...businessError, ...authErrors }
      }
    },
    '/items/unequip': {
      post: {
        tags: ['Equipamiento'],
        summary: 'Quita un objeto equipado',
        security: secured,
        requestBody: body({ type: 'object', required: ['userItemId'], properties: { userItemId: { type: 'string', format: 'uuid' } } }),
        responses: { 200: ok('Objeto desequipado'), ...businessError, ...authErrors }
      }
    },
    '/chat/{unitId}': {
      get: {
        tags: ['Chat IA'],
        summary: 'Historial de conversación con un monstruo',
        security: secured,
        parameters: [pathId('unitId', 'Monstruo del inventario')],
        responses: { 200: ok('Historial', envelope({ type: 'array', items: ref('MensajeChat') })), ...businessError, ...authErrors }
      }
    },
    '/chat/{unitId}/send': {
      post: {
        tags: ['Chat IA'],
        summary: 'Envía un mensaje y recibe la respuesta del monstruo',
        description:
          'La personalidad depende del tipo, rareza, nivel y salud del monstruo. Sin `GEMINI_API_KEY` responde con frases predefinidas. ' +
          'Limitado a 20 mensajes por minuto e IP.',
        security: secured,
        parameters: [pathId('unitId', 'Monstruo del inventario')],
        requestBody: body({ type: 'object', required: ['message'], properties: { message: { type: 'string', minLength: 1, maxLength: 500 } } }),
        responses: { 200: ok('Respuesta del monstruo'), ...businessError, ...authErrors, ...rateLimited }
      }
    },
    '/daily': {
      get: {
        tags: ['Retención'],
        summary: 'Estado de la recompensa diaria y calendario del ciclo de 7 días',
        description: 'Los días se cuentan en la hora de España (Europe/Madrid). Saltarse un día reinicia la racha.',
        security: secured,
        responses: { 200: ok('Estado', envelope(ref('EstadoDiario'))), ...authErrors }
      }
    },
    '/daily/claim': {
      post: {
        tags: ['Retención'],
        summary: 'Cobra la recompensa del día',
        security: secured,
        responses: {
          200: ok(
            'Recompensa cobrada',
            envelope(
              {
                type: 'object',
                properties: {
                  claimedDay: { type: 'integer' },
                  streak: { type: 'integer' },
                  reward: ref('Lote'),
                  user: ref('Lote'),
                  status: ref('EstadoDiario')
                }
              },
              true
            )
          ),
          400: err('Ya se ha cobrado hoy'),
          ...authErrors
        }
      }
    },
    '/onboarding': {
      get: {
        tags: ['Retención'],
        summary: 'Misiones de primeros pasos, calculadas a partir del progreso real del jugador',
        security: secured,
        responses: { 200: ok('Progreso', envelope(ref('PrimerosPasos'))), ...authErrors }
      }
    },
    '/onboarding/claim': {
      post: {
        tags: ['Retención'],
        summary: 'Cobra el premio por completar todos los primeros pasos (una sola vez)',
        security: secured,
        responses: {
          200: ok(
            'Premio cobrado',
            envelope({ type: 'object', properties: { rewardGems: { type: 'integer' }, user: ref('Lote'), status: ref('PrimerosPasos') } }, true)
          ),
          400: err('Faltan pasos por completar o ya se cobró'),
          ...authErrors
        }
      }
    },
    '/leaderboard': {
      get: {
        tags: ['Comunidad'],
        summary: 'Clasificación de jugadores',
        description:
          'Calculada con RANK() en PostgreSQL. Métricas: infection (provincias infectadas), collection (especímenes distintos) ' +
          'y power (suma de niveles). Incluye siempre la posición del jugador aunque quede fuera del top.',
        security: secured,
        parameters: [
          { name: 'metric', in: 'query', schema: { type: 'string', enum: ['infection', 'collection', 'power'], default: 'infection' } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50, default: 10 } }
        ],
        responses: {
          200: ok(
            'Clasificación',
            envelope({
              type: 'object',
              properties: {
                metric: { type: 'string' },
                label: { type: 'string' },
                unit: { type: 'string' },
                description: { type: 'string' },
                totalPlayers: { type: 'integer' },
                entries: { type: 'array', items: ref('EntradaRanking') },
                me: { ...ref('EntradaRanking'), nullable: true }
              }
            })
          ),
          400: err('Métrica no válida'),
          ...authErrors
        }
      }
    },
    '/players/{username}': {
      get: {
        tags: ['Comunidad'],
        summary: 'Perfil público de un jugador',
        security: secured,
        parameters: [{ name: 'username', in: 'path', required: true, schema: { type: 'string', maxLength: 64 } }],
        responses: { 200: ok('Perfil', envelope(ref('PerfilPublico'))), 404: err('Jugador no encontrado'), ...authErrors }
      }
    },
    '/shop/buy': {
      post: {
        tags: ['Tienda'],
        summary: 'Compra consumibles con monedas o gemas',
        security: secured,
        requestBody: body({
          type: 'object',
          required: ['itemType'],
          properties: { itemType: { type: 'string', enum: ['FOOD_HEALS', 'EXP_BOOSTER', 'CAMP_RESOURCES', 'GACHA_PACK'] } }
        }),
        responses: { 200: ok('Compra realizada'), ...businessError, ...authErrors }
      }
    }
  }
};
