import test from 'node:test';
import assert from 'node:assert/strict';
import { computeBaseDmgOffset, type FloatDmgOffset } from './floatDmgOffset';

test('first Nest/Castle hit lands dead-center at (0, 0)', () => {
  const first = computeBaseDmgOffset({ existing: [] });
  assert.deepEqual(first, { dx: 0, dy: 0 });
});

test('subsequent hits in same chain fan away from center without going downward or stacking', () => {
  let seed = 1337;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  const placed: FloatDmgOffset[] = [computeBaseDmgOffset({ existing: [], rng })];
  for (let i = 0; i < 4; i++) {
    const next = computeBaseDmgOffset({ existing: placed, baseWidth: 140, baseHeight: 110, rng });
    // Never goes downward where it could cover the Nest/Castle HP heart
    assert.ok(next.dy <= 0, `expected dy <= 0, got ${next.dy}`);
    // Moves clearly away from center
    const distFromCenter = Math.hypot(next.dx, next.dy);
    assert.ok(distFromCenter >= 28, `expected offset away from center, got ${distFromCenter}`);
    // Never stacks directly on any prior offset in the chain
    for (const prev of placed) {
      const sep = Math.hypot(next.dx - prev.dx, next.dy - prev.dy);
      assert.ok(sep >= 24, `expected separation >= 24px between popups, got ${sep}`);
    }
    placed.push(next);
  }
});
