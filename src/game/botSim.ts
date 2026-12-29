import { TOKEN_SPECS, normalizeChainSpec, type CardDef, type Side, type SigilType, type TaskSpec, type WardSpec } from './cards';
import { getActiveCatalog } from '../data/v4PreviewOverrides';

const activeCards = (ctx?: { isV4Preview?: boolean } | null): Record<string, CardDef> => getActiveCatalog(Boolean(ctx?.isV4Preview));
import { evalLayer1Atk, other, RULES, type AtkMod, type HandCardView, type PlayerView, type UnitView } from './engine';

export interface SimUnit {
  uid: number;
  key: string;
  atkBase: number; // Layer 1 starting Atk before atkMods replay
  atkMods: AtkMod[];
  rawAtk: number; // cached Layer 1 Atk for heuristics
  rawHp: number;
  baseAtk: number;
  baseHp: number;
  tmpAtk: number; // cached this-round Atk delta
  pierce: boolean;
  bubble?: boolean;
  lifesteal?: boolean;
  ward?: WardSpec | null;
  repelActive?: boolean;
  stunned: boolean;
  token: boolean;
  enteredSeq: number;
}

export interface SimSigil {
  key: string;
  sigilType: SigilType;
  cd: number | '∞';
  progress: number;
  enteredSeq: number;
  canUseNow?: boolean;
}

export interface SimCard {
  uid: number;
  key: string;
  cost: number;
  ok: boolean;
  lanes: number[] | null;
  sigilSlots: number[] | null;
  targets: string[] | null;
  targetWardCosts?: Record<string, string>;
  castAnywhere?: boolean;
}

export interface SimState {
  me: Side;
  opp: Side;
  round: number;
  phase: PlayerView['phase'];
  reactStarted: boolean;
  first: Side;
  passed: Record<Side, boolean>;
  eggs: Record<Side, number>;
  maxEggs: Record<Side, number>;
  hp: Record<Side, number>;
  deck: Record<Side, number>;
  handCount: Record<Side, number>;
  discardUnitCount: Record<Side, number>;
  lanes: Record<Side, (SimUnit | null)[]>;
  sigils: Record<Side, (SimSigil | null)[]>;
  myHand: SimCard[];
  extraDraws: Record<Side, number>;
  baseDmgDealt: Record<Side, number>;
  cardsPlayedFromHand: number;
  priorPlayedFromHand: Record<Side, number>;
  peakEggs: Record<Side, number>;
  nextSeq: number;
  nextUid: number;
  winner: Side | 'draw' | null;
  isV4Preview?: boolean;
}

export type SimAction =
  | {
      type: 'play';
      uid: number;
      key: string;
      lane?: number;
      slot?: number;
      target?: string;
    }
  | {
      type: 'useSigil';
      slot: number;
      key: string;
    };

export function simHasSigil(st: SimState, side: Side, key: string): boolean {
  return st.sigils[side].some((s) => s !== null && s.key === key);
}

export function simHasUnitKey(st: SimState, side: Side, key: string): boolean {
  return st.lanes[side].some((u) => u !== null && u.key === key);
}

export function simPassiveBonus(
  st: SimState,
  side: Side,
  u: SimUnit
): { atk: number; posAtk: number; negAtk: number; hp: number } {
  let posAtk = 0;
  let negAtk = 0;
  let hp = 0;
  const addPassiveAtk = (delta: number) => {
    if (delta > 0) posAtk += delta;
    else if (delta < 0) negAtk += -delta;
  };
  const opp = other(side);
  if (side === 'B' && simHasSigil(st, 'B', 'energize')) addPassiveAtk(3);
  for (const s of st.sigils[side]) {
    if (!s) continue;
    const aura = activeCards(st)[s.key]?.passiveAura;
    if (aura) {
      if (aura.atk) addPassiveAtk(aura.atk);
      if (aura.hp) hp += aura.hp;
    }
  }
  for (const s of st.sigils[opp]) {
    if (!s) continue;
    const eAura = activeCards(st)[s.key]?.enemyPassiveAura;
    if (eAura) {
      if (eAura.atk) addPassiveAtk(eAura.atk);
      if (eAura.hp) hp += eAura.hp;
    }
  }
  const uIdx = st.lanes[side].findIndex((ally) => ally?.uid === u.uid);
  st.lanes[side].forEach((ally, allyIdx) => {
    if (!ally) return;
    const isToRight = side === 'B' ? uIdx > allyIdx : uIdx < allyIdx;
    if (ally.key === 'samba_bird' && uIdx >= 0 && isToRight) {
      addPassiveAtk(2);
    }
    const aura = activeCards(st)[ally.key]?.passiveAura;
    if (!aura) return;
    if (aura.includeSelf === false && ally.uid === u.uid) return;
    if (aura.atk) addPassiveAtk(aura.atk);
    if (aura.hp) hp += aura.hp;
  });
  st.lanes[opp].forEach((enemy, eIdx) => {
    if (!enemy) return;
    const ed = activeCards(st)[enemy.key];
    if (ed?.enemyPassiveAura) {
      if (ed.enemyPassiveAura.atk) addPassiveAtk(ed.enemyPassiveAura.atk);
      if (ed.enemyPassiveAura.hp) hp += ed.enemyPassiveAura.hp;
    }
    if (ed?.laneEnemyAtkAura && uIdx >= 0 && eIdx === uIdx) {
      addPassiveAtk(ed.laneEnemyAtkAura);
    }
  });
  return { atk: posAtk - negAtk, posAtk, negAtk, hp };
}

function viewPassiveBonus(
  side: Side,
  sigils: ({ key: string; cd: number | '∞'; sigilType: SigilType } | null)[],
  lanes: (UnitView | null)[],
  u: UnitView,
  oppSigils: ({ key: string; cd: number | '∞'; sigilType: SigilType } | null)[] = [],
  oppLanes: (UnitView | null)[] = [],
  isV4Preview = false
): { atk: number; posAtk: number; negAtk: number; hp: number } {
  const cards = activeCards({ isV4Preview });
  let posAtk = 0;
  let negAtk = 0;
  let hp = 0;
  const addPassiveAtk = (delta: number) => {
    if (delta > 0) posAtk += delta;
    else if (delta < 0) negAtk += -delta;
  };
  if (side === 'B' && sigils.some((s) => s && s.key === 'energize')) addPassiveAtk(3);
  for (const s of sigils) {
    if (!s) continue;
    const aura = cards[s.key]?.passiveAura;
    if (aura) {
      if (aura.atk) addPassiveAtk(aura.atk);
      if (aura.hp) hp += aura.hp;
    }
  }
  for (const s of oppSigils) {
    if (!s) continue;
    const eAura = cards[s.key]?.enemyPassiveAura;
    if (eAura) {
      if (eAura.atk) addPassiveAtk(eAura.atk);
      if (eAura.hp) hp += eAura.hp;
    }
  }
  const uIdx = lanes.findIndex((ally) => ally?.uid === u.uid);
  lanes.forEach((ally, allyIdx) => {
    if (!ally) return;
    const isToRight = side === 'B' ? uIdx > allyIdx : uIdx < allyIdx;
    if (ally.key === 'samba_bird' && uIdx >= 0 && isToRight) {
      addPassiveAtk(2);
    }
    const aura = cards[ally.key]?.passiveAura;
    if (!aura) return;
    if (aura.includeSelf === false && ally.uid === u.uid) return;
    if (aura.atk) addPassiveAtk(aura.atk);
    if (aura.hp) hp += aura.hp;
  });
  oppLanes.forEach((enemy, eIdx) => {
    if (!enemy) return;
    const ed = cards[enemy.key];
    if (ed?.enemyPassiveAura) {
      if (ed.enemyPassiveAura.atk) addPassiveAtk(ed.enemyPassiveAura.atk);
      if (ed.enemyPassiveAura.hp) hp += ed.enemyPassiveAura.hp;
    }
    if (ed?.laneEnemyAtkAura && uIdx >= 0 && eIdx === uIdx) {
      addPassiveAtk(ed.laneEnemyAtkAura);
    }
  });
  return { atk: posAtk - negAtk, posAtk, negAtk, hp };
}

function simEvalLayer1Atk(u: SimUnit, posPassive: number, skipTemp = false): number {
  return evalLayer1Atk({ baseAtk: u.atkBase, atk: u.atkBase, atkMods: u.atkMods }, posPassive, skipTemp);
}

function simSyncCachedAtk(u: SimUnit) {
  const perm = simEvalLayer1Atk(u, 0, true);
  const all = simEvalLayer1Atk(u, 0, false);
  u.rawAtk = Math.max(0, perm);
  u.tmpAtk = all - perm;
}

export function simApplyAtkMod(st: SimState, side: Side, u: SimUnit, mod: AtkMod) {
  const pb = simPassiveBonus(st, side, u);
  const posPassive = pb.posAtk;
  if (mod.kind === 'add') {
    if (mod.amount === 0) return;
    let amount = mod.amount;
    if (amount < 0) {
      const curPosTotal = Math.max(0, simEvalLayer1Atk(u, posPassive) + posPassive);
      amount = -Math.min(curPosTotal, -amount);
    }
    u.atkMods.push({
      kind: 'add',
      amount,
      ...(mod.expiresEndOfRound ? { expiresEndOfRound: true } : {}),
    });
  } else if (mod.kind === 'set') {
    u.atkMods.push({
      kind: 'set',
      amount: Math.max(0, mod.amount),
      ...(mod.expiresEndOfRound ? { expiresEndOfRound: true } : {}),
    });
  } else if (mod.kind === 'double') {
    u.atkMods.push({
      kind: 'double',
      amount: 0,
      ...(mod.expiresEndOfRound ? { expiresEndOfRound: true } : {}),
    });
  }
  simSyncCachedAtk(u);
}

export function simEffAtk(st: SimState, side: Side, u: SimUnit): number {
  if (u.key === 'dahila' || u.key === 'dahlia' || u.key === 'giant_muscle_pig') {
    return Math.max(0, simEffHp(st, side, u));
  }
  const pb = simPassiveBonus(st, side, u);
  let val = Math.max(0, simEvalLayer1Atk(u, pb.posAtk) + pb.posAtk - pb.negAtk);
  const cap = activeCards(st)[u.key]?.maxAtkCap;
  if (cap != null) val = Math.min(val, cap);
  return val;
}

export function simEffHp(st: SimState, side: Side, u: SimUnit): number {
  const pb = simPassiveBonus(st, side, u);
  return u.rawHp + pb.hp;
}

export function simIsShielded(st: SimState, side: Side, u: SimUnit): boolean {
  return !!activeCards(st)[u.key]?.shielded || simHasUnitKey(st, side, 'altruistic_matilda');
}

export function simIsPiercing(st: SimState, side: Side, lane: number, u: SimUnit): boolean {
  if (activeCards(st)[u.key]?.piercing || u.pierce) return true;
  if (side === 'B' && simHasSigil(st, 'B', 'sharp_beaks')) return true;
  for (const dl of [lane - 1, lane + 1]) {
    if (dl >= 1 && dl <= RULES.LANES) {
      const n = st.lanes[side][dl - 1];
      if (n && n.key === 'chemist_pig') return true;
    }
  }
  return false;
}

export function simTotalUnits(st: SimState): number {
  let n = 0;
  for (let i = 0; i < RULES.LANES; i++) {
    if (st.lanes.B[i]) n++;
    if (st.lanes.P[i]) n++;
  }
  return n;
}

export function simUnitsOf(st: SimState, side: Side): { u: SimUnit; lane: number }[] {
  const out: { u: SimUnit; lane: number }[] = [];
  for (let i = 0; i < RULES.LANES; i++) {
    const u = st.lanes[side][i];
    if (u) out.push({ u, lane: i + 1 });
  }
  return out;
}

export function simIsLaneRepelled(st: SimState, enteringSide: Side, lane: number): boolean {
  const opp = other(enteringSide);
  const e = st.lanes[opp][lane - 1];
  return !!(e && e.repelActive);
}

