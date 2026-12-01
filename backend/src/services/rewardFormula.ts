export interface LevelUpCheckResult {
  hasLeveledUp: boolean;
  oldLevel: number;
  newLevel: number;
  newExperience: number;
  expNeededNext: number;
  newMaxHp: number;
  newCurrentHp: number;
  stats: {
    attack: number;
    defense: number;
    speed: number;
  };
}

export class RewardFormula {
  /**
   * Calcula la experiencia requerida para ascender desde el nivel actual al siguiente.
   * Curva polinomial suave adaptada para progresión incremental.
   */
  static expForNextLevel(level: number): number {
    return Math.round(50 * Math.pow(level, 1.45));
  }

  /**
   * Procesa la ganancia de EXP de una unidad, calculando ascensos de nivel en cascada si procede.
   */
  static processExperienceGain(
    baseStats: { attack: number; defense: number; speed: number; maxHp: number },
    currentLevel: number,
    currentExp: number,
    gainedExp: number,
    currentHp: number
  ): LevelUpCheckResult {
    let level = currentLevel;
    let exp = currentExp + gainedExp;
    let leveledUp = false;

    let needed = this.expForNextLevel(level);
    while (exp >= needed && level < 50) {
      exp -= needed;
      level += 1;
      leveledUp = true;
      needed = this.expForNextLevel(level);
    }

    const levelMultiplier = 1 + (level - 1) * 0.12;
    const newMaxHp = Math.round(baseStats.maxHp * levelMultiplier);
    // Si subió de nivel, restaura la salud por completo al nuevo máximo
    const newCurrentHp = leveledUp ? newMaxHp : Math.min(currentHp, newMaxHp);

    return {
      hasLeveledUp: leveledUp,
      oldLevel: currentLevel,
      newLevel: level,
      newExperience: exp,
      expNeededNext: needed,
      newMaxHp,
      newCurrentHp,
      stats: {
        attack: Math.round(baseStats.attack * levelMultiplier),
        defense: Math.round(baseStats.defense * levelMultiplier),
        speed: Math.round(baseStats.speed * levelMultiplier)
      }
    };
  }

  /**
   * Calcula las recompensas de una misión basada en el resultado de la batalla.
   */
  static computeRewards(
    mission: {
      rewardCoins: number;
      rewardGems: number;
      rewardResources: number;
      rewardFood: number;
      rewardExp: number;
      isBoss: boolean;
    },
    victory: boolean,
    userCoins: number
  ) {
    if (victory) {
      return {
        coinsDelta: mission.rewardCoins,
        gemsDelta: mission.rewardGems,
        resourcesDelta: mission.rewardResources,
        foodDelta: mission.rewardFood,
        baseExp: mission.rewardExp,
        summary: `¡Misión completada con éxito! Recompensas biológicas aseguradas.`
      };
    } else {
      // Coste por repliegue / rescate en misión fallida (hasta un 25% de la recompensa de la misión)
      const penaltyCost = Math.min(userCoins, Math.max(20, Math.round(mission.rewardCoins * 0.25)));
      return {
        coinsDelta: -penaltyCost,
        gemsDelta: 0,
        resourcesDelta: 0,
        foodDelta: 1, // Siempre se consiguen raciones de comida/curación para recuperar unidades
        baseExp: Math.max(10, Math.round(mission.rewardExp * 0.25)), // Pity exp por esfuerzo
        summary: `Misión fallida. Se abonaron ${penaltyCost} monedas para costear la retirada del equipo.`
      };
    }
  }
}
