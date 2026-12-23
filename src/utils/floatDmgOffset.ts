export interface FloatDmgOffset {
  dx: number;
  dy: number;
}

export interface ComputeBaseDmgOffsetOptions {
  /** Offsets already used by active or same-chain popups on this base. */
  existing: readonly FloatDmgOffset[];
  /** Width of the Nest/Castle structure element in CSS px (used to scale radius nicely on mobile vs desktop). */
  baseWidth?: number;
  /** Height of the Nest/Castle structure element in CSS px. */
  baseHeight?: number;
  /** Optional deterministic RNG in [0, 1) for tests. Defaults to Math.random. */
  rng?: () => number;
}

/**
 * Computes an Angry Birds Epic–inspired floating damage offset for Nest/Castle hits.
 *
 * - First hit in an uncluttered chain lands cleanly at center `(0, 0)`.
 * - Subsequent hits in the same action chain (or while an earlier hit is still visible)
 *   pop out in a randomized direction away from center within an upper/side fan
 *   (`-172°` to `-8°`, avoiding downward angles that would cover the Nest/Castle HP heart),
 *   selecting a spot well separated from all existing offsets in the chain.
 */
export function computeBaseDmgOffset({
  existing,
  baseWidth = 140,
  baseHeight = 110,
  rng = Math.random,
}: ComputeBaseDmgOffsetOptions): FloatDmgOffset {
  if (existing.length === 0) {
    return { dx: 0, dy: 0 };
  }

  // Scale offset radius to the structure box so numbers stay readable on both mobile and desktop
  const scale = Math.max(0.75, Math.min(1.25, Math.min(baseWidth, baseHeight) / 112));
  // Gently expand the ring if a big chain produces 4+ hits
  const ringBoost = existing.length >= 4 ? 1.18 : 1;
  const minR = 34 * scale * ringBoost;
  const maxR = 54 * scale * ringBoost;
  const targetSep = 34 * scale;

  // Allowed angular arc: upper-left through straight-up to upper-right (-172° to -8°)
  // In screen coords (+x right, -y up), sin(angle) < 0 so dy is always upward/sideways,
  // never dropping downward onto the Nest/Castle HP heart badge.
  const minAngle = (-172 * Math.PI) / 180;
  const maxAngle = (-8 * Math.PI) / 180;

  let best: FloatDmgOffset = { dx: Math.round(minR), dy: -Math.round(minR * 0.4) };
  let bestMinDist = -1;

  const samples = 24;
  for (let i = 0; i < samples; i++) {
    const angle = minAngle + rng() * (maxAngle - minAngle);
    const radius = minR + rng() * (maxR - minR);
    // Slightly widen horizontal spread relative to vertical so numbers don't clip the top of the card
    const dx = Math.round(Math.cos(angle) * radius * 1.12);
    const dy = Math.round(Math.sin(angle) * radius * 0.88);

    let minDist = Infinity;
    for (const prev of existing) {
      const dist = Math.hypot(dx - prev.dx, dy - prev.dy);
      if (dist < minDist) minDist = dist;
    }

    // Accept the first randomized candidate that clears our spacing threshold so placement feels lively
    if (minDist >= targetSep) {
      return { dx, dy };
    }
    if (minDist > bestMinDist) {
      bestMinDist = minDist;
      best = { dx, dy };
    }
  }

  return best;
}
