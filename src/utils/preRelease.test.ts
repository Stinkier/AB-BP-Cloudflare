import test from 'node:test';
import assert from 'node:assert/strict';

test('preRelease preference defaults to false, persists to localStorage, and notifies subscribers', async () => {
  const store = new Map<string, string>();
  const origLocalStorage = (globalThis as { localStorage?: Storage }).localStorage;
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
  };

  try {
    const mod = await import('./preRelease');
    assert.equal(mod.getPreReleaseUpdates(), false);

    const seen: boolean[] = [];
    const unsub = mod.subscribePreReleaseUpdates((val) => seen.push(val));

    // Enabling persists '1' and notifies once
    assert.equal(mod.setPreReleaseUpdates(true), true);
    assert.equal(mod.getPreReleaseUpdates(), true);
    assert.equal(store.get('abbp_pre_release_updates'), '1');
    assert.deepEqual(seen, [true]);

    // Setting same value is a no-op
    assert.equal(mod.setPreReleaseUpdates(true), true);
    assert.deepEqual(seen, [true]);

    // Disabling persists '0' and notifies
    assert.equal(mod.setPreReleaseUpdates(false), false);
    assert.equal(mod.getPreReleaseUpdates(), false);
    assert.equal(store.get('abbp_pre_release_updates'), '0');
    assert.deepEqual(seen, [true, false]);

    unsub();
    mod.setPreReleaseUpdates(true);
    assert.deepEqual(seen, [true, false]);
    mod.setPreReleaseUpdates(false);
  } finally {
    if (origLocalStorage === undefined) {
      delete (globalThis as { localStorage?: unknown }).localStorage;
    } else {
      (globalThis as { localStorage?: Storage }).localStorage = origLocalStorage;
    }
  }
});