export function simLegalLanes(st: SimState, side: Side, cardKey?: string): number[] {
  const open: number[] = [];
  for (let l = 1; l <= RULES.LANES; l++) {
    if (!st.lanes[side][l - 1]) open.push(l);
  }
  const opp = other(side);
  let allowed = open;
  if (allowed.length > 1) {
    const nonRepelled = allowed.filter((l) => !simIsLaneRepelled(st, side, l));
    if (nonRepelled.length) allowed = nonRepelled;
  }
  if (cardKey && activeCards(st)[cardKey]?.leftmostOpenOnly) {
    if (!allowed.length) return [];
    return [side === 'B' ? allowed[0] : allowed[allowed.length - 1]];
  }
  const guarded = allowed.filter((l) => {
    const e = st.lanes[opp][l - 1];
    return e !== null && !!activeCards(st)[e.key]?.guard;
  });
  return guarded.length ? guarded : allowed;
}

export function simCostOf(st: SimState, key: string): number {
  const d = activeCards(st)[key];
  if (!d) return 99;
  const handCard = st.myHand.find((c) => c.key === key);
  let c = handCard ? handCard.cost : d.cost;
  if (!handCard && d.costPerCreature) c -= simTotalUnits(st);
  return Math.max(0, c);
}

export function simFromView(v: PlayerView): SimState {
  const me = v.side;
  const opp = other(me);
  let seq = 1;

  const mapLanes = (
    side: Side,
    lanes: (UnitView | null)[],
    sigils: ({ key: string; cd: number | '∞'; sigilType: SigilType } | null)[],
    oppLanes: (UnitView | null)[],
    oppSigils: ({ key: string; cd: number | '∞'; sigilType: SigilType } | null)[]
  ): (SimUnit | null)[] =>
    lanes.map((u, laneIdx) => {
      if (!u) return null;
      const pb = viewPassiveBonus(side, sigils, lanes, u, oppSigils, oppLanes, Boolean(v.isV4Preview));
      const atkBase =
        u.atk > 0
          ? u.atk - pb.posAtk + pb.negAtk
          : pb.negAtk > 0
            ? Math.min(u.baseAtk, pb.negAtk) - pb.posAtk
            : -pb.posAtk;
      const rawAtk = Math.max(0, atkBase);
      const rawHp = u.hp - pb.hp;
      // Preserve explicit granted pierce (e.g. Charged Chuck) distinct from dynamic sigil/Chemist aura
      const fromChemist =
        lanes.some((adj, idx) => adj && adj.key === 'chemist_pig' && Math.abs(idx - laneIdx) === 1);
      const fromSharpBeaks = side === 'B' && sigils.some((s) => s && s.key === 'sharp_beaks');
      const innateOrGrantedPierce = u.pierce && !fromChemist && !fromSharpBeaks;
      return {
        uid: u.uid,
        key: u.key,
        atkBase,
        atkMods: [],
        rawAtk,
        rawHp,
        baseAtk: u.baseAtk,
        baseHp: u.baseHp,
        tmpAtk: 0,
        pierce: innateOrGrantedPierce || !!activeCards(v)[u.key]?.piercing,
        bubble: !!u.bubble,
        lifesteal: !!u.lifesteal,
        ward: u.ward ? { ...u.ward } : null,
        repelActive: !!u.repelActive,
        stunned: u.stunned,
        token: u.token,
        enteredSeq: seq++,
      };
    });

  const mapSigils = (
    sigils: ({ key: string; cd: number | '∞'; sigilType: SigilType; canUseNow?: boolean } | null)[]
  ): (SimSigil | null)[] =>
    sigils.map((s) =>
      s
        ? {
            key: s.key,
            sigilType: s.sigilType,
            cd: s.cd,
            progress: 0,
            enteredSeq: seq++,
            canUseNow: !!s.canUseNow,
          }
        : null
    );

  const lanesRecord = {} as Record<Side, (SimUnit | null)[]>;
  lanesRecord[me] = mapLanes(me, v.me.lanes, v.me.sigils, v.opp.lanes, v.opp.sigils);
  lanesRecord[opp] = mapLanes(opp, v.opp.lanes, v.opp.sigils, v.me.lanes, v.me.sigils);

  const sigilsRecord = {} as Record<Side, (SimSigil | null)[]>;
  sigilsRecord[me] = mapSigils(v.me.sigils);
  sigilsRecord[opp] = mapSigils(v.opp.sigils);

  const eggs = {} as Record<Side, number>;
  eggs[me] = v.eggs;
  eggs[opp] = v.opp.eggs;

  const maxEggs = {} as Record<Side, number>;
  maxEggs[me] = v.maxEggs;
  maxEggs[opp] = Math.max(v.round, v.opp.eggs);

  const hp = {} as Record<Side, number>;
  hp[me] = v.me.hp;
  hp[opp] = v.opp.hp;

  const deck = {} as Record<Side, number>;
  deck[me] = v.me.deck;
  deck[opp] = v.opp.deck;

  const handCount = {} as Record<Side, number>;
  handCount[me] = v.me.hand.length;
  handCount[opp] = v.opp.handCount;

  const discardUnitCount = {} as Record<Side, number>;
  discardUnitCount[me] = v.me.discard.filter((k) => activeCards(v)[k]?.type === 'unit').length;
  discardUnitCount[opp] = v.opp.discard.filter((k) => activeCards(v)[k]?.type === 'unit').length;

  const myHand: SimCard[] = v.me.hand.map((h: HandCardView) => ({
    uid: h.uid,
    key: h.key,
    cost: h.cost,
    ok: h.ok,
    lanes: h.lanes ? [...h.lanes] : null,
    sigilSlots: h.sigilSlots ? [...h.sigilSlots] : null,
    targets: h.targets ? [...h.targets] : null,
    targetWardCosts: h.targetWardCosts ? { ...h.targetWardCosts } : undefined,
    castAnywhere: !!h.castAnywhere,
  }));

  return {
    me,
    opp,
    round: v.round,
    phase: v.phase,
    reactStarted: !!v.reactStarted,
    first: v.first,
    passed: { B: v.passed.B, P: v.passed.P },
    eggs,
    maxEggs,
    hp,
    deck,
    handCount,
    discardUnitCount,
    lanes: lanesRecord,
    sigils: sigilsRecord,
    myHand,
    extraDraws: { B: 0, P: 0 },
    baseDmgDealt: { B: 0, P: 0 },
    cardsPlayedFromHand: 0,
    priorPlayedFromHand: {
      B: me === 'B' ? (v.playedFromHandThisRound ?? 0) : 0,
      P: me === 'P' ? (v.playedFromHandThisRound ?? 0) : 0,
    },
    peakEggs: {
      B: me === 'B' ? Math.max(v.eggs, v.maxEggs, v.peakEggsThisRound ?? 0) : Math.max(v.opp.eggs, v.round),
      P: me === 'P' ? Math.max(v.eggs, v.maxEggs, v.peakEggsThisRound ?? 0) : Math.max(v.opp.eggs, v.round),
    },
    nextSeq: seq + 10,
    nextUid: 100000,
    winner: v.winner,
    isV4Preview: Boolean(v.isV4Preview),
  };
}

export function cloneSim(st: SimState): SimState {
  return {
    me: st.me,
    opp: st.opp,
    round: st.round,
    phase: st.phase,
    reactStarted: st.reactStarted,
    first: st.first,
    passed: { B: st.passed.B, P: st.passed.P },
    eggs: { B: st.eggs.B, P: st.eggs.P },
    maxEggs: { B: st.maxEggs.B, P: st.maxEggs.P },
    hp: { B: st.hp.B, P: st.hp.P },
    deck: { B: st.deck.B, P: st.deck.P },
    handCount: { B: st.handCount.B, P: st.handCount.P },
    discardUnitCount: { B: st.discardUnitCount.B, P: st.discardUnitCount.P },
    lanes: {
      B: st.lanes.B.map((u) => (u ? { ...u, atkMods: u.atkMods.map((m) => ({ ...m })), ward: u.ward ? { ...u.ward } : null } : null)),
      P: st.lanes.P.map((u) => (u ? { ...u, atkMods: u.atkMods.map((m) => ({ ...m })), ward: u.ward ? { ...u.ward } : null } : null)),
    },
    sigils: {
      B: st.sigils.B.map((s) => (s ? { ...s } : null)),
      P: st.sigils.P.map((s) => (s ? { ...s } : null)),
    },
    myHand: st.myHand.map((c) => ({ ...c, targetWardCosts: c.targetWardCosts ? { ...c.targetWardCosts } : undefined })),
    extraDraws: { B: st.extraDraws.B, P: st.extraDraws.P },
    baseDmgDealt: { B: st.baseDmgDealt.B, P: st.baseDmgDealt.P },
    cardsPlayedFromHand: st.cardsPlayedFromHand,
    priorPlayedFromHand: { B: st.priorPlayedFromHand.B, P: st.priorPlayedFromHand.P },
    peakEggs: { B: st.peakEggs.B, P: st.peakEggs.P },
    nextSeq: st.nextSeq,
    nextUid: st.nextUid,
    winner: st.winner,
  };
}

function simCheckWin(st: SimState) {
  if (st.winner) return;
  const b = st.hp.B <= 0;
  const p = st.hp.P <= 0;
  if (b && p) st.winner = 'draw';
  else if (b) st.winner = 'P';
  else if (p) st.winner = 'B';
}

function simSpendSigilCharge(st: SimState, side: Side, idx: number) {
  const s = st.sigils[side][idx];
  if (!s || s.sigilType !== 'charge' || typeof s.cd !== 'number') return;
  s.cd--;
  if (s.cd <= 0) st.sigils[side][idx] = null;
}

function simAddDraw(st: SimState, side: Side, n: number) {
  const space = Math.max(0, RULES.MAX_HAND - st.handCount[side]);
  const actual = Math.min(n, st.deck[side], space);
  if (actual > 0) {
    st.deck[side] -= actual;
    st.handCount[side] += actual;
    st.extraDraws[side] += actual;
  }
}

function simNoteDamageForQuests(st: SimState, dmg: number) {
  if (dmg <= 0) return;
  for (let i = 0; i < st.sigils.B.length; i++) {
    const s = st.sigils.B[i];
    if (!s || s.key !== 'destruct_o_meter') continue;
    s.progress += dmg;
    if (s.progress >= 8) {
      st.sigils.B[i] = null;
      simAddDraw(st, 'B', 2);
    }
  }
}

export function simHealBaseCapped(st: SimState, side: Side, amount: number) {
  if (amount <= 0) return;
  if (st.hp[side] >= RULES.BASE_HP) return;
  st.hp[side] = Math.min(RULES.BASE_HP, st.hp[side] + amount);
}

export function simDamageUnit(st: SimState, side: Side, lane: number, amount: number): { dealt: number; excess: number } {
  const u = st.lanes[side][lane - 1];
  // Stage 1: incoming >= 1 check (0-damage does not pop Bubble)
  if (!u || amount <= 0) return { dealt: 0, excess: 0 };
  // Stage 2: Bubble pops to 0 BEFORE Shielded/modifiers and suppresses all damage triggers
  if (u.bubble) {
    u.bubble = false;
    return { dealt: 0, excess: 0 };
  }
  // Stage 3: Damage modifiers & reductions
  const d = activeCards(st)[u.key];
  let dmg = amount;
  if (simIsShielded(st, side, u)) dmg = Math.max(0, dmg - 1);
  if (d?.flatDmgReduce) dmg = Math.max(0, dmg - d.flatDmgReduce);
  if (d?.dmgCap != null && dmg > d.dmgCap) dmg = d.dmgCap;
  // Stage 4: Apply final damage
  const before = Math.max(simEffHp(st, side, u), 0);
  u.rawHp -= dmg;
  const excess = Math.max(0, dmg - before);
  if (side === 'P' && dmg > 0) simNoteDamageForQuests(st, dmg);
  return { dealt: dmg, excess };
}

