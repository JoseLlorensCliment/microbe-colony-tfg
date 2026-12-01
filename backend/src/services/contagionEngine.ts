import { DiseaseType } from '@prisma/client';

/* ==========================================================================
   Motor de combate "Contagio" (lógica pura, sin base de datos)
   --------------------------------------------------------------------------
   Inspirado en el juego infantil del "pistolero": en cada ronda el jugador y
   el médico eligen A LA VEZ y en secreto una acción, y después se revelan.

     Monstruo                         Médico
     ───────────────────────────      ───────────────────────────
     Incubar    (+1 carga vírica)     Preparar vacuna (+1 dosis)
     Infectar   (gasta 1 carga, daña) Vacunar         (gasta 1 dosis, daña)
     Enquistarse (bloquea el golpe)   Mascarilla      (bloquea el golpe)

   - Sin carga no se puede infectar (sin balas no se dispara).
   - Las cargas de ambos son públicas: ahí está la lectura del rival.
   - Nadie puede protegerse más de 2 rondas seguidas (evita el bloqueo eterno).
   - Si ambos golpean a la vez, ambos reciben daño. Si los dos caerían, el más
     rápido aguanta con 1 punto de vida.
   - Equipo en relevo: combate un monstruo; al caer entra el siguiente.
     Cambiar a voluntad cuesta la ronda y el que entra recibe el golpe.
   - La vida y el daño son muy bajos (3-8 PV, 1-4 de daño): cada mejora cuenta.

   El estado es serializable (se guarda en BD) y el azar del médico usa una
   semilla guardada en el propio estado, así el servidor es la única autoridad.
   ========================================================================== */

export const GUARD_LIMIT = 2;
export const MAX_ROUNDS = 40;

export type PlayerAction = 'incubate' | 'infect' | 'encyst' | 'skill' | 'serum' | 'swap';
export type DoctorAction = 'prepare' | 'vaccinate' | 'mask' | 'quarantine' | 'broad';
export type Personality = 'cautious' | 'aggressive' | 'calculating' | 'boss';
export type BossSkill = 'none' | 'quarantine' | 'broad' | 'both';

export interface Fighter {
  id: string;
  name: string;
  diseaseType: DiseaseType;
  level: number;
  maxPv: number;
  pv: number;
  dmg: number;
  speed: number;
  maxLoad: number;
  load: number;
  guardStreak: number;
  skillUsed: boolean;
  alive: boolean;
  seed?: string;
  rarity?: string;
}

export interface Doctor {
  name: string;
  diseaseType: DiseaseType; // cepa en la que está especializado
  maxPv: number;
  pv: number;
  dmg: number;
  speed: number;
  maxDoses: number;
  doses: number;
  guardStreak: number;
  personality: Personality;
  isBoss: boolean;
  bossSkill: BossSkill;
  skillCooldown: number;
  seed: string;
}

export interface RoundRecord {
  round: number;
  unitId: string;
  player: PlayerAction;
  doctor: DoctorAction;
  /** Daño recibido por monstruos (incluye el de amplio espectro a la reserva) */
  unitDamage: { id: string; amount: number }[];
  doctorDamage: number;
  playerBlocked: boolean; // el médico bloqueó la infección
  doctorBlocked: boolean; // el monstruo bloqueó la vacuna
  reflected: number;
  healed: number;
  clash: boolean;
  survivedBySpeed: 'unit' | 'doctor' | null;
  swappedTo: string | null;
  fainted: string[];
  autoSwapTo: string | null;
  text: string;
  snapshot: {
    units: Record<string, { pv: number; load: number; guardStreak: number; alive: boolean; skillUsed: boolean }>;
    activeId: string | null;
    doctor: { pv: number; doses: number; guardStreak: number };
    quarantine: number;
  };
}

export interface CState {
  round: number;
  units: Fighter[];
  activeId: string | null;
  doctor: Doctor;
  status: 'ACTIVE' | 'VICTORY' | 'DEFEAT';
  serumsUsed: number;
  maxSerums: number;
  quarantine: number; // rondas en las que el jugador no puede incubar
  rng: number;
  /** Historial de las acciones del jugador (para el médico "calculador") */
  history: { action: PlayerAction; hadLoad: boolean }[];
  rounds: RoundRecord[];
}

