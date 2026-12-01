"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const prisma = new client_1.PrismaClient();
async function main() {
    console.log('🌱 Iniciando script de Seed para la Base de Datos...');
    // 1. Limpiar datos existentes (orden respetando llaves foráneas)
    await prisma.activeExpedition.deleteMany();
    await prisma.userInventory.deleteMany();
    await prisma.mission.deleteMany();
    await prisma.characterCatalog.deleteMany();
    await prisma.user.deleteMany();
    console.log('🧹 Base de datos limpiada.');
    // 2. Crear Catálogo Inicial de Personajes con Pesos RNG
    const characters = await Promise.all([
        // Comunes (Peso total elevado: 500 c/u)
        prisma.characterCatalog.create({
            data: {
                name: 'Recluta de Escudo',
                rarity: client_1.Rarity.COMMON,
                weight: 500,
                baseAttack: 40,
                baseDefense: 60,
                baseSpeed: 30
            }
        }),
        prisma.characterCatalog.create({
            data: {
                name: 'Arquero Novato',
                rarity: client_1.Rarity.COMMON,
                weight: 500,
                baseAttack: 55,
                baseDefense: 30,
                baseSpeed: 50
            }
        }),
        // Raros (Peso moderado: 300 c/u)
        prisma.characterCatalog.create({
            data: {
                name: 'Mago de Fuego Elemental',
                rarity: client_1.Rarity.RARE,
                weight: 300,
                baseAttack: 85,
                baseDefense: 40,
                baseSpeed: 60
            }
        }),
        prisma.characterCatalog.create({
            data: {
                name: 'Guardián del Roble',
                rarity: client_1.Rarity.RARE,
                weight: 300,
                baseAttack: 60,
                baseDefense: 95,
                baseSpeed: 40
            }
        }),
        // Épicos (Peso bajo: 100 c/u)
        prisma.characterCatalog.create({
            data: {
                name: 'Asesino Sombrío',
                rarity: client_1.Rarity.EPIC,
                weight: 100,
                baseAttack: 110,
                baseDefense: 50,
                baseSpeed: 105
            }
        }),
        // Legendarios (Peso muy exclusivo: 25 c/u)
        prisma.characterCatalog.create({
            data: {
                name: 'Aurelia, Valkiria Solar',
                rarity: client_1.Rarity.LEGENDARY,
                weight: 25,
                baseAttack: 145,
                baseDefense: 120,
                baseSpeed: 95
            }
        })
    ]);
    console.log(`⚔️ Catálogo de ${characters.length} personajes creado exitosamente.`);
    // 3. Crear Misiones Iniciales
    const missions = await Promise.all([
        prisma.mission.create({
            data: {
                title: 'Patrulla Perimetral',
                difficulty: 'Fácil',
                durationSeconds: 30,
                rewardCoins: 150
            }
        }),
        prisma.mission.create({
            data: {
                title: 'Exploración de Cavernas Oscuras',
                difficulty: 'Media',
                durationSeconds: 120,
                rewardCoins: 500
            }
        }),
        prisma.mission.create({
            data: {
                title: 'Incursión en la Fortaleza Dragón',
                difficulty: 'Difícil',
                durationSeconds: 300,
                rewardCoins: 1500
            }
        })
    ]);
    console.log(`🗺️ Catálogo de ${missions.length} misiones creado.`);
    // 4. Crear Usuario Demo de Pruebas
    const passwordHash = await bcryptjs_1.default.hash('password123', 10);
    const demoUser = await prisma.user.create({
        data: {
            username: 'jugador_demo',
            passwordHash,
            coins: 2500
        }
    });
    console.log(`👤 Usuario de prueba '${demoUser.username}' creado con ${demoUser.coins} monedas.`);
    // 5. Asignar un personaje inicial al inventario del usuario demo
    await prisma.userInventory.create({
        data: {
            userId: demoUser.id,
            characterId: characters[0].id,
            level: 1,
            experience: 0
        }
    });
    console.log('✅ Proceso de Seed finalizado con éxito.');
}
main()
    .catch((e) => {
    console.error('❌ Error ejecutando seed:', e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