/** Estimate the tactical magnitude of any TaskSpec across the full 590-card catalog. */
export function simTaskValue(spec: TaskSpec | undefined, st: SimState, side: Side): number {
  if (!spec) return 0;
  const opp = other(side);
  let val = 0;
  switch (spec.t) {
    case 'draw':
      val = (spec.n ?? 1) * 2.4;
      break;
    case 'drawKeepDiscard':
    case 'deckPeekKeep':
      val = (spec.keepCount ?? 1) * 2.5;
      break;
    case 'firecrackersV4':
      val = Math.max(1.5, simUnitsOf(st, opp).length * 1.15 + 0.8);
      break;
    case 'scheduleBeforeCombatThisRound':
      val = 2.4;
      break;
    case 'birdquake':
      val = st.isV4Preview ? 4.8 : 4.2;
      break;
    case 'addCardToHand':
      val = 2.0 * (spec.count ?? 1);
      break;
    case 'eggBonus':
    case 'restoreSpentEggs':
      val = (spec.n ?? 1) * (st.round <= 5 ? 2.1 : 1.2);
      break;
    case 'loseOppEggs':
      val = (spec.n ?? 1) * 1.9;
      break;
    case 'damageAny':
    case 'dealDamage': {
      const amt = spec.amount ?? 1;
      const mult =
        spec.scope === 'allEnemies' || spec.scope === 'allEnemyUnits'
          ? Math.max(1.5, simUnitsOf(st, opp).length * 0.9 + 0.6)
          : 1.0;
      val = amt * 1.15 * mult;
      break;
    }
    case 'damageBase':
      val = (spec.to === 'self' ? -0.6 : 1.0) * (spec.amount ?? 1) * (st.hp[opp] <= 8 ? 1.5 : 1.0);
      break;
    case 'healBase':
      val = (spec.to === 'enemy' ? -0.5 : 1.0) * (spec.amount ?? 1) * (st.hp[side] <= 10 ? 1.25 : 0.75);
      break;
    case 'token':
    case 'makeToken': {
      const td = spec.spec ? activeCards(st)[TOKEN_SPECS[spec.spec]] : null;
      const perTok = td ? 1.0 + (td.atk ?? 1) * 0.85 + (td.hp ?? 1) * 0.7 : 2.3;
      val = perTok * (spec.count ?? 1);
      break;
    }
    case 'modStats':
    case 'buffPig':
    case 'buffAllPigs': {
      const atk = spec.atk ?? 0;
      const hp = spec.hp ?? 0;
      const scope = spec.scope || (spec.t === 'buffAllPigs' ? 'allOwnUnits' : 'ownUnit');
      const isEnemyDebuff = scope === 'enemyUnit' || scope === 'allEnemyUnits' || scope === 'sameLaneEnemy';
      const mag = isEnemyDebuff ? Math.abs(atk) * 1.0 + Math.abs(hp) * 0.8 : Math.max(0, atk) * 1.05 + Math.max(0, hp) * 0.85;
      const multi =
        scope === 'allOwnUnits' || scope === 'allOtherOwnUnits'
          ? Math.max(1.3, simUnitsOf(st, side).length * 0.8)
          : scope === 'allEnemyUnits'
            ? Math.max(1.2, simUnitsOf(st, opp).length * 0.75)
            : 1.0;
      val = mag * multi * (spec.temporary ? 0.72 : 1.0);
      break;
    }
    case 'tmpAtk':
      val = (spec.n ?? 1) * 0.75;
      break;
    case 'bonusAttack':
      val = 2.6;
      break;
    case 'allBonus':
      val = 2.5 + simUnitsOf(st, side).length * 1.4;
      break;
    case 'stunUnit':
      val = spec.scope === 'allEnemyUnits' ? 3.8 : 2.1;
      break;
    case 'destroyTarget':
      val = spec.scope === 'allEnemyUnits' ? 5.5 : 3.6;
      break;
    case 'recallTarget':
      val = spec.scope === 'allEnemyUnits' ? 4.4 : 2.4;
      break;
    case 'stealUnit':
      val = 4.2;
      break;
    case 'siphon': {
      const amt = spec.amount ?? 1;
      const mult =
        spec.scope === 'allEnemies' || spec.scope === 'allEnemyUnits'
          ? Math.max(1.5, simUnitsOf(st, opp).length * 0.9 + 0.6)
          : 1.0;
      const healScale = st.hp[side] < RULES.BASE_HP ? (st.hp[side] <= 10 ? 0.9 : 0.55) : 0;
      val = amt * (1.15 + healScale) * mult;
      break;
    }
    case 'grantTrait': {
      const traits = spec.grantTraits ?? [];
      let tVal = 0;
      for (const tr of traits) {
        if (tr === 'bubble') tVal += 2.2;
        else if (tr === 'lifesteal') tVal += 2.0;
        else if (tr === 'ward') tVal += 1.6;
        else tVal += 1.5;
      }
      val = tVal || 1.6;
      break;
    }
    default:
      val = 1.5;
      break;
  }
  if (spec.then && spec.then.length > 0) {
    for (const sub of spec.then) {
      val += simTaskValue(sub, st, side) * 0.75;
    }
  }
  return Math.min(7.5, Math.max(0, val));
}

/**
 * Metadata-driven ongoing passive/engine threat score for ANY unit in the 590-card catalog.
 * Computed INDEPENDENTLY of current `effAtk` so 0-Atk engines (e.g. after Desert Pig) still
 * register as high-priority threats to remove, damage, stun, or block.
 */
export function simUnitOngoingThreat(st: SimState, side: Side, lane: number, u: SimUnit): number {
  const d = activeCards(st)[u.key];
  if (!d) return 0;
  const opp = other(side);
  const allies = simUnitsOf(st, side);
  const otherAllies = Math.max(0, allies.length - 1);
  const enemies = simUnitsOf(st, opp);

  // Hand-tuned signature engine anchors (prevents regression on starter & flagship cards)
  let tuned = 0;
  switch (u.key) {
    case 'altruistic_matilda':
      tuned = 4.4 + otherAllies * 1.2 + (st.hp[side] <= 10 ? 1.8 : 0.6);
      break;
    case 'chemist_pig': {
      let adjAtk = 0;
      for (const dl of [lane - 1, lane + 1]) {
        if (dl >= 1 && dl <= RULES.LANES) {
          const adj = st.lanes[side][dl - 1];
          if (adj) adjAtk += simEffAtk(st, side, adj);
        }
      }
      tuned = 1.4 + adjAtk * 0.55 + (lane === 2 || lane === 3 ? 0.45 : 0);
      break;
    }
    case 'rainbird':
      tuned = 1.3;
      break;
    case 'hockey_matilda':
      tuned = 4.0;
      break;
    case 'general_grunter':
      tuned = 2.6;
      break;
    case 'matilda':
      tuned = Math.max(1.2, 3.4 - st.round * 0.25);
      break;
    case 'courtney':
      tuned = Math.max(2.0, 5.6 - st.round * 0.35);
      break;
    case 'leonard':
      tuned = 4.0;
      break;
    case 'zeta':
      tuned = 7.4;
      break;
    case 'ceremony_pig':
      tuned = 3.2;
      break;
    case 'little_turret':
      tuned = 1.8;
      break;
    case 'samba_bird':
      tuned = 2.6 + otherAllies * 0.9;
      break;
    case 'righty':
      tuned = 2.5;
      break;
  }

  // Generic full-catalog metadata evaluation (independent of current Atk!)
  let meta = 0;
  if (d.passiveAura) {
    const affected = d.passiveAura.includeSelf === false ? otherAllies + 0.8 : allies.length + 0.6;
    meta += (Math.max(0, d.passiveAura.atk ?? 0) * 1.1 + Math.max(0, d.passiveAura.hp ?? 0) * 0.85) * affected;
  }
  if (d.enemyPassiveAura) {
    const affected = enemies.length + 0.9;
    meta += (Math.abs(d.enemyPassiveAura.atk ?? 0) * 1.05 + Math.abs(d.enemyPassiveAura.hp ?? 0) * 0.85) * affected;
  }
  if (d.costAura) {
    meta += st.round <= 6 ? 4.2 : 2.5;
  }
  if (d.allowReactUnitPassive) meta += 3.4;
  if (d.otherCardsDmgBonus) meta += d.otherCardsDmgBonus * 2.3;
  if (d.baseDmgExtra) meta += d.baseDmgExtra * 1.5;
  if (d.baseDmgCap != null) meta += 2.6;
  if (d.baseTrickImmune) meta += 2.2;
  if (d.baseWard) {
    const wAmt = d.baseWard.kind === 'resource' || d.baseWard.kind === 'baseDmg' ? d.baseWard.amount : 1;
    meta += 1.7 * Math.max(1, wAmt);
  }
  if (d.doubleStunDuration) meta += 1.4;
  if (d.darkShamanStealMaxHp != null) meta += 2.2;
  if (d.redirectOwnBaseDmg || d.redirectAllyLethal || d.redirectAdjEnemyAttacks) meta += 2.4;
  if (d.grantOtherAlliesGuard) meta += 2.0 + otherAllies * 0.55;
  if (d.carryOverEggs) meta += 1.8 + d.carryOverEggs * 0.65;
  if (d.blockEnemyPlayMaxAtk != null) meta += 2.4;
  if (d.laneEnemyAtkAura) meta += Math.abs(d.laneEnemyAtkAura) * 1.15;
  if (d.condAura) meta += (Math.abs(d.condAura.atk ?? 0) + Math.abs(d.condAura.hp ?? 0)) * 1.25;
  if (d.floorHpWhileOtherAlly) meta += 1.4;

  // Repeatable triggers (Rally, on-play, on-draw, on-ally, on-damage, on-pass, before-combat)
  if (d.sor) meta += 1.1 + simTaskValue(d.sor, st, side) * 1.15;
  if (d.onPlayCard) meta += 1.4 + simTaskValue(d.onPlayCard, st, side) * 1.15;
  if (d.onPlayCardFromHand) meta += 1.4 + simTaskValue(d.onPlayCardFromHand, st, side) * 1.15;
  if (d.onPlayTrick) meta += 1.1 + simTaskValue(d.onPlayTrick, st, side) * 0.95;
  if (d.onAllyPlayed) meta += 1.2 + simTaskValue(d.onAllyPlayed, st, side) * 1.0;
  if (d.onEnemyPlayed) meta += 1.2 + simTaskValue(d.onEnemyPlayed, st, side) * 1.0;
  if (d.onDrawCard) meta += 1.3 + simTaskValue(d.onDrawCard, st, side) * 1.05;
  if (d.onAllyDestroyed) meta += 0.9 + simTaskValue(d.onAllyDestroyed, st, side) * 0.85;
  if (d.onOtherAllyDestroyed) meta += 0.9 + simTaskValue(d.onOtherAllyDestroyed, st, side) * 0.85;
  if (d.onAnyAllyDamage) meta += 0.9 + simTaskValue(d.onAnyAllyDamage, st, side) * 0.8;
  if (d.onAnyAllyDamageSurvive) meta += 0.9 + simTaskValue(d.onAnyAllyDamageSurvive, st, side) * 0.8;
  if (d.onTakeDamage) meta += 0.8 + simTaskValue(d.onTakeDamage, st, side) * 0.75;
  if (d.onTakeDamageSurvive) meta += 0.8 + simTaskValue(d.onTakeDamageSurvive, st, side) * 0.75;
  if (d.onOwnBaseDamage) meta += 0.8 + simTaskValue(d.onOwnBaseDamage, st, side) * 0.75;
  if (d.onAnyEnemyUnitDamaged) meta += 1.0 + simTaskValue(d.onAnyEnemyUnitDamaged, st, side) * 0.85;
  if (d.onAllyAttack) meta += 0.9 + simTaskValue(d.onAllyAttack, st, side) * 0.8;
  if (d.onAllyAttackUnit) meta += 0.8 + simTaskValue(d.onAllyAttackUnit, st, side) * 0.75;
  if (d.onEnemyAttackUnit) meta += 0.8 + simTaskValue(d.onEnemyAttackUnit, st, side) * 0.75;
  if (d.onEnemyBeforeAttack) meta += 0.9 + simTaskValue(d.onEnemyBeforeAttack, st, side) * 0.8;
  if (d.onEnemyPass) meta += 0.9 + simTaskValue(d.onEnemyPass, st, side) * 0.8;
  if (d.onStunEnemy) meta += 0.8 + simTaskValue(d.onStunEnemy, st, side) * 0.7;
  if (d.onAllyMove) meta += 0.8 + simTaskValue(d.onAllyMove, st, side) * 0.7;
  if (d.beforeCombat && d.beforeCombat.t !== 'bonusAttack') {
    meta += 1.0 + simTaskValue(d.beforeCombat, st, side);
  }

  return Math.max(tuned, meta);
}

