import { DiseaseType } from '@prisma/client';
import { prisma } from '../lib/prisma';

export class GeminiChatService {
  /**
   * Genera el prompt de sistema para que la IA adopte fielmente la personalidad del monstruo.
   */
  private static buildSystemPrompt(unit: any): string {
    const diseasePersonalities: Record<DiseaseType, string> = {
      [DiseaseType.VIRAL]:
        'Eres un patógeno vírico hiperactivo, astuto, veloz y orgulloso de tu capacidad de replicación e infiltración celular. Hablas con energía, usando metáforas de lisis celular, ARN, mutación y velocidad. Tratas al jugador como tu "Huésped Comandante".',
      [DiseaseType.BACTERIAL]:
        'Eres una entidad bacteriana estoica, blindada, disciplinada y sumamente leal. Valoras la resistencia, las colonias unidas y tu gruesa pared celular de peptidoglicano. Hablas como un veterano protector o paladín microscópico.',
      [DiseaseType.FUNGAL]:
        'Eres una conciencia micótica sabia, misteriosa y serena. Hablas en plural a veces o como parte de un micelio global ("nosotros", "la red de esporas"). Ves la vida y la descomposición como un ciclo eterno y sientes empatía por el ecosistema del campamento.'
    };

    const typeDesc = diseasePersonalities[unit.character.diseaseType as DiseaseType] || '';

    return `Eres ${unit.character.name}, un monstruo patógeno viviente en un juego de rol incremental de biología celular.
Tus estadísticas actuales:
- Nivel: ${unit.level}
- Salud actual: ${unit.currentHp} / ${unit.maxHp}
- Rareza: ${unit.character.rarity}
- Tipo de patógeno: ${unit.character.diseaseType}
- Descripción: ${unit.character.description || 'Patógeno biológico de combate'}

Tu personalidad:
${typeDesc}

Directrices de conversación:
1. Responde SIEMPRE en español de forma inmersiva y con carácter (máximo 2-4 párrafos por respuesta, no te extiendas innecesariamente).
2. Haz referencias a tu salud actual (si estás herido pide comida o descanso; si estás al máximo presume de tu vigor para la próxima expedición).
3. Nunca rompas el personaje. Eres un monstruo de bolsillo celular que combate y vive en el campamento del jugador.`;
  }