export interface PlayerChoice {
  action: PlayerAction;
  targetId?: string; // para 'swap'
}

/* ---------------------------- Tipos y ventajas ---------------------------- */
const BEATS: Record<DiseaseType, DiseaseType> = {
  VIRAL: DiseaseType.FUNGAL,
  FUNGAL: DiseaseType.BACTERIAL,
  BACTERIAL: DiseaseType.VIRAL
};
/** +1 si el atacante tiene ventaja de tipo, -1 si desventaja (el daño nunca baja de 1) */
export const typeBonus = (attacker: DiseaseType, defender: DiseaseType) => (BEATS[attacker] === defender ? 1 : BEATS[defender] === attacker ? -1 : 0);

export const SKILLS: Record<DiseaseType, { name: string; description: string }> = {
  VIRAL: { name: 'Mutación', description: 'Infección que atraviesa la mascarilla. Gasta 1 carga. Una vez por combate.' },
  BACTERIAL: { name: 'Biopelícula', description: 'Bloquea la vacuna y devuelve 1 de daño. No cuenta para el límite de protección. Una vez por combate.' },
  FUNGAL: { name: 'Esporulación', description: 'Incuba +2 cargas de golpe (puede superar el máximo en 1). Una vez por combate.' }
};

/* ---------------------------- Azar con semilla ---------------------------- */
function nextRand(state: CState): number {
  let a = (state.rng = (state.rng + 0x6d2b79f5) | 0);
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const activeUnit = (s: CState) => s.units.find((u) => u.id === s.activeId && u.alive) ?? null;

/* ---------------------------- Creación ---------------------------- */
export function createContagion(units: Omit<Fighter, 'guardStreak' | 'skillUsed' | 'alive'>[], doctor: Omit<Doctor, 'guardStreak' | 'skillCooldown' | 'doses'> & { doses?: number }, opts: { maxSerums: number; seed: number }): CState {
  const fighters: Fighter[] = units.map((u) => ({ ...u, pv: Math.max(0, Math.min(u.pv, u.maxPv)), guardStreak: 0, skillUsed: false, alive: u.pv > 0 }));
  const first = fighters.find((f) => f.alive);
  return {
    round: 1,
    units: fighters,
    activeId: first?.id ?? null,
    doctor: { ...doctor, doses: doctor.doses ?? 0, guardStreak: 0, skillCooldown: 2 },
    status: first ? 'ACTIVE' : 'DEFEAT',
    serumsUsed: 0,
    maxSerums: opts.maxSerums,
    quarantine: 0,
    rng: opts.seed | 0,
    history: [],
    rounds: []
  };
}

/* ---------------------------- Acciones válidas ---------------------------- */
export interface AvailableActions {
  incubate: boolean;
  infect: boolean;
  encyst: boolean;
  skill: boolean;
  serum: boolean;
  swap: string[];
  reasons: Partial<Record<PlayerAction, string>>;
}

export function availableActions(s: CState, foodHeals: number): AvailableActions {
  const u = activeUnit(s);
  const reasons: AvailableActions['reasons'] = {};
  if (!u || s.status !== 'ACTIVE') return { incubate: false, infect: false, encyst: false, skill: false, serum: false, swap: [], reasons };
  const incubate = s.quarantine === 0 && u.load < u.maxLoad;
  if (s.quarantine > 0) reasons.incubate = 'En cuarentena: no puedes incubar';
  else if (u.load >= u.maxLoad) reasons.incubate = 'Carga vírica al máximo';
  const infect = u.load >= 1;
  if (!infect) reasons.infect = 'Necesitas al menos 1 carga vírica';
  const encyst = u.guardStreak < GUARD_LIMIT;
  if (!encyst) reasons.encyst = `No puedes protegerte más de ${GUARD_LIMIT} rondas seguidas`;
  let skill = !u.skillUsed;
  if (u.skillUsed) reasons.skill = 'Ya usada en este combate';
  else if (u.diseaseType === DiseaseType.VIRAL && u.load < 1) {
    skill = false;
    reasons.skill = 'Necesitas al menos 1 carga vírica';
  } else if (u.diseaseType === DiseaseType.FUNGAL && s.quarantine > 0) {
    skill = false;
    reasons.skill = 'En cuarentena: no puedes incubar';
  }
  const serum = s.serumsUsed < s.maxSerums && foodHeals > 0 && u.pv < u.maxPv;
  if (s.serumsUsed >= s.maxSerums) reasons.serum = 'No quedan sueros para este combate';
  else if (foodHeals <= 0) reasons.serum = 'No tienes curaciones en el inventario';
  else if (u.pv >= u.maxPv) reasons.serum = 'Ya tiene la vida al máximo';
  const swap = s.units.filter((x) => x.alive && x.id !== u.id).map((x) => x.id);
  // Nunca dejar al jugador sin opciones (p. ej. cuarentena + sin carga + quiste agotado)
  const stuck = !incubate && !infect && !encyst && !skill && !serum && swap.length === 0;
  return { incubate, infect, encyst: encyst || stuck, skill, serum, swap, reasons };
}

/* ==========================================================================
   IA del médico
   --------------------------------------------------------------------------
   Decide SIN conocer la elección del jugador, sólo con lo que es público:
   cargas, vida, rachas de protección y (el calculador) tus costumbres.
   ========================================================================== */
const PERSONALITY: Record<Personality, { guard: number; attack: number; prepare: number }> = {
  cautious: { guard: 1.5, attack: 0.8, prepare: 1.1 },
  aggressive: { guard: 0.6, attack: 1.6, prepare: 1.0 },
  calculating: { guard: 1.0, attack: 1.1, prepare: 1.0 },
  boss: { guard: 1.0, attack: 1.25, prepare: 1.0 }
};

export function doctorWeights(s: CState): Partial<Record<DoctorAction, number>> {
  const d = s.doctor;
  const u = activeUnit(s);
  if (!u) return { prepare: 1 };
  const P = PERSONALITY[d.personality];
  const threat = u.load >= 1 || (u.diseaseType === DiseaseType.VIRAL && !u.skillUsed && u.load >= 1);
  const canAttack = d.doses >= 1;
  const canGuard = d.guardStreak < GUARD_LIMIT;
  const canPrepare = d.doses < d.maxDoses;
  const myHit = Math.max(1, d.dmg + typeBonus(d.diseaseType, u.diseaseType));
  const theirHit = Math.max(1, u.dmg + typeBonus(u.diseaseType, d.diseaseType));
  const w: Partial<Record<DoctorAction, number>> = {};

  // ¿Qué suele hacer el jugador cuando tiene carga? (sólo lo aprovecha el calculador y el jefe)
  let infectRate = 0.5;
  if (d.personality === 'calculating' || d.personality === 'boss') {
    const withLoad = s.history.filter((h) => h.hadLoad).slice(-8);
    if (withLoad.length >= 2) infectRate = withLoad.filter((h) => h.action === 'infect' || h.action === 'skill').length / withLoad.length;
  }

  if (!threat) {
    // El jugador no puede hacer daño esta ronda: protegerse sería tirar el turno
    if (canAttack) w.vaccinate = (u.guardStreak >= GUARD_LIMIT ? 2.2 : 1.0) * P.attack;
    if (canPrepare) w.prepare = (canAttack ? 0.7 : 1.4) * P.prepare;
  } else {
    if (canGuard) w.mask = (0.5 + infectRate * 0.6) * P.guard * (d.pv <= theirHit ? 1.7 : 1);
    if (canAttack) w.vaccinate = (0.45 + (1 - infectRate) * 0.4) * P.attack * (u.pv <= myHit ? 1.8 : 1) * (u.guardStreak >= GUARD_LIMIT ? 1.8 : 1);
    if (canPrepare) w.prepare = 0.3 * P.prepare * (canAttack ? 0.7 : 1.3);
  }

  // Habilidades de jefe
  if (d.isBoss && d.skillCooldown <= 0) {
    if ((d.bossSkill === 'quarantine' || d.bossSkill === 'both') && u.load === 0 && s.quarantine === 0) w.quarantine = 0.9;
    const bench = s.units.filter((x) => x.alive && x.id !== u.id).length;
    if ((d.bossSkill === 'broad' || d.bossSkill === 'both') && d.doses >= 2 && bench > 0) w.broad = 0.8 + bench * 0.2;
  }

  // Siempre hay al menos una opción posible
  if (Object.keys(w).length === 0) {
    if (canPrepare) w.prepare = 1;
    else if (canAttack) w.vaccinate = 1;
    else w.mask = 1;
  }
  return w;
}

/** Probabilidades normalizadas (lo que ve el jugador con una Torre de Mando alta) */
export function doctorOdds(s: CState): Partial<Record<DoctorAction, number>> {
  const w = doctorWeights(s);
  const total = Object.values(w).reduce((a, b) => a + (b ?? 0), 0) || 1;
  const out: Partial<Record<DoctorAction, number>> = {};
  for (const [k, v] of Object.entries(w)) out[k as DoctorAction] = Math.round(((v ?? 0) / total) * 100);
  return out;
}

function chooseDoctor(s: CState): DoctorAction {
  const w = doctorWeights(s);
  const entries = Object.entries(w) as [DoctorAction, number][];
  const total = entries.reduce((a, [, v]) => a + v, 0);
  let r = nextRand(s) * total;
  for (const [k, v] of entries) {
    r -= v;
    if (r <= 0) return k;
  }
  return entries[entries.length - 1][0];
}

/* ==========================================================================
   Resolución de una ronda
   ========================================================================== */
const PLAYER_LABEL: Record<PlayerAction, string> = {
  incubate: 'incuba',
  infect: 'infecta',
  encyst: 'se enquista',
  skill: 'usa su habilidad',
  serum: 'se inyecta un suero',
  swap: 'se retira'
};
const DOCTOR_LABEL: Record<DoctorAction, string> = {
  prepare: 'prepara una vacuna',
  vaccinate: 'vacuna',
  mask: 'se pone la mascarilla',
  quarantine: 'decreta CUARENTENA',
  broad: 'lanza un antibiótico de amplio espectro'
};

export function playRound(s: CState, choice: PlayerChoice, foodHeals: number, forcedDoctor?: DoctorAction): RoundRecord {
  if (s.status !== 'ACTIVE') throw new Error('El combate ya ha terminado');
  const u = activeUnit(s);
  if (!u) throw new Error('No hay ningún monstruo en combate');
  const av = availableActions(s, foodHeals);
  const a = choice.action;
  if (a === 'swap') {
    if (!choice.targetId || !av.swap.includes(choice.targetId)) throw new Error('No puedes cambiar a ese monstruo');
  } else if (!av[a]) {
    throw new Error(av.reasons[a] ?? 'Acción no disponible');
  }

  const d = s.doctor;
  const dAct = forcedDoctor ?? chooseDoctor(s);
  s.history.push({ action: a, hadLoad: u.load >= 1 });

  const rec: RoundRecord = {
    round: s.round,
    unitId: u.id,
    player: a,
    doctor: dAct,
    unitDamage: [],
    doctorDamage: 0,
    playerBlocked: false,
    doctorBlocked: false,
    reflected: 0,
    healed: 0,
    clash: false,
    survivedBySpeed: null,
    swappedTo: null,
    fainted: [],
    autoSwapTo: null,
    text: '',
    snapshot: null as any
  };

  // --- Efectos "preparatorios" del jugador ---
  const skill = a === 'skill';
  const viralSkill = skill && u.diseaseType === DiseaseType.VIRAL;
  const bactSkill = skill && u.diseaseType === DiseaseType.BACTERIAL;
  const fungSkill = skill && u.diseaseType === DiseaseType.FUNGAL;
  if (skill) u.skillUsed = true;

  let target: Fighter = u; // quién recibe la vacuna
  if (a === 'swap') {
    const next = s.units.find((x) => x.id === choice.targetId)!;
    s.activeId = next.id;
    target = next;
    rec.swappedTo = next.id;
  }
  if (a === 'incubate') u.load = Math.min(u.maxLoad, u.load + 1);
  if (fungSkill) u.load = Math.min(u.maxLoad + 1, u.load + 2);
  if (a === 'serum') {
    s.serumsUsed += 1;
    const before = u.pv;
    u.pv = Math.min(u.maxPv, u.pv + 1);
    rec.healed = u.pv - before;
  }

  const playerAttacks = a === 'infect' || viralSkill;
  const playerGuards = a === 'encyst' || bactSkill;
  if (playerAttacks) u.load -= 1;

  // --- Efectos del médico ---
  const doctorAttacks = dAct === 'vaccinate' || dAct === 'broad';
  const doctorGuards = dAct === 'mask';
  if (dAct === 'prepare') d.doses = Math.min(d.maxDoses, d.doses + 1);
  if (dAct === 'vaccinate') d.doses -= 1;
  if (dAct === 'broad') {
    d.doses -= 2;
    d.skillCooldown = 4;
  }
  if (dAct === 'quarantine') {
    s.quarantine = 2;
    d.skillCooldown = 4;
  }

  // --- Daño ---
  let toDoctor = 0;
  if (playerAttacks) {
    if (doctorGuards && !viralSkill) rec.playerBlocked = true;
    else toDoctor = Math.max(1, u.dmg + typeBonus(u.diseaseType, d.diseaseType));
  }
  let toTarget = 0;
  if (doctorAttacks) {
    // Al cambiar de monstruo, el que entra no está protegido
    const guarded = playerGuards && target === u;
    if (guarded) {
      rec.doctorBlocked = true;
      if (bactSkill) {
        rec.reflected = 1;
        toDoctor += 1;
      }
    } else {
      toTarget = Math.max(1, d.dmg + typeBonus(d.diseaseType, target.diseaseType));
    }
  }
  rec.clash = toDoctor > 0 && toTarget > 0 && playerAttacks;

  // Ambos caerían a la vez: el más rápido aguanta con 1 PV
  if (toDoctor >= d.pv && toTarget >= target.pv && rec.clash) {
    if (target.speed >= d.speed) {
      toTarget = target.pv - 1;
      rec.survivedBySpeed = 'unit';
    } else {
      toDoctor = d.pv - 1;
      rec.survivedBySpeed = 'doctor';
    }
  }

  d.pv = Math.max(0, d.pv - toDoctor);
  rec.doctorDamage = toDoctor;
  if (toTarget > 0) {
    target.pv = Math.max(0, target.pv - toTarget);
    rec.unitDamage.push({ id: target.id, amount: toTarget });
  }
  if (dAct === 'broad') {
    for (const x of s.units) {
      if (x.alive && x !== target && x.id !== u.id) {
        x.pv = Math.max(0, x.pv - 1);
        rec.unitDamage.push({ id: x.id, amount: 1 });
      }
    }
  }

  // --- Rachas de protección ---
  if (a === 'encyst') u.guardStreak += 1;
  else if (!bactSkill) u.guardStreak = 0;
  if (a === 'swap') target.guardStreak = 0;
  d.guardStreak = doctorGuards ? d.guardStreak + 1 : 0;

  // --- Bajas ---
  for (const x of s.units) {
    if (x.alive && x.pv <= 0) {
      x.alive = false;
      x.load = 0;
      rec.fainted.push(x.id);
    }
  }
  if (d.pv <= 0) {
    s.status = 'VICTORY';
  } else if (!activeUnit(s)) {
    const next = s.units.find((x) => x.alive);
    if (next) {
      s.activeId = next.id;
      rec.autoSwapTo = next.id;
    } else {
      s.status = 'DEFEAT';
      s.activeId = null;
    }
  }

  // --- Fin de ronda ---
  if (s.quarantine > 0 && dAct !== 'quarantine') s.quarantine -= 1;
  if (d.skillCooldown > 0 && dAct !== 'quarantine' && dAct !== 'broad') d.skillCooldown -= 1;
  s.round += 1;
  if (s.status === 'ACTIVE' && s.round > MAX_ROUNDS) {
    s.status = 'DEFEAT';
  }

  rec.text = narrate(s, rec, u, target);
  rec.snapshot = snapshot(s);
  s.rounds.push(rec);
  return rec;
}

function snapshot(s: CState): RoundRecord['snapshot'] {
  const units: RoundRecord['snapshot']['units'] = {};
  for (const u of s.units) units[u.id] = { pv: u.pv, load: u.load, guardStreak: u.guardStreak, alive: u.alive, skillUsed: u.skillUsed };
  return { units, activeId: s.activeId, doctor: { pv: s.doctor.pv, doses: s.doctor.doses, guardStreak: s.doctor.guardStreak }, quarantine: s.quarantine };
}

function narrate(s: CState, r: RoundRecord, u: Fighter, target: Fighter): string {
  const d = s.doctor;
  const pl = r.player === 'skill' ? `usa ${SKILLS[u.diseaseType].name}` : PLAYER_LABEL[r.player];
  const parts = [`${u.name} ${pl} · ${d.name} ${DOCTOR_LABEL[r.doctor]}.`];
  if (r.swappedTo) parts.push(`${target.name} entra en combate.`);
  if (r.playerBlocked) parts.push('¡La mascarilla frena la infección!');
  if (r.doctorBlocked) parts.push(r.reflected ? '¡La biopelícula devuelve la vacuna!' : '¡El quiste resiste la vacuna!');
  if (r.clash) parts.push('¡Choque! Ambos se alcanzan.');
  if (r.doctorDamage > 0) parts.push(`${d.name} pierde ${r.doctorDamage} PV.`);
  for (const dmg of r.unitDamage) parts.push(`${s.units.find((x) => x.id === dmg.id)?.name} pierde ${dmg.amount} PV.`);
  if (r.healed) parts.push(`${u.name} recupera ${r.healed} PV.`);
  if (r.survivedBySpeed === 'unit') parts.push(`${target.name} es más rápido y aguanta con 1 PV.`);
  if (r.survivedBySpeed === 'doctor') parts.push(`${d.name} es más rápido y aguanta con 1 PV.`);
  for (const id of r.fainted) parts.push(`💀 ${s.units.find((x) => x.id === id)?.name} cae.`);
  if (r.autoSwapTo) parts.push(`${s.units.find((x) => x.id === r.autoSwapTo)?.name} toma el relevo.`);
  if (s.status === 'VICTORY') parts.push(`🦠 ¡${d.name} ha sido infectado! Provincia contagiada.`);
  if (s.status === 'DEFEAT') parts.push(s.units.some((x) => x.alive) ? '⏱️ El brote se ha contenido: se acabó el tiempo.' : '💉 Tu cepa ha sido erradicada.');
  return parts.join(' ');
}

/* ==========================================================================
   Piloto automático (expediciones): juega por el jugador con una IA sencilla
   ========================================================================== */
export function autoChoice(s: CState, foodHeals: number): PlayerChoice {
  const u = activeUnit(s)!;
  const d = s.doctor;
  const av = availableActions(s, foodHeals);
  const r = nextRand(s);
  const hitMe = Math.max(1, d.dmg + typeBonus(d.diseaseType, u.diseaseType));
  if (av.serum && u.pv <= hitMe && d.doses === 0) return { action: 'serum' };
  if (av.skill && u.diseaseType !== DiseaseType.BACTERIAL && r < 0.35) return { action: 'skill' };
  if (d.doses >= 1 && av.encyst && r < 0.4) return { action: av.skill && u.diseaseType === DiseaseType.BACTERIAL ? 'skill' : 'encyst' };
  if (av.infect && (r < 0.75 || !av.incubate)) return { action: 'infect' };
  if (av.incubate) return { action: 'incubate' };
  if (av.encyst) return { action: 'encyst' };
  if (av.serum) return { action: 'serum' };
  if (av.swap[0]) return { action: 'swap', targetId: av.swap[0] };
  return { action: 'encyst' };
}

/** Simula un combate completo con el piloto automático */
export function simulateContagion(s: CState, foodHeals: number) {
  let guard = 0;
  let serums = 0;
  while (s.status === 'ACTIVE' && guard++ < MAX_ROUNDS + 5) {
    const c = autoChoice(s, foodHeals - serums);
    try {
      playRound(s, c, foodHeals - serums);
      if (c.action === 'serum') serums++;
    } catch {
      // Si la elección no era válida, se incuba o se protege como alternativa segura
      const av = availableActions(s, foodHeals - serums);
      playRound(s, { action: av.incubate ? 'incubate' : av.infect ? 'infect' : 'encyst' }, foodHeals - serums);
    }
  }
  return { state: s, serumsUsed: serums };
}