export function simDamageBase(st: SimState, side: Side, amount: number): number {
  if (amount <= 0) return 0;
  if (side === 'B') {
    const auraIdx = st.sigils.B.findIndex((s) => s && s.key === 'aura_of_fortitude');
    if (auraIdx >= 0) {
      simSpendSigilCharge(st, 'B', auraIdx);
      return 0;
    }
  }
  let dmg = amount;
  if (simHasUnitKey(st, side, 'altruistic_matilda')) dmg = Math.max(0, dmg - 1);
  st.baseDmgDealt[other(side)] += dmg;
  st.hp[side] = Math.max(0, st.hp[side] - dmg);
  if (side === 'P' && dmg > 0) simNoteDamageForQuests(st, dmg);
  return dmg;
}

/** Fast heuristic target chooser for mid-combat Finale damageAny triggers (Bubbles, Jetpack Pig). */
function pickSmartCombatDamageTarget(st: SimState, actingSide: Side, amount: number, currentCombatLane: number): number {
  const targetSide = other(actingSide);
  const effectiveBaseDmg =
    targetSide === 'B' && st.sigils.B.some((s) => s && s.key === 'aura_of_fortitude')
      ? 0
      : targetSide === 'B' && simHasUnitKey(st, 'B', 'altruistic_matilda')
        ? Math.max(0, amount - 1)
        : amount;

  // 1. Immediate lethal on enemy base always wins!
  if (effectiveBaseDmg >= st.hp[targetSide] && st.hp[targetSide] > 0) {
    return simDamageBase(st, targetSide, amount);
  }

  // 2. Score each enemy unit target — huge priority to killing units in LATER lanes before they attack!
  let bestLane = -1;
  let bestScore = effectiveBaseDmg * (st.hp[targetSide] <= 6 ? 1.7 : 1.05);

  for (let l = 1; l <= RULES.LANES; l++) {
    const u = st.lanes[targetSide][l - 1];
    if (!u) continue;
    const effHp = simEffHp(st, targetSide, u);
    if (effHp <= 0) continue;
    const effAtk = simEffAtk(st, targetSide, u);
    const dmg = simIsShielded(st, targetSide, u) ? Math.max(0, amount - 1) : amount;
    if (dmg <= 0) continue;
    const kills = dmg >= effHp;
    const hasNotFought = currentCombatLane > 0 && l > currentCombatLane && !u.stunned;

    let score = dmg * 0.9;
    const ongoingThreat = simUnitOngoingThreat(st, targetSide, l, u);
    if (kills) {
      score += 3.0 + effAtk * 1.3 + ongoingThreat * 1.15 + (activeCards(st)[u.key]?.piercing || simIsPiercing(st, targetSide, l, u) ? 1.5 : 0);
      if (u.key === 'foreman_pig_lockdown') score += 3.5;
      // Preventing an unacted attacker in a later lane saves our unit or base HP!
      if (hasNotFought) {
        const myUnit = st.lanes[actingSide][l - 1];
        if (!myUnit) score += effAtk * 1.4;
        else score += Math.min(effAtk, simEffHp(st, actingSide, myUnit)) * 1.2 + 1.5;
      }
      // Small penalty if killing spawns a nasty Finale
      if (u.key === 'quail_gon_jinn') score -= 2.5;
      if (u.key === 'jetpack_pig') score -= 3.5;
      if (u.key === 'bubbles') score -= 1.8;
      if (u.key === 'spies' || u.key === 'zombie_pig' || u.key === 'trojan_egg') score -= 1.5;
      else if (activeCards(st)[u.key]?.death) score -= Math.min(2.6, simTaskValue(activeCards(st)[u.key].death, st, targetSide) * 0.55);
      if (targetSide === 'P' && !u.token && simHasSigil(st, 'P', 'graveyard')) score -= 1.5;
    } else {
      if (ongoingThreat >= 2.2) score += ongoingThreat * 0.35;
      if (u.key === 'rainbird') {
        // Non-lethal chip on Rainbird gets healed back next round!
        score *= 0.2;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestLane = l;
    }
  }

  if (bestLane > 0) {
    return simDamageUnit(st, targetSide, bestLane, amount).dealt;
  } else {
    return simDamageBase(st, targetSide, amount);
  }
}

function mkSimUnit(st: SimState, key: string, token: boolean): SimUnit {
  const d = activeCards(st)[key];
  const baseA = d?.atk ?? 0;
  return {
    uid: ++st.nextUid,
    key,
    atkBase: baseA,
    atkMods: [],
    rawAtk: baseA,
    rawHp: d?.hp ?? 1,
    baseAtk: baseA,
    baseHp: d?.hp ?? 1,
    tmpAtk: 0,
    pierce: !!d?.piercing,
    bubble: !!d?.bubble,
    lifesteal: !!d?.lifesteal,
    ward: d?.ward ? { ...d.ward } : null,
    repelActive: !!d?.repel,
    stunned: false,
    token,
    enteredSeq: st.nextSeq++,
  };
}

function simTriggerCloudCity(st: SimState, side: Side, unit: SimUnit) {
  if (side !== 'B') return;
  const indices = st.sigils.B
    .map((s, idx) => (s && s.key === 'cloud_city' ? { idx, seq: s.enteredSeq } : null))
    .filter((x): x is { idx: number; seq: number } => !!x)
    .sort((a, b) => a.seq - b.seq)
    .map((x) => x.idx);
  for (const ccIdx of indices) {
    if (!st.sigils.B[ccIdx] || st.sigils.B[ccIdx]?.key !== 'cloud_city') continue;
    simApplyAtkMod(st, side, unit, { kind: 'add', amount: 1 });
    unit.rawHp += 1;
    simSpendSigilCharge(st, 'B', ccIdx);
  }
}

function simSpawnToken(
  st: SimState,
  side: Side,
  spec: keyof typeof TOKEN_SPECS,
  opts: { hereLane?: number; chosenLane?: number; cardKey?: string; depth?: number } = {}
) {
  const depth = opts.depth ?? 0;
  if (depth > 4) return;
  const key = opts.cardKey ?? TOKEN_SPECS[spec];
  let lane = opts.chosenLane ?? null;
  if (!lane) {
    if (opts.hereLane) {
      if (st.lanes[side][opts.hereLane - 1]) return;
      if (simIsLaneRepelled(st, side, opts.hereLane)) {
        const hasOtherOpen = st.lanes[side].some((u, idx) => !u && idx + 1 !== opts.hereLane);
        if (hasOtherOpen) return;
      }
      lane = opts.hereLane;
    } else {
      const legal = simLegalLanes(st, side);
      if (!legal.length) return;
      lane = pickFastTokenLane(st, side, key, legal);
    }
  }
  if (!lane || st.lanes[side][lane - 1]) return;
  const unit = mkSimUnit(st, key, true);
  st.lanes[side][lane - 1] = unit;
  simApplyPurpleTriggers(st, side, key, { lane, unit }, st.priorPlayedFromHand[side], depth + 1);
  if (st.lanes[side][lane - 1] === unit && unit.rawHp > 0) {
    simTriggerCloudCity(st, side, unit);
  }
}

/** Fast heuristic for token placement inside nested triggers (e.g., mid-combat or Dagobah). */
function pickFastTokenLane(st: SimState, side: Side, tokenKey: string, legal: number[]): number {
  if (legal.length === 1) return legal[0];
  const opp = other(side);
  const d = activeCards(st)[tokenKey];
  const atk = d?.atk ?? 1;
  const hp = d?.hp ?? 1;
  let bestLane = legal[0];
  let bestScore = -1e9;
  for (const l of legal) {
    const enemy = st.lanes[opp][l - 1];
    let score = (5 - l) * 0.08; // slight preference for earlier lanes when equal
    if (enemy) {
      const eAtk = simEffAtk(st, opp, enemy);
      const eHp = simEffHp(st, opp, enemy);
      const eThreat = simUnitOngoingThreat(st, opp, l, enemy);
      const myDmg = simIsShielded(st, opp, enemy) ? Math.max(0, atk - 1) : atk;
      const eDmg = simIsShielded(st, side, mkSimUnit(st, tokenKey, true)) ? Math.max(0, eAtk - 1) : eAtk;
      if (myDmg >= eHp && eDmg < hp) score += 6 + eAtk + eThreat * 1.1; // clean kill & survive
      else if (myDmg >= eHp) score += 3.5 + eAtk * 0.8 + eThreat * 0.95; // trade
      else if (eThreat >= 2.5 && myDmg > 0) score += 2.0 + eThreat * 0.55; // chip down a dangerous passive engine
      else if (eAtk >= 3) score += eAtk * 0.9; // strong chump block saving Nest/Castle HP
      else score += 0.5;
    } else {
      // Unblocked face pressure
      score += atk * 1.1;
      if (st.lanes[side][l - 2]?.key === 'chemist_pig' || st.lanes[side][l]?.key === 'chemist_pig') {
        score += 1.2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestLane = l;
    }
  }
  return bestLane;
}

export function simCheckDeaths(st: SimState, currentCombatLane = 0) {
  let guard = 0;
  while (!st.winner && guard++ < 8) {
    const dying: { side: Side; lane: number; u: SimUnit; seq: number }[] = [];
    for (let l = 1; l <= RULES.LANES; l++) {
      for (const side of ['B', 'P'] as Side[]) {
        const u = st.lanes[side][l - 1];
        if (u && simEffHp(st, side, u) <= 0) {
          dying.push({ side, lane: l, u, seq: u.enteredSeq });
        }
      }
    }
    if (!dying.length) break;
    dying.sort((a, b) => a.lane - b.lane || a.seq - b.seq);

    const deathSpecs: { side: Side; lane: number; key: string; lifesteal: boolean }[] = [];
    for (const { side, lane, u } of dying) {
      st.lanes[side][lane - 1] = null;
      deathSpecs.push({ side, lane, key: u.key, lifesteal: !!u.lifesteal });
    }

    // 1. Unit Finale triggers in lane/seq order
    for (const { side, lane, key, lifesteal } of deathSpecs) {
      if (st.winner) break;
      const death = activeCards(st)[key]?.death;
      if (!death) continue;
      if (death.t === 'token' && death.spec) {
        simSpawnToken(st, side, death.spec, { hereLane: death.here ? lane : undefined });
      } else if (death.t === 'damageBase') {
        const tgt = death.to === 'enemy' ? other(side) : side;
        const dealt = simDamageBase(st, tgt, death.amount ?? 0);
        if (lifesteal && dealt > 0) simHealBaseCapped(st, side, dealt);
      } else if (death.t === 'damageAny') {
        const dealt = pickSmartCombatDamageTarget(st, side, death.amount ?? 0, currentCombatLane);
        if (lifesteal && dealt > 0) simHealBaseCapped(st, side, dealt);
      } else if (death.t === 'siphon') {
        const dealt = pickSmartCombatDamageTarget(st, side, death.amount ?? 1, currentCombatLane);
        if (dealt > 0) simHealBaseCapped(st, side, dealt);
      } else if (death.t === 'draw') {
        simAddDraw(st, side, death.n ?? 1);
      } else if (death.t === 'eggBonus') {
        st.eggs[side] += death.n ?? 1;
        st.maxEggs[side] += death.n ?? 1;
      }
      simCheckWin(st);
    }
    if (st.winner) break;

    // 2. Sigil triggers after units (Graveyard, Dagobah)
    const activeSigils: { side: Side; idx: number; s: SimSigil }[] = [];
    for (const side of ['B', 'P'] as Side[]) {
      st.sigils[side].forEach((s, idx) => {
        if (s) activeSigils.push({ side, idx, s });
      });
    }
    activeSigils.sort((a, b) => a.s.enteredSeq - b.s.enteredSeq);
    for (const { side: sSide, idx, s } of activeSigils) {
      if (sSide === 'P' && s.key === 'graveyard') {
        for (const { side, lane, u } of dying) {
          if (side === 'P' && !u.token) {
            simSpawnToken(st, 'P', 'pig_2_1', { hereLane: lane });
          }
        }
      } else if (sSide === 'B' && s.key === 'dagobah') {
        const deadBirds = dying.filter((d) => d.side === 'B').length;
        if (deadBirds > 0) {
          s.progress += deadBirds;
          if (s.progress >= 3) {
            st.sigils.B[idx] = null;
            simSpawnToken(st, 'B', 'bird_6_5');
          }
        }
      }
    }
    simCheckWin(st);
  }
}

interface SimPlannedAttack {
  side: Side;
  lane: number;
  amount: number;
  hitUnit: boolean;
  pierce: boolean;
  excess: boolean;
  lifesteal?: boolean;
  cantDamageBase?: boolean;
  darkShamanStealMaxHp?: number;
}

function simApplyAttack(st: SimState, a: SimPlannedAttack) {
  if (a.amount <= 0) return;
  const d = other(a.side);
  let totalDealt = 0;
  if (a.hitUnit) {
    const target = st.lanes[d][a.lane - 1];
    if (target && a.darkShamanStealMaxHp != null && simEffHp(st, d, target) <= a.darkShamanStealMaxHp) {
      const copyAtk = simEffAtk(st, d, target);
      const copyHp = Math.max(1, simEffHp(st, d, target));
      const open = simLegalLanes(st, a.side);
      if (open.length > 0) {
        const dst = open[0];
        st.lanes[a.side][dst - 1] = {
          uid: --st.nextUid,
          key: 'pig_1_1',
          atkBase: copyAtk,
          atkMods: [],
          rawAtk: copyAtk,
          rawHp: copyHp,
          baseAtk: copyAtk,
          baseHp: copyHp,
          tmpAtk: 0,
          pierce: false,
          bubble: false,
          lifesteal: false,
          ward: null,
          stunned: false,
          token: true,
          enteredSeq: ++st.nextSeq,
        };
      }
      target.rawHp = -99;
      return;
    }
    if (target) {
      const r = simDamageUnit(st, d, a.lane, a.amount);
      totalDealt += r.dealt;
      if (a.excess && !a.cantDamageBase && r.excess > 0) {
        totalDealt += simDamageBase(st, d, r.excess);
      }
    }
    if (a.pierce && !a.cantDamageBase) {
      totalDealt += simDamageBase(st, d, a.amount);
    }
  } else if (!a.cantDamageBase) {
    totalDealt += simDamageBase(st, d, a.amount);
  }
  if (a.lifesteal && totalDealt > 0) {
    simHealBaseCapped(st, a.side, totalDealt);
  }
}

function simBonusAttack(st: SimState, side: Side, lane: number, currentCombatLane = 0) {
  const u = st.lanes[side][lane - 1];
  if (!u || u.stunned) return;
  const amt = simEffAtk(st, side, u);
  if (amt <= 0) return;
  const opp = other(side);
  const en = st.lanes[opp][lane - 1];
  simApplyAttack(st, {
    side,
    lane,
    amount: amt,
    hitUnit: !!en,
    pierce: simIsPiercing(st, side, lane, u),
    excess: !!activeCards(st)[u.key]?.excess,
    lifesteal: !!u.lifesteal,
  });
  simCheckWin(st);
  if (!st.winner) simCheckDeaths(st, currentCombatLane);
  simCheckWin(st);
}

/**
 * Simulate Combat phase (Before Combat -> Lanes startLane..4 -> Round End cleanup).
 * When `startLane > 1` (e.g. mid-combat Finale prompt after lane `startLane - 1` resolved),
 * skips Before Combat and already-resolved lanes.
 * Mutates `st` in place.
 */
export function simCombatAndRoundEnd(st: SimState, startLane = 1) {
  if (st.winner) return;

  // Before Combat triggers (e.g., slow_mo_chuck) only run before Lane 1
  if (startLane <= 1) {
    const beforeUnits: { side: Side; lane: number; seq: number; u: SimUnit }[] = [];
    for (const side of ['B', 'P'] as Side[]) {
      st.lanes[side].forEach((u, i) => {
        if (u && activeCards(st)[u.key]?.beforeCombat) {
          beforeUnits.push({ side, lane: i + 1, seq: u.enteredSeq, u });
        }
      });
    }
    beforeUnits.sort((a, b) => a.lane - b.lane || a.seq - b.seq);
    for (const b of beforeUnits) {
      if (st.winner) break;
      const spec = activeCards(st)[b.u.key]?.beforeCombat;
      if (spec?.t === 'bonusAttack') {
        simBonusAttack(st, b.side, b.lane, 0);
      }
    }
    if (st.winner) return;
  }

  // Combat Lanes startLane..4 in strict order
  for (let l = Math.max(1, startLane); l <= RULES.LANES; l++) {
    if (st.winner) break;
    const ub = st.lanes.B[l - 1];
    const up = st.lanes.P[l - 1];
    const plan: SimPlannedAttack[] = [];
    if (ub && !ub.stunned) {
      const amt = simEffAtk(st, 'B', ub);
      const bd = activeCards(st)[ub.key];
      if (amt > 0) {
        const strikeCount = bd?.doubleAttack ? 2 : 1;
        for (let k = 0; k < strikeCount; k++) {
          plan.push({
            side: 'B',
            lane: l,
            amount: amt,
            hitUnit: !!up,
            pierce: simIsPiercing(st, 'B', l, ub),
            excess: !!bd?.excess,
            lifesteal: !!ub.lifesteal,
            cantDamageBase: !!bd?.cantDamageBase,
            darkShamanStealMaxHp: bd?.darkShamanStealMaxHp,
          });
        }
      }
    }
    if (up && !up.stunned) {
      const amt = simEffAtk(st, 'P', up);
      const pd = activeCards(st)[up.key];
      if (amt > 0) {
        const strikeCount = pd?.doubleAttack ? 2 : 1;
        for (let k = 0; k < strikeCount; k++) {
          plan.push({
            side: 'P',
            lane: l,
            amount: amt,
            hitUnit: !!ub,
            pierce: simIsPiercing(st, 'P', l, up),
            excess: !!pd?.excess,
            lifesteal: !!up.lifesteal,
            cantDamageBase: !!pd?.cantDamageBase,
            darkShamanStealMaxHp: pd?.darkShamanStealMaxHp,
          });
        }
      }
    }
    for (const a of plan) simApplyAttack(st, a);
    simCheckWin(st);
    if (st.winner) break;
    simCheckDeaths(st, l);
    simCheckWin(st);
  }
  if (st.winner) return;

  // Round End cleanup: clear temporary Atk and tick down Countdown sigils
  for (const side of ['B', 'P'] as Side[]) {
    for (const u of st.lanes[side]) {
      if (u) {
        u.atkMods = u.atkMods.filter((m) => !m.expiresEndOfRound);
        simSyncCachedAtk(u);
        u.repelActive = false;
      }
    }
    st.sigils[side].forEach((s, i) => {
      if (!s || s.sigilType !== 'countdown' || typeof s.cd !== 'number') return;
      s.cd--;
      if (s.cd <= 0) {
        st.sigils[side][i] = null;
      }
    });
  }
}

export function simApplyTargetDamage(st: SimState, targetKey: string, amount: number): number {
  const parts = targetKey.split(':');
  let dealt = 0;
  if (parts[0] === 'u') {
    dealt = simDamageUnit(st, parts[1] as Side, +parts[2], amount).dealt;
  } else if (parts[0] === 'b') {
    dealt = simDamageBase(st, parts[1] as Side, amount);
  }
  simCheckWin(st);
  if (!st.winner) simCheckDeaths(st, 0);
  simCheckWin(st);
  return dealt;
}

/**
 * Simulate activating a Charge Sigil's `Use:` ability (does not end turn, spends 1 Charge after resolving).
 */
export function simApplyUseSigil(st: SimState, slot: number): boolean {
  const side = st.me;
  const s = st.sigils[side][slot];
  if (!s || !s.canUseNow || s.sigilType !== 'charge' || typeof s.cd !== 'number' || s.cd <= 0) {
    return false;
  }
  const d = activeCards(st)[s.key];
  if (!d?.use) return false;
  const cost = d.use.cost;
  if (cost) {
    if (cost.kind === 'resource') {
      if (st.eggs[side] < cost.amount) return false;
      st.eggs[side] -= cost.amount;
    } else if (cost.kind === 'baseDmg') {
      simDamageBase(st, side, cost.amount);
      simCheckWin(st);
      if (st.winner) return true;
    } else if (cost.kind === 'discard') {
      const n = cost.count;
      if (st.handCount[side] < n) return false;
      st.handCount[side] = Math.max(0, st.handCount[side] - n);
    } else if (cost.kind === 'destroyOwn') {
      const n = cost.count ?? 1;
      const own = simUnitsOf(st, side).sort(
        (a, b) => simEffAtk(st, side, a.u) + simEffHp(st, side, a.u) - (simEffAtk(st, side, b.u) + simEffHp(st, side, b.u))
      );
      if (own.length < n) return false;
      for (let i = 0; i < n; i++) {
        st.lanes[side][own[i].lane - 1] = null;
      }
    }
  }
  s.canUseNow = false;
  applyPlayTask(st, side, d.use.task, {});
  const willDestroy = s.cd <= 1;
  simSpendSigilCharge(st, side, slot);
  if (willDestroy && d.death && !st.winner) {
    applyPlayTask(st, side, d.death, {});
  }
  simCheckWin(st);
  if (!st.winner) simCheckDeaths(st, 0);
  simCheckWin(st);
  return true;
}

/**
 * Apply a concrete Play action by `st.me` onto `st` (mutates `st`).
 * For multi-choice unit Play effects (like `desert_pig` or `boulder_bros`),
 * `action.target` / `extraChoice` may be omitted, in which case a fast smart choice is used,
 * or callers can pass explicit choices.
 */
export function simApplyPlay(
  st: SimState,
  action: SimAction,
  opts: { tokenLane?: number; desertLane?: number; playDamageTarget?: string } = {}
): boolean {
  if (action.type !== 'play') return false;
  const side = st.me;
  const opp = st.opp;
  const idx = st.myHand.findIndex((c) => c.uid === action.uid);
  if (idx < 0) return false;
  const card = st.myHand[idx];
  const d = activeCards(st)[card.key];
  if (!d) return false;

  const cost = simCostOf(st, card.key);
  const isDepth0 = st.cardsPlayedFromHand === 0;
  if (isDepth0 && !card.ok) return false;
  if (!isDepth0 && cost > st.eggs[side]) return false;

  // Validate legality
  const hasPlayCost = !!(d.playCostDiscard || d.playCostOwnDmg || d.playCostDestroyOwn || d.playCostCopyOwn);
  if (st.phase === 'react' && d.noReact) return false;
  if (d.playCostDiscard && st.handCount[side] - 1 < d.playCostDiscard) return false;
  if (d.playCostOwnDmg && !st.lanes[side].some(Boolean)) return false;
  if (d.playCostDestroyOwn && simUnitsOf(st, side).length < d.playCostDestroyOwn) return false;
  if (d.playCostCopyOwn && !simUnitsOf(st, side).some(({ u }) => u.key !== card.key)) return false;
  if (d.type === 'unit') {
    const allowUnitInReact =
      (isDepth0 && card.ok && (!!card.lanes?.length || !!card.castAnywhere)) ||
      simUnitsOf(st, side).some(({ u }) => !!activeCards(st)[u.key]?.allowReactUnitPassive);
    if (st.phase === 'react' && !allowUnitInReact) return false;
    if (!hasPlayCost) {
      const legal = isDepth0 && card.lanes ? card.lanes : simLegalLanes(st, side, card.key);
      if (!action.lane || !legal.includes(action.lane)) return false;
    } else {
      const legalNow = simLegalLanes(st, side, card.key);
      if (legalNow.length === 0) {
        if (d.playCostDestroyOwn) {
          if (simUnitsOf(st, side).length === 0) return false;
        } else if (d.playCostOwnDmg) {
          const canKill = simUnitsOf(st, side).some(({ u }) => {
            const eff = Math.max(0, d.playCostOwnDmg! - (simIsShielded(st, side, u) ? 1 : 0));
            return eff >= simEffHp(st, side, u) && eff > 0;
          });
          if (!canKill) return false;
        } else {
          return false;
        }
      }
    }
  } else if (d.type === 'sigil') {
    const slot = action.slot ?? st.sigils[side].findIndex((s) => !s);
    if (slot < 0 || slot >= RULES.SIGIL_SLOTS || st.sigils[side][slot]) return false;
  } else {
    if (d.needs === 'ownUnit' && !st.lanes[side].some(Boolean)) return false;
    if (d.needs === 'enemyUnit' && !st.lanes[opp].some(Boolean)) return false;
    if (d.needs === 'anyUnit' && !st.lanes[side].some(Boolean) && !st.lanes[opp].some(Boolean)) return false;
    if (d.needs === 'ownAndEnemyUnit' && (!st.lanes[side].some(Boolean) || !st.lanes[opp].some(Boolean))) return false;
    if (d.needs === 'openLane' && simLegalLanes(st, side).length === 0) return false;
    if (d.needs === 'twoOwnUnits' && simUnitsOf(st, side).length < 2) return false;
    if (d.needs === 'deckCard' && (st.deck[side] <= 0 || st.handCount[side] - 1 >= RULES.MAX_HAND)) return false;
    if (d.needs === 'discardCard' && st.handCount[side] < 2) return false;
    if (
      (d.needs === 'ownDiscardUnit' ||
        d.needs === 'ownDiscardUnitMax4' ||
        d.needs === 'ownDiscardCosts12' ||
        d.needs === 'ownDiscardAny') &&
      !card.ok
    ) {
      return false;
    }
    if (d.needs === 'enemyLaneWithOpenOwn' && !simUnitsOf(st, opp).some((e) => !st.lanes[side][e.lane - 1])) return false;
    if (
      d.needs === 'enemyUnitMax2AtkOpenLane' &&
      (!simUnitsOf(st, opp).some((e) => simEffAtk(st, opp, e.u) <= 2) || simLegalLanes(st, side).length === 0)
    ) {
      return false;
    }
  }

  // Pay eggs (+ Ward tax if targeting an enemy Ward unit); strictly reject unaffordable Ward targets
  let extraWardCost = 0;
  let wardDiscardCount = 0;
  let wardBaseDmg = 0;
  if (action.target && action.target.startsWith(`u:${opp}:`)) {
    const tLane = +action.target.split(':')[2];
    const tUnit = st.lanes[opp][tLane - 1];
    if (tUnit?.ward) {
      if (tUnit.ward.kind === 'resource') {
        extraWardCost = tUnit.ward.amount;
        if (st.eggs[side] < cost + extraWardCost) return false;
      } else if (tUnit.ward.kind === 'discard') {
        wardDiscardCount = tUnit.ward.count;
        if (st.handCount[side] < 1 + wardDiscardCount) return false;
      } else if (tUnit.ward.kind === 'baseDmg') {
        wardBaseDmg = tUnit.ward.amount;
        if (st.hp[side] < wardBaseDmg) return false;
      }
    }
  }
  st.eggs[side] = Math.max(0, st.eggs[side] - cost - extraWardCost);
  if (wardDiscardCount > 0) {
    st.handCount[side] = Math.max(0, st.handCount[side] - wardDiscardCount);
  }
  if (wardBaseDmg > 0) {
    simDamageBase(st, side, wardBaseDmg);
  }
  st.myHand.splice(idx, 1);
  st.handCount[side] = Math.max(0, st.handCount[side] - 1);
  const priorFromHand = st.priorPlayedFromHand[side];
  st.priorPlayedFromHand[side]++;
  st.cardsPlayedFromHand++;

  // Section B.1 Step 2: pay additional play costs BEFORE entering the board
  if (d.playCostDiscard) {
    st.handCount[side] = Math.max(0, st.handCount[side] - d.playCostDiscard);
  }
  if (d.playCostOwnDmg) {
    const needOpen = d.type === 'unit' && simLegalLanes(st, side, card.key).length === 0;
    const own = simUnitsOf(st, side);
    const dmgTarget = needOpen
      ? own.find(({ u }) => Math.max(0, d.playCostOwnDmg! - (simIsShielded(st, side, u) ? 1 : 0)) >= simEffHp(st, side, u))
      : own.sort((a, b) => simEffHp(st, side, b.u) - simEffHp(st, side, a.u))[0];
    if (dmgTarget) {
      simDamageUnit(st, side, dmgTarget.lane, d.playCostOwnDmg);
      if (simEffHp(st, side, dmgTarget.u) <= 0) {
        st.lanes[side][dmgTarget.lane - 1] = null;
        if (!dmgTarget.u.token) st.discardUnitCount[side]++;
      }
    }
  }
  if (d.playCostDestroyOwn) {
    const own = simUnitsOf(st, side).sort(
      (a, b) => simEffAtk(st, side, a.u) + simEffHp(st, side, a.u) - (simEffAtk(st, side, b.u) + simEffHp(st, side, b.u))
    );
    const sac = own[0];
    if (sac) {
      st.lanes[side][sac.lane - 1] = null;
      if (!sac.u.token) st.discardUnitCount[side]++;
    }
  }

  // Collect surviving pre-existing onPlayCard / onPlayCardFromHand / onPlayTrick / onAllyPlayed listeners
  const onPlayUnits = simUnitsOf(st, side).filter(({ u }) => {
    const def = activeCards(st)[u.key];
    return !!(def?.onPlayCard || def?.onPlayCardFromHand || def?.onPlayTrick || def?.onAllyPlayed);
  });

  // If this is the first card played in React, React officially occurs -> trigger Righty (+2 snouts for Pigs)
  if (st.phase === 'react' && !st.reactStarted) {
    st.reactStarted = true;
    const righties = st.lanes.P.filter((u) => u && u.key === 'righty').length;
    if (righties > 0) {
      st.eggs.P += righties * 2;
    }
  }

  if (d.type === 'unit') {
    const legalAfterCost = simLegalLanes(st, side, card.key);
    const lane = action.lane && legalAfterCost.includes(action.lane) ? action.lane : legalAfterCost[0];
    if (!lane) return false;
    const unit = mkSimUnit(st, card.key, false);
    unit.uid = card.uid;
    st.lanes[side][lane - 1] = unit;

    // Unit Purple on-play triggers (Play:, Surge, Scout:, Chain:/Chain—# cards:) resolve BEFORE Cloud city (B.3.1)
    simApplyPurpleTriggers(
      st,
      side,
      card.key,
      {
        lane,
        unit,
        target: opts.playDamageTarget ?? action.target,
        tokenLane: opts.tokenLane,
        desertLane: opts.desertLane,
      },
      priorFromHand
    );

    // Cloud city charge sigil(s) resolve in Step 5 after Purple on-play abilities
    if (st.lanes[side][lane - 1] === unit && unit.rawHp > 0) {
      simTriggerCloudCity(st, side, unit);
    }
  } else if (d.type === 'sigil') {
    const slot = action.slot ?? st.sigils[side].findIndex((s) => !s);
    const sigilType: SigilType = d.sigilType || 'countdown';
    const initialCd: number | '∞' = sigilType === 'charge' ? (d.charges ?? 1) : (d.countdown ?? 1);
    st.sigils[side][slot] = {
      key: card.key,
      sigilType,
      cd: initialCd,
      progress: 0,
      enteredSeq: st.nextSeq++,
      canUseNow: sigilType === 'charge' && !!d.use && typeof initialCd === 'number' && initialCd > 0,
    };
    simApplyPurpleTriggers(st, side, card.key, { tokenLane: opts.tokenLane, target: action.target }, priorFromHand);
  } else {
    // Trick
    simApplyPurpleTriggers(st, side, card.key, { target: action.target, tokenLane: opts.tokenLane }, priorFromHand);
  }

  // Quest tracking (Birds & Pigs)
  if (side === 'B' && !st.winner) {
    st.sigils.B.forEach((s, sIdx) => {
      if (!s) return;
      if (s.key === 'speed_dating') {
        s.progress++;
        if (s.progress >= 4) {
          st.sigils.B[sIdx] = null;
          for (const { u } of simUnitsOf(st, 'B')) {
            simApplyAtkMod(st, 'B', u, { kind: 'add', amount: 2 });
            u.rawHp += 1;
          }
        }
      } else if (s.key === 'egg_of_wonders' && d.type === 'trick') {
        s.progress += cost;
        if (s.progress >= 4) {
          st.sigils.B[sIdx] = null;
          simSpawnToken(st, 'B', 'bird_4_5');
        }
      }
    });
  } else if (side === 'P' && !st.winner && cost >= 7) {
    st.sigils.P.forEach((s, sIdx) => {
      if (!s || s.key !== 'the_pork_star') return;
      s.progress++;
      if (s.progress >= 3) {
        st.sigils.P[sIdx] = null;
        st.winner = 'P';
      }
    });
  }

  // Run onPlayCard / onPlayCardFromHand / onPlayTrick / onAllyPlayed listeners across full catalog
  if (!st.winner) {
    for (const { u } of onPlayUnits) {
      const def = activeCards(st)[u.key];
      const specs = [
        def?.onPlayCard,
        def?.onPlayCardFromHand,
        d.type === 'trick' ? def?.onPlayTrick : undefined,
        d.type === 'unit' ? def?.onAllyPlayed : undefined,
      ];
      for (const spec of specs) {
        if (!spec) continue;
        if (spec.t === 'draw') simAddDraw(st, side, spec.n ?? 1);
        else if (spec.t === 'tmpAtk') simApplyAtkMod(st, side, u, { kind: 'add', amount: spec.n ?? 0, expiresEndOfRound: true });
        else if (spec.t === 'modStats' && spec.scope === 'self') {
          if (spec.atk) simApplyAtkMod(st, side, u, { kind: 'add', amount: spec.atk, ...(spec.temporary ? { expiresEndOfRound: true } : {}) });
          u.rawHp += spec.hp ?? 0;
        } else if (spec.t === 'damageBase') {
          simDamageBase(st, spec.to === 'self' ? side : opp, spec.amount ?? 1);
        } else if (spec.t === 'healBase') {
          st.hp[spec.to === 'enemy' ? opp : side] += spec.amount ?? 1;
        }
      }
    }
  }

  simCheckWin(st);
  if (!st.winner) simCheckDeaths(st, 0);
  simCheckWin(st);
  return true;
}

function simApplyPurpleTriggers(
  st: SimState,
  side: Side,
  cardKey: string,
  ctx: { lane?: number; unit?: SimUnit; target?: string; tokenLane?: number; desertLane?: number },
  priorFromHand: number,
  depth = 0
) {
  const d = activeCards(st)[cardKey];
  if (!d) return;
  if (d.play) applyPlayTask(st, side, d.play, ctx, depth);
  const peak = Math.max(st.peakEggs[side], st.eggs[side], st.maxEggs[side]);
  if (d.surge && peak >= d.surge.minResources) {
    applyPlayTask(st, side, d.surge.task, ctx, depth);
  }
  if (d.scout && priorFromHand === 0) {
    applyPlayTask(st, side, d.scout, ctx, depth);
  }
  const chainSpec = normalizeChainSpec(d.chain);
  if (chainSpec && priorFromHand >= chainSpec.minCards) {
    applyPlayTask(st, side, chainSpec.task, ctx, depth);
  }
}

function applyPlayTask(
  st: SimState,
  side: Side,
  play: NonNullable<CardDef['play']>,
  ctx: { lane?: number; unit?: SimUnit; target?: string; tokenLane?: number; desertLane?: number },
  depth = 0
) {
  const opp = other(side);
  switch (play.t) {
    case 'damageAny': {
      if (ctx.target) {
        simApplyTargetDamage(st, ctx.target, play.amount ?? 0);
      } else {
        pickSmartCombatDamageTarget(st, side, play.amount ?? 0, 0);
        simCheckWin(st);
        if (!st.winner) simCheckDeaths(st, 0);
      }
      break;
    }
    case 'damageBase': {
      const tgt = play.to === 'enemy' ? opp : side;
      simDamageBase(st, tgt, play.amount ?? 0);
      break;
    }
    case 'allakaBam': {
      if (!ctx.target) break;
      const parts = ctx.target.split(':');
      if (parts[0] === 'u') {
        simDamageUnit(st, parts[1] as Side, +parts[2], 2);
      }
      simDamageBase(st, opp, 2);
      simCheckWin(st);
      if (!st.winner) simCheckDeaths(st, 0);
      break;
    }
    case 'bonusAttack': {
      if (ctx.lane) simBonusAttack(st, side, ctx.lane, 0);
      break;
    }
    case 'allBonus': {
      const mine = simUnitsOf(st, side);
      for (const { u, lane } of mine) {
        if (st.winner) break;
        if (play.adjacentOnly && ctx.lane != null && Math.abs(lane - ctx.lane) > 1) continue;
        const cur = st.lanes[side][lane - 1];
        if (cur && cur.uid === u.uid) {
          simBonusAttack(st, side, lane, 0);
        }
      }
      break;
    }
    case 'santa': {
      const n = simUnitsOf(st, side).length;
      simDamageBase(st, opp, n);
      break;
    }
    case 'windblade': {
      if (ctx.unit) {
        const n = simUnitsOf(st, side).filter((x) => x.u.uid !== ctx.unit!.uid).length;
        if (n) simApplyAtkMod(st, side, ctx.unit, { kind: 'add', amount: n });
        ctx.unit.rawHp += n;
      }
      break;
    }
    case 'chargedChuck': {
      if (ctx.unit && st.maxEggs[side] >= 9) {
        ctx.unit.pierce = true;
      }
      break;
    }
    case 'tmpAtk': {
      if (ctx.unit && play.n) simApplyAtkMod(st, side, ctx.unit, { kind: 'add', amount: play.n, expiresEndOfRound: true });
      break;
    }
    case 'eggBonus': {
      st.eggs[side] += play.n ?? 0;
      st.maxEggs[side] += play.n ?? 0;
      st.peakEggs[side] = Math.max(st.peakEggs[side], st.eggs[side], st.maxEggs[side]);
      break;
    }
    case 'turbo': {
      for (const { u } of simUnitsOf(st, side)) {
        simApplyAtkMod(st, side, u, { kind: 'double', amount: 0, expiresEndOfRound: true });
      }
      break;
    }
    case 'buffPig': {
      if (!ctx.target) break;
      const lane = +ctx.target.split(':')[2];
      const u = st.lanes[side][lane - 1];
      if (u) {
        if (play.atk) simApplyAtkMod(st, side, u, { kind: 'add', amount: play.atk });
        u.rawHp += play.hp ?? 0;
      }
      break;
    }
    case 'buffAllPigs': {
      for (const { u } of simUnitsOf(st, side)) {
        if (play.atk) simApplyAtkMod(st, side, u, { kind: 'add', amount: play.atk });
        u.rawHp += play.hp ?? 0;
      }
      break;
    }
    case 'desert': {
      const birds = simUnitsOf(st, opp);
      if (!birds.length) break;
      let targetLane = ctx.desertLane;
      if (!targetLane) {
        // Choose highest impact bird to debuff
        let best = birds[0].lane;
        let bestVal = -1;
        for (const { u, lane } of birds) {
          const atk = simEffAtk(st, opp, u);
          const actualLoss = Math.min(2, atk);
          let v = actualLoss * 2.5;
          if (simIsPiercing(st, opp, lane, u)) v += actualLoss * 1.2;
          if (u.key === 'rainbird' || u.key === 'altruistic_matilda') v += actualLoss * 0.8;
          const myUnit = st.lanes[side][lane - 1];
          if (myUnit) {
            const myHp = simEffHp(st, side, myUnit);
            const beforeDmg = simIsShielded(st, side, myUnit) ? Math.max(0, atk - 1) : atk;
            const afterDmg = simIsShielded(st, side, myUnit) ? Math.max(0, atk - actualLoss - 1) : atk - actualLoss;
            if (beforeDmg >= myHp && afterDmg < myHp) v += 5.0; // saves our pig!
          }
          if (v > bestVal) {
            bestVal = v;
            best = lane;
          }
        }
        targetLane = best;
      }
      const target = st.lanes[opp][targetLane - 1];
      if (target) {
        simApplyAtkMod(st, opp, target, { kind: 'add', amount: -2 });
      }
      break;
    }
    case 'draw': {
      simAddDraw(st, side, play.n ?? 1);
      break;
    }
    case 'lootCrate': {
      // Draw 3 then discard 1 -> net 2 cards plus card-selection premium
      const space = Math.max(0, RULES.MAX_HAND - st.handCount[side]);
      const drawn = Math.min(3, st.deck[side], space);
      if (drawn > 0) {
        const kept = Math.max(0, drawn - 1);
        st.deck[side] -= drawn;
        st.handCount[side] += kept;
        st.extraDraws[side] += kept + (drawn >= 2 ? 0.35 : 0);
      }
      break;
    }
    case 'token':
    case 'makeToken': {
      if (play.placement === 'eachEnemy' && !simUnitsOf(st, opp).length) break;
      const spec = play.spec;
      if (spec || play.cardKey) {
        const count = play.count ?? 1;
        const targetSide = play.owner === 'opp' ? opp : side;
        for (let i = 0; i < count; i++) {
          simSpawnToken(st, targetSide, spec ?? 'bird_1_1', {
            hereLane: play.here || play.placement === 'here' ? ctx.lane : undefined,
            chosenLane: i === 0 && targetSide === side ? ctx.tokenLane : undefined,
            cardKey: play.cardKey && !spec ? play.cardKey : undefined,
            depth,
          });
        }
      }
      break;
    }
    case 'dealDamage': {
      if (play.cond === 'hasOwnUnit' && !st.lanes[side].some(Boolean)) break;
      let amt = play.amount ?? 1;
      if (play.dmgPerDiscardUnit) {
        amt = (st.discardUnitCount[side] || 0) * play.dmgPerDiscardUnit;
      }
      if (play.dmgPerHandCard) {
        amt = st.handCount[side] * play.dmgPerHandCard;
      }
      if (amt <= 0) break;
      const scope = play.scope || 'any';
      if (ctx.target) {
        if (play.excessTo === 'rightEnemyChain' && ctx.target.startsWith('u:')) {
          const parts = ctx.target.split(':');
          const ts = parts[1] as Side;
          const startLane = +parts[2];
          let rem = amt;
          for (let l = startLane; l <= RULES.LANES && rem > 0; l++) {
            const u = st.lanes[ts][l - 1];
            if (!u) continue;
            const res = simDamageUnit(st, ts, l, rem);
            rem = res.excess;
          }
        } else {
          simApplyTargetDamage(st, ctx.target, amt);
        }
      } else if (scope === 'allEnemies' || scope === 'allEnemyUnits') {
        for (const { lane } of simUnitsOf(st, opp)) {
          simDamageUnit(st, opp, lane, amt);
        }
        if (scope === 'allEnemies') simDamageBase(st, opp, amt);
      } else if (scope === 'allUnits' || scope === 'everything') {
        for (const s of ['B', 'P'] as Side[]) {
          for (const { lane } of simUnitsOf(st, s)) {
            simDamageUnit(st, s, lane, amt);
          }
        }
        if (scope === 'everything') {
          simDamageBase(st, 'B', amt);
          simDamageBase(st, 'P', amt);
        }
      } else if (scope === 'sameLaneEnemy' && ctx.lane) {
        if (st.lanes[opp][ctx.lane - 1]) simDamageUnit(st, opp, ctx.lane, amt);
      } else {
        pickSmartCombatDamageTarget(st, side, amt, 0);
      }
      simCheckWin(st);
      if (!st.winner) simCheckDeaths(st, 0);
      // Haunting spirits: repeat -2 Hp to target bird per pig in discard pile
      const repeatSub = play.then?.find((sub) => sub.repeatOnlyPerDiscardUnit);
      if (repeatSub && !st.winner) {
        const extraHits = st.discardUnitCount[side] || 0;
        const repeatAmt = repeatSub.amount ?? amt;
        for (let k = 0; k < extraHits && !st.winner; k++) {
          const ens = simUnitsOf(st, opp);
          if (!ens.length) break;
          ens.sort((a, b) => simEffAtk(st, opp, b.u) * 2 + simEffHp(st, opp, b.u) - (simEffAtk(st, opp, a.u) * 2 + simEffHp(st, opp, a.u)));
          simDamageUnit(st, opp, ens[0].lane, repeatAmt);
          simCheckWin(st);
          if (!st.winner) simCheckDeaths(st, 0);
        }
      }
      break;
    }
    case 'blowtorch': {
      if (ctx.target) {
        simApplyTargetDamage(st, ctx.target, 3);
      } else {
        pickSmartCombatDamageTarget(st, side, 3, 0);
      }
      simDamageBase(st, side, 1);
      simCheckWin(st);
      if (!st.winner) simCheckDeaths(st, 0);
      break;
    }
    case 'firecrackers': {
      for (let k = 0; k < 5 && !st.winner; k++) {
        pickSmartCombatDamageTarget(st, side, 1, 0);
        simCheckWin(st);
        if (!st.winner) simCheckDeaths(st, 0);
      }
      break;
    }
    case 'kingSmackXxl': {
      const spend = Math.min(st.eggs[side], 6);
      if (spend > 0) {
        st.eggs[side] -= spend;
        if (ctx.target) simApplyTargetDamage(st, ctx.target, spend);
        else pickSmartCombatDamageTarget(st, side, spend, 0);
      }
      break;
    }
    case 'modStats': {
      let atk = play.atk ?? 0;
      let hp = play.hp ?? 0;
      if (play.atkPerDiscardUnit) {
        atk += (st.discardUnitCount[side] || 0) * play.atkPerDiscardUnit;
      }
      if (play.atkPerHandCard) {
        atk += st.handCount[side] * play.atkPerHandCard;
      }
      if (play.hpPerHandCard) {
        hp += st.handCount[side] * play.hpPerHandCard;
      }
      if (play.atkPerOtherPlayedThisRound) {
        atk += Math.max(0, st.cardsPlayedFromHand - 1) * play.atkPerOtherPlayedThisRound;
      }
      if (play.atkPerOtherAlly) {
        const otherAllies = simUnitsOf(st, side).filter((x) => !ctx.unit || x.u.uid !== ctx.unit.uid).length;
        atk += otherAllies * play.atkPerOtherAlly;
      }
      if (play.atkPerUnspentEggs) {
        atk += st.eggs[side] * play.atkPerUnspentEggs;
      }
      const scope = play.scope || 'ownUnit';
      const applyTo = (targetSide: Side, u: SimUnit) => {
        if (play.setAtk != null) simApplyAtkMod(st, targetSide, u, { kind: 'set', amount: play.setAtk });
        else if (atk !== 0) {
          simApplyAtkMod(st, targetSide, u, { kind: 'add', amount: atk, ...(play.temporary ? { expiresEndOfRound: true } : {}) });
        }
        if (play.setToBaseHp) {
          const baseHp = activeCards(st)[u.key]?.hp ?? u.rawHp;
          const pb = simPassiveBonus(st, targetSide, u);
          u.rawHp = baseHp - pb.hp;
        } else if (play.setHp != null) u.rawHp = play.setHp;
        else u.rawHp += hp;
      };
      if (ctx.target && ctx.target.startsWith('u:')) {
        const parts = ctx.target.split(':');
        const ts = parts[1] as Side;
        const u = st.lanes[ts][+parts[2] - 1];
        if (u) applyTo(ts, u);
      } else if (scope === 'self' && ctx.unit) {
        applyTo(side, ctx.unit);
      } else if (scope === 'allOwnUnits' || scope === 'allOtherOwnUnits') {
        for (const { u } of simUnitsOf(st, side)) {
          if (scope === 'allOtherOwnUnits' && ctx.unit && u.uid === ctx.unit.uid) continue;
          applyTo(side, u);
        }
      } else if (scope === 'allEnemyUnits') {
        for (const { u } of simUnitsOf(st, opp)) applyTo(opp, u);
      } else if (scope === 'ownUnit') {
        const mine = simUnitsOf(st, side);
        if (mine.length) applyTo(side, mine[0].u);
      } else if (scope === 'enemyUnit') {
        const ens = simUnitsOf(st, opp);
        if (ens.length) applyTo(opp, ens[0].u);
      }
      // Follow-up exactAtk destroy/stun (e.g. Overwhelm, Cordon Bleugh)
      if (play.then) {
        for (const sub of play.then) {
          if (sub.t === 'destroyTarget' && sub.scope === 'allEnemyUnits' && sub.exactAtk != null) {
            let any = false;
            for (const { u } of simUnitsOf(st, opp)) {
              if (simEffAtk(st, opp, u) === sub.exactAtk) {
                u.rawHp = -99;
                any = true;
              }
            }
            if (any) simCheckDeaths(st, 0);
          } else if (sub.t === 'stunUnit' && sub.scope === 'allEnemyUnits' && sub.exactAtk != null) {
            for (const { u } of simUnitsOf(st, opp)) {
              if (simEffAtk(st, opp, u) === sub.exactAtk) u.stunned = true;
            }
          }
        }
      }
      break;
    }
    case 'didgeridork': {
      const targetLane = ctx.target?.startsWith('u:') ? +ctx.target.split(':')[2] : simUnitsOf(st, side)[0]?.lane;
      const u = targetLane ? st.lanes[side][targetLane - 1] : null;
      if (u) {
        u.rawHp += 3;
        simApplyAtkMod(st, side, u, { kind: 'add', amount: 3, expiresEndOfRound: true });
      }
      break;
    }
    case 'stunUnit': {
      if (ctx.target && ctx.target.startsWith('u:')) {
        const parts = ctx.target.split(':');
        const u = st.lanes[parts[1] as Side][+parts[2] - 1];
        if (u) u.stunned = true;
      } else if (play.scope === 'allEnemyUnits') {
        for (const { u } of simUnitsOf(st, opp)) u.stunned = true;
      } else if (play.scope === 'sameLaneEnemy' && ctx.lane) {
        const u = st.lanes[opp][ctx.lane - 1];
        if (u) u.stunned = true;
      } else {
        const ens = simUnitsOf(st, opp).filter(({ u }) => !u.stunned);
        if (ens.length) {
          ens.sort((a, b) => simEffAtk(st, opp, b.u) - simEffAtk(st, opp, a.u));
          ens[0].u.stunned = true;
        }
      }
      break;
    }
    case 'recallTarget': {
      if (ctx.target && ctx.target.startsWith('u:')) {
        const parts = ctx.target.split(':');
        const ts = parts[1] as Side;
        const tl = +parts[2];
        const u = st.lanes[ts][tl - 1];
        if (u) {
          st.lanes[ts][tl - 1] = null;
          if (st.handCount[ts] < RULES.MAX_HAND) st.handCount[ts]++;
        }
      } else if (play.scope === 'allEnemyUnits') {
        for (const { lane } of simUnitsOf(st, opp)) {
          st.lanes[opp][lane - 1] = null;
          if (st.handCount[opp] < RULES.MAX_HAND) st.handCount[opp]++;
        }
      } else if (play.scope === 'sameLaneEnemy' && ctx.lane) {
        const u = st.lanes[opp][ctx.lane - 1];
        if (u) {
          st.lanes[opp][ctx.lane - 1] = null;
          if (st.handCount[opp] < RULES.MAX_HAND) st.handCount[opp]++;
        }
      }
      break;
    }
    case 'destroyTarget': {
      if (play.destroyBelowTargetAtk && ctx.target && ctx.target.startsWith('u:')) {
        const parts = ctx.target.split(':');
        const ts = parts[1] as Side;
        const tl = +parts[2];
        const refUnit = st.lanes[ts][tl - 1];
        if (refUnit) {
          const threshold = simEffAtk(st, ts, refUnit);
          let destroyedAny = false;
          for (const s of ['B', 'P'] as Side[]) {
            for (const { u } of simUnitsOf(st, s)) {
              if (simEffAtk(st, s, u) < threshold) {
                u.rawHp = -99;
                destroyedAny = true;
              }
            }
          }
          if (destroyedAny) simCheckDeaths(st, 0);
        }
      } else if (ctx.target && ctx.target.startsWith('u:')) {
        const parts = ctx.target.split(':');
        const ts = parts[1] as Side;
        const tl = +parts[2];
        const u = st.lanes[ts][tl - 1];
        if (u) {
          u.rawHp = -99;
          simCheckDeaths(st, 0);
        }
      } else if (play.scope === 'sameLaneEnemy' && ctx.lane) {
        const u = st.lanes[opp][ctx.lane - 1];
        if (u) {
          u.rawHp = -99;
          simCheckDeaths(st, 0);
        }
      } else if (play.scope === 'allEnemyUnits' || play.scope === 'allUnits') {
        const sides: Side[] = play.scope === 'allUnits' ? ['B', 'P'] : [opp];
        for (const s of sides) {
          for (const { u } of simUnitsOf(st, s)) u.rawHp = -99;
        }
        simCheckDeaths(st, 0);
      }
      break;
    }
    case 'siphon': {
      const amt = play.amount ?? 1;
      if (amt <= 0) break;
      const scope = play.scope || 'any';
      let totalDealt = 0;
      if (ctx.target) {
        const parts = ctx.target.split(':');
        if (parts[0] === 'u') totalDealt += simDamageUnit(st, parts[1] as Side, +parts[2], amt).dealt;
        else if (parts[0] === 'b') totalDealt += simDamageBase(st, parts[1] as Side, amt);
      } else if (scope === 'allEnemies' || scope === 'allEnemyUnits') {
        for (const { lane } of simUnitsOf(st, opp)) {
          totalDealt += simDamageUnit(st, opp, lane, amt).dealt;
        }
        if (scope === 'allEnemies') totalDealt += simDamageBase(st, opp, amt);
      } else if (scope === 'sameLaneEnemy' && ctx.lane) {
        if (st.lanes[opp][ctx.lane - 1]) totalDealt += simDamageUnit(st, opp, ctx.lane, amt).dealt;
      } else {
        totalDealt += pickSmartCombatDamageTarget(st, side, amt, 0);
      }
      if (totalDealt > 0) simHealBaseCapped(st, side, totalDealt);
      simCheckWin(st);
      if (!st.winner) simCheckDeaths(st, 0);
      break;
    }
    case 'healBase': {
      const tgt = play.to === 'enemy' ? opp : side;
      st.hp[tgt] += play.amount ?? 0;
      break;
    }
    case 'grantTrait': {
      const applyTraits = (u: SimUnit) => {
        if (play.grantTraits?.includes('piercing')) u.pierce = true;
        if (play.grantTraits?.includes('bubble')) u.bubble = true;
        if (play.grantTraits?.includes('lifesteal')) u.lifesteal = true;
        if (play.grantTraits?.includes('ward') && play.grantWard) u.ward = { ...play.grantWard };
      };
      if (ctx.target && ctx.target.startsWith('u:')) {
        const parts = ctx.target.split(':');
        const u = st.lanes[parts[1] as Side][+parts[2] - 1];
        if (u) applyTraits(u);
      } else if (play.scope === 'self' && ctx.unit) {
        applyTraits(ctx.unit);
      } else if (play.scope === 'allOwnUnits') {
        for (const { u } of simUnitsOf(st, side)) applyTraits(u);
      }
      break;
    }
    case 'drawKeepDiscard':
    case 'deckPeekKeep': {
      simAddDraw(st, side, play.keepCount ?? 1);
      break;
    }
    case 'birdquake': {
      let destroyedAny = false;
      for (const { u, lane } of simUnitsOf(st, opp)) {
        const atk = simEffAtk(st, opp, u);
        if (atk <= 3) {
          if (st.isV4Preview) {
            u.rawHp = -99;
            destroyedAny = true;
          } else {
            st.lanes[opp][lane - 1] = null;
            if (st.handCount[opp] < RULES.MAX_HAND) st.handCount[opp]++;
          }
        } else {
          u.stunned = true;
        }
      }
      if (destroyedAny) simCheckDeaths(st, 0);
      break;
    }
    case 'firecrackersV4': {
      const milled = Math.min(4, st.deck[side]);
      st.deck[side] -= milled;
      const estTricks = Math.max(1, Math.round(milled * 0.35));
      for (const { lane } of simUnitsOf(st, opp)) {
        simDamageUnit(st, opp, lane, estTricks);
      }
      simDamageBase(st, opp, estTricks);
      simCheckWin(st);
      if (!st.winner) simCheckDeaths(st, 0);
      break;
    }
    case 'scheduleBeforeCombatThisRound': {
      if (simUnitsOf(st, opp).length > 0) {
        const open = simLegalLanes(st, side);
        if (open.length > 0) {
          simSpawnToken(st, side, 'pig_1_1', { chosenLane: open[0], depth });
        }
      }
      break;
    }
    case 'addCardToHand': {
      if (st.handCount[side] < RULES.MAX_HAND) {
        st.handCount[side]++;
        st.extraDraws[side] += 0.85;
      }
      break;
    }
    case 'jumbledHatchlings': {
      if (ctx.unit) {
        const spend = Math.min(st.eggs[side], 4);
        st.eggs[side] -= spend;
        if (spend) simApplyAtkMod(st, side, ctx.unit, { kind: 'add', amount: spend });
        ctx.unit.rawHp += spend;
      }
      break;
    }
    case 'flockOfBirds': {
      const targetLane = ctx.target?.startsWith('u:') ? +ctx.target.split(':')[2] : simUnitsOf(st, side)[0]?.lane;
      const u = targetLane ? st.lanes[side][targetLane - 1] : null;
      if (u) {
        simApplyAtkMod(st, side, u, { kind: 'add', amount: 1, expiresEndOfRound: true });
        for (const { u: otherU } of simUnitsOf(st, side)) {
          if (otherU.uid !== u.uid) simApplyAtkMod(st, side, otherU, { kind: 'add', amount: 1, expiresEndOfRound: true });
        }
      }
      break;
    }
    case 'stealUnit': {
      if (ctx.target && ctx.target.startsWith('u:')) {
        const parts = ctx.target.split(':');
        const fromSide = parts[1] as Side;
        const fromLane = +parts[2];
        const u = st.lanes[fromSide][fromLane - 1];
        const open = simLegalLanes(st, side);
        if (u && open.length) {
          st.lanes[fromSide][fromLane - 1] = null;
          st.lanes[side][open[0] - 1] = u;
        }
      }
      break;
    }
    case 'jabbaReduceAtk': {
      const ens = simUnitsOf(st, opp);
      if (ens.length) {
        ens.sort((a, b) => simEffAtk(st, opp, b.u) - simEffAtk(st, opp, a.u));
        simApplyAtkMod(st, opp, ens[0].u, { kind: 'add', amount: -3 });
      }
      break;
    }
    case 'restoreSpentEggs': {
      if (st.isV4Preview) {
        st.eggs[side] = Math.max(st.eggs[side], st.peakEggs[side]);
      } else {
        st.eggs[side] = Math.min(st.maxEggs[side], st.eggs[side] + 2);
      }
      break;
    }
    case 'loseOppEggs': {
      st.eggs[opp] = Math.max(0, st.eggs[opp] - (play.n ?? 1));
      break;
    }
    case 'destroyOwnBase': {
      st.hp[side] = 0;
      simCheckWin(st);
      break;
    }
  }
}