  /**
   * Envía un mensaje al monstruo y obtiene su respuesta interactiva impulsada por IA.
   */
  static async sendMessage(userId: string, unitId: string, userMessageText: string) {
    const unit = await prisma.userInventory.findUnique({
      where: { id: unitId },
      include: {
        character: true,
        equippedItems: { include: { item: true } }
      }
    });

    if (!unit || unit.userId !== userId) {
      throw new Error('Monstruo no encontrado o no te pertenece');
    }

    // 1. Guardar mensaje del usuario
    await prisma.chatMessage.create({
      data: {
        userId,
        unitId,
        sender: 'USER',
        content: userMessageText
      }
    });

    // 2. Cargar historial reciente de conversación (últimos 10 mensajes)
    const recentHistory = await prisma.chatMessage.findMany({
      where: { unitId },
      orderBy: { createdAt: 'asc' },
      take: 10
    });

    const systemPrompt = this.buildSystemPrompt(unit);
    let monsterReplyText = '';

    const apiKey = process.env.GEMINI_API_KEY;

    if (apiKey) {
      try {
        // Llamada directa al API REST de Gemini (v1beta/gemini-2.5-flash)
        const contents = [
          {
            role: 'user',
            parts: [{ text: `${systemPrompt}\n\n[INICIO DE LA CONVERSACIÓN]` }]
          },
          {
            role: 'model',
            parts: [{ text: `*El patógeno ${unit.character.name} emite un pulso biológico reconociendo a su Comandante.* ¡Saludos! ¿En qué misión nos infiltraremos hoy?` }]
          },
          ...recentHistory.map((msg) => ({
            role: msg.sender === 'USER' ? 'user' : 'model',
            parts: [{ text: msg.content }]
          }))
        ];

        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents,
              generationConfig: {
                temperature: 0.8,
                maxOutputTokens: 350
              }
            })
          }
        );

        if (response.ok) {
          const data: any = await response.json();
          monsterReplyText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        } else {
          console.warn('Gemini API call failed with status:', response.status);
        }
      } catch (err) {
        console.error('Error invoking Gemini API:', err);
      }
    }

    // Si no hay API key o falló la conexión remota, proveer respuesta reactiva contextual según personalidad
    if (!monsterReplyText) {
      monsterReplyText = this.generateFallbackResponse(unit, userMessageText);
    }

    // 3. Guardar respuesta del monstruo
    const savedMonsterMessage = await prisma.chatMessage.create({
      data: {
        userId,
        unitId,
        sender: 'MONSTER',
        content: monsterReplyText
      }
    });

    // 4. Retornar historial completo actualizado
    const fullHistory = await prisma.chatMessage.findMany({
      where: { unitId },
      orderBy: { createdAt: 'asc' }
    });

    return {
      reply: savedMonsterMessage,
      history: fullHistory
    };
  }

  /**
   * Obtiene el historial previo de chat con un monstruo.
   */
  static async getHistory(userId: string, unitId: string) {
    const unit = await prisma.userInventory.findUnique({
      where: { id: unitId },
      include: { character: true }
    });

    if (!unit || unit.userId !== userId) {
      throw new Error('Monstruo no encontrado');
    }

    return prisma.chatMessage.findMany({
      where: { unitId },
      orderBy: { createdAt: 'asc' }
    });
  }

  /**
   * Generador de respuestas dinámicas temáticas si no hay conexión externa o clave API.
   */
  private static generateFallbackResponse(unit: any, text: string): string {
    const type = unit.character.diseaseType as DiseaseType;
    const hpRatio = unit.currentHp / unit.maxHp;

    if (hpRatio <= 0.3) {
      return `*${unit.character.name} tiembla con su membrana dañada (${unit.currentHp}/${unit.maxHp} HP).* "Comandante... mi estructura celular está colapsando. Necesito una ración de comida o un turno en la enfermería antes de volver al frente..."`;
    }

    const lower = text.toLowerCase();
    if (lower.includes('hola') || lower.includes('buenas')) {
      if (type === DiseaseType.VIRAL) {
        return `*${unit.character.name} vibra a alta frecuencia.* "¡Comandante! Mis cápsides están calibradas y listas para invadir. ¿A qué mundo iremos a sembrar el caos biológico?"`;
      } else if (type === DiseaseType.BACTERIAL) {
        return `*${unit.character.name} cuadra su pared celular.* "Saludos, líder de la colonia. Mis sistemas de membrana están al 100%. Aguardo tus órdenes de patrulla."`;
      } else {
        return `*${unit.character.name} extiende una delicada red de hifas.* "Bienvenido. Sentimos tu presencia a través del micelio del campamento. ¿Qué destino aguarda a nuestras esporas?"`;
      }
    }

    if (lower.includes('arma') || lower.includes('equipo') || lower.includes('fuerza')) {
      return `*Inspecciona sus apéndices de combate.* "Mis estadísticas marcan ${unit.level * 10} pts de potencia. Equípame con buen arsenal en la tienda y pulverizaré a cualquier cepa enemiga."`;
    }

    if (type === DiseaseType.VIRAL) {
      return `*Sus espículas víricas brillan con energía.* "¡Entendido! Mis genomas mutan constantemente para adaptarse. Si nos cruzamos con cepas fúngicas en el Mundo 1, las desintegraremos en segundos."`;
    } else if (type === DiseaseType.BACTERIAL) {
      return `*Endurece su biopelícula exterior.* "Comprendido. Defenderé a nuestro equipo en cualquier incursión. Las cepas víricas no podrán atravesar mi coraza de peptidoglicano."`;
    } else {
      return `*Exhala una tenue nube de esporas fosforescentes.* "Las vibraciones del campamento confirman tu visión. Nos expandiremos silenciosamente hasta dominar cada rincón del huésped."`;
    }
  }
}
