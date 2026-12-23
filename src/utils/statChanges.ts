import type { ActiveEffect, PlayerView, UnitView } from '../game/engine';

export type StatBounceMap = Record<string, { atk?: boolean; hp?: boolean }>;

export interface UnitStatChangeResult {
  bounces: StatBounceMap;
  hasIncrease: boolean;
  hasDecrease: boolean;
  playIncreaseSound: boolean;
  playDecreaseSound: boolean;
}

function parseEffectStatDelta(text: string): { atk: number; hp: number } {
  const pair = text.match(/^([+-]\d+)\|([+-]\d+)/);
  if (pair) {
    return { atk: Number(pair[1]), hp: Number(pair[2]) };
  }
  const atkOnly = text.match(/^([+-]\d+)\s+Atk\b/i);
  if (atkOnly) {
    return { atk: Number(atkOnly[1]), hp: 0 };
  }
  const hpOnly = text.match(/^([+-]\d+)\s+hp\b/i);
  if (hpOnly) {
    return { atk: 0, hp: Number(hpOnly[1]) };
  }
  return { atk: 0, hp: 0 };
}

function effectSignature(ef: ActiveEffect): string {
  return `${ef.source}\u0000${ef.text}\u0000${ef.temporary ? '1' : '0'}`;
}

function sumExpiredStatDeltas(oldEffects: ActiveEffect[], nextEffects: ActiveEffect[]): {
  expiredPosAtk: number;
  expiredNegAtk: number;
  expiredPosHp: number;
  expiredNegHp: number;
} {
  const remaining = new Map<string, number>();
  for (const ef of nextEffects) {
    const key = effectSignature(ef);
    remaining.set(key, (remaining.get(key) ?? 0) + 1);
  }

  let expiredPosAtk = 0;
  let expiredNegAtk = 0;
  let expiredPosHp = 0;
  let expiredNegHp = 0;

  for (const ef of oldEffects) {
    const key = effectSignature(ef);
    const count = remaining.get(key) ?? 0;
    if (count > 0) {
      remaining.set(key, count - 1);
      continue;
    }
    const { atk, hp } = parseEffectStatDelta(ef.text);
    if (atk > 0) expiredPosAtk += atk;
    else if (atk < 0) expiredNegAtk += -atk;
    if (hp > 0) expiredPosHp += hp;
    else if (hp < 0) expiredNegHp += -hp;
  }

  return { expiredPosAtk, expiredNegAtk, expiredPosHp, expiredNegHp };
}

/**
 * Computes which board units had their Atk or HP increased or reduced between two views.
 * - `hitDmgByUid` subtracts damage already played via `hit` events so normal combat/trick
 *   hits bounce once during event playback without triggering a duplicate debuff sound afterward.
 * - `playIncreaseSound` / `playDecreaseSound` are true only when a unit receives a buff/debuff,
 *   ignoring stat changes caused purely by one-round effects or passive auras expiring.
 */
export function computeUnitStatChanges(
  prevView: PlayerView,
  nextView: PlayerView,
  hitDmgByUid?: ReadonlyMap<number, number>
): UnitStatChangeResult {
  const prevUnits = new Map<number, UnitView>();
  for (const u of [...prevView.me.lanes, ...prevView.opp.lanes]) {
    if (u) prevUnits.set(u.uid, u);
  }

  const bounces: StatBounceMap = {};
  let hasIncrease = false;
  let hasDecrease = false;
  let playIncreaseSound = false;
  let playDecreaseSound = false;

  const checkLanes = (owner: 'me' | 'opp', lanes: (UnitView | null)[]) => {
    lanes.forEach((u, idx) => {
      if (!u) return;
      const old = prevUnits.get(u.uid);
      const hitDmg = hitDmgByUid?.get(u.uid) ?? 0;

      const atkUp = old ? u.atk > old.atk : u.atk > u.baseAtk;
      const hpUp = old ? u.hp > old.hp : u.hp > u.baseHp;
      const atkDown = old ? u.atk < old.atk : u.atk < u.baseAtk;
      const hpDown = old ? u.hp < old.hp - hitDmg : u.hp < u.baseHp - hitDmg;

      if (atkUp || hpUp) hasIncrease = true;
      if (atkDown || hpDown) hasDecrease = true;

      if (atkUp || hpUp || atkDown || hpDown) {
        bounces[`${owner}:${idx + 1}`] = {
          atk: atkUp || atkDown,
          hp: hpUp || hpDown,
        };
      }

      if (!old) {
        if (atkUp || hpUp) playIncreaseSound = true;
        if (atkDown || hpDown) playDecreaseSound = true;
        return;
      }

      const expired = sumExpiredStatDeltas(old.effects || [], u.effects || []);
      const atkDelta = u.atk - old.atk;
      const hpDelta = u.hp - (old.hp - hitDmg);
      const ignoresAtkAura = u.key === 'dahlia' || u.key === 'dahila' || u.key === 'giant_muscle_pig';

      if ((atkUp && atkDelta > expired.expiredNegAtk) || (hpUp && hpDelta > expired.expiredNegHp)) {
        playIncreaseSound = true;
      }
      if (
        (atkDown && -atkDelta > (ignoresAtkAura ? 0 : expired.expiredPosAtk)) ||
        (hpDown && -hpDelta > expired.expiredPosHp)
      ) {
        playDecreaseSound = true;
      }
    });
  };

  checkLanes('me', nextView.me.lanes);
  checkLanes('opp', nextView.opp.lanes);

  return { bounces, hasIncrease, hasDecrease, playIncreaseSound, playDecreaseSound };
}
