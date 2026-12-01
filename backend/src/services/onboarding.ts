/* ==========================================================================
   "Primeros pasos": misiones de introducción que se completan solas según
   el estado real del jugador (no hace falta registrar eventos). Al
   completarlas todas se puede cobrar un premio una única vez.
   ========================================================================== */

export const ONBOARDING_REWARD_GEMS = 100;

/** Sección del frontend a la que lleva cada paso */
export type OnboardingTarget = 'story' | 'camp' | 'inventory' | 'gacha' | 'shop';

export interface OnboardingFacts {
  hasStarterChosen: boolean;
  conqueredProvinces: number;
  unitsOwned: number;
  duplicatesObtained: boolean;
  upgradedBuildings: number;
  equippedItems: number;
  chatMessages: number;
}

export interface OnboardingStep {
  id: string;
  title: string;
  hint: string;
  target: OnboardingTarget;
  done: boolean;
}

export function onboardingSteps(f: OnboardingFacts): OnboardingStep[] {
  return [
    { id: 'starter', title: 'Elige tu espécimen inicial', hint: 'Cada tipo vence a otro en el ciclo de afinidad.', target: 'inventory', done: f.hasStarterChosen },
    { id: 'conquer', title: 'Infecta tu primera provincia', hint: 'Modo Historia → elige una provincia disponible y combate.', target: 'story', done: f.conqueredProvinces > 0 },
    {
      id: 'summon',
      title: 'Abre un sobre en la Incubadora',
      hint: 'Al elegir tu starter recibiste un sobre gratis.',
      target: 'gacha',
      done: f.unitsOwned > 1 || f.duplicatesObtained
    },
    { id: 'camp', title: 'Mejora una instalación de la colonia', hint: 'Los edificios producen recursos y dan ventajas en combate.', target: 'camp', done: f.upgradedBuildings > 0 },
    { id: 'equip', title: 'Equipa un arma o armadura', hint: 'Cómprala en Suministros y equípala desde Especímenes.', target: 'shop', done: f.equippedItems > 0 },
    { id: 'chat', title: 'Habla con uno de tus especímenes', hint: 'Cada monstruo tiene personalidad propia (chat con IA).', target: 'inventory', done: f.chatMessages > 0 }
  ];
}

export function onboardingStatus(f: OnboardingFacts, rewardClaimed: boolean) {
  const steps = onboardingSteps(f);
  const completed = steps.filter((s) => s.done).length;
  return {
    steps,
    completed,
    total: steps.length,
    allDone: completed === steps.length,
    rewardGems: ONBOARDING_REWARD_GEMS,
    rewardClaimed
  };
}
