import { Router } from 'express';
import { AuthController } from '../controllers/authController';
import { GachaController } from '../controllers/gachaController';
import { ExpeditionController } from '../controllers/expeditionController';
import { InventoryController } from '../controllers/inventoryController';
import { StarterController } from '../controllers/starterController';
import { ShopController } from '../controllers/shopController';
import { StoryController } from '../controllers/storyController';
import { CampController } from '../controllers/campController';
import { ItemController } from '../controllers/itemController';
import { ChatController } from '../controllers/chatController';
import { TacticalBattleController } from '../controllers/tacticalBattleController';
import { RetentionController } from '../controllers/retentionController';
import { CommunityController } from '../controllers/communityController';
import { authenticateJWT } from '../middlewares/authMiddleware';

const router = Router();

// --- Rutas Públicas (Autenticación y Starters) ---
router.post('/auth/register', AuthController.register);
router.post('/auth/login', AuthController.login);
router.get('/starter/options', StarterController.getOptions);

// --- Rutas Protegidas por JWT ---
router.get('/auth/me', authenticateJWT, AuthController.me);
router.post('/starter/select', authenticateJWT, StarterController.select);

// Gacha (Invocaciones con Sobres de Mundos, Gemas o Monedas)
router.post('/gacha/summon', authenticateJWT, GachaController.summon);

// Inventario, Curaciones y Potenciadores de Monstruos
router.get('/inventory', authenticateJWT, InventoryController.getInventory);
router.post('/inventory/:unitId/upgrade', authenticateJWT, InventoryController.upgradeUnit);
router.post('/inventory/:unitId/heal', authenticateJWT, InventoryController.healUnit);
router.post('/inventory/:unitId/boost-exp', authenticateJWT, InventoryController.boostExp);
router.post('/inventory/:unitId/ascend', authenticateJWT, InventoryController.ascendUnit);

// Modo Historia y Mundos Patógenos
router.get('/story/worlds', authenticateJWT, StoryController.getUserWorlds);

// Expediciones Asíncronas y Simulación de Combate
router.get('/expeditions', authenticateJWT, ExpeditionController.getUserExpeditions);
router.post('/expeditions/start', authenticateJWT, ExpeditionController.start);
router.post('/expeditions/:expeditionId/claim', authenticateJWT, ExpeditionController.claim);

// Combate táctico por turnos dirigido por el jugador
router.post('/battles/start', authenticateJWT, TacticalBattleController.start);
router.get('/battles/active', authenticateJWT, TacticalBattleController.getActive);
router.post('/battles/:battleId/action', authenticateJWT, TacticalBattleController.act);

// Zona de Campamento (Edificios y Producción Pasiva)
router.get('/camp', authenticateJWT, CampController.getOverview);
router.post('/camp/upgrade', authenticateJWT, CampController.upgrade);
router.post('/camp/collect', authenticateJWT, CampController.collect);

// Armas y Equipamiento
router.get('/items/catalog', authenticateJWT, ItemController.getCatalog);
router.get('/items/my', authenticateJWT, ItemController.getUserItems);
router.post('/items/buy', authenticateJWT, ItemController.buy);
router.post('/items/equip', authenticateJWT, ItemController.equip);
router.post('/items/unequip', authenticateJWT, ItemController.unequip);

// Chat con IA (Gemini) para los Monstruos
router.get('/chat/:unitId', authenticateJWT, ChatController.getHistory);
router.post('/chat/:unitId/send', authenticateJWT, ChatController.sendMessage);

// Retención: recompensa diaria con racha y misiones de primeros pasos
router.get('/daily', authenticateJWT, RetentionController.getDaily);
router.post('/daily/claim', authenticateJWT, RetentionController.claimDaily);
router.get('/onboarding', authenticateJWT, RetentionController.getOnboarding);
router.post('/onboarding/claim', authenticateJWT, RetentionController.claimOnboarding);

// Comunidad: clasificaciones y perfiles públicos de jugadores
router.get('/leaderboard', authenticateJWT, CommunityController.leaderboard);
router.get('/players/:username', authenticateJWT, CommunityController.profile);

// Tienda del Campamento tradicional
router.post('/shop/buy', authenticateJWT, ShopController.buy);

export default router;
