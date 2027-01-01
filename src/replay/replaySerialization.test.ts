import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { chooseBotAction } from '../game/bot';
import type { PublicCard } from '../game/cards';
import { DECKS } from '../game/decks';
import { newGame, view } from '../game/engine';
import {
  createReplayRecorder,
  finalizeReplay,
  formatReplayText,
  recordTracedAct,
  recordTracedTick,
} from './replayRecorder';
import {
  REPLAY_MAX_PAYLOAD_CHARS,
  REPLAY_TEXT_FOOTER_MARKER,
  buildReplayTextFileContent,
  buildShortReplayShareUrl,
  computeReplayId,
  decodeReplayPayload,
  defaultPerspectiveForReplay,
  encodeReplayPayload,
  extractReplayIdFromHash,
  extractReplayPayloadFromInput,
  formatReplayFilename,
  getReplayGameVersion,
  isShortReplayId,
  parseReplayFromInput,
  sanitizeReplayGameVersion,
  validateReplayData,
  validateReplayStoragePayload,
} from './replaySerialization';
import { REPLAY_FORMAT_VERSION, type ReplayData, type ReplaySideSnapshot, type ReplaySnapshot } from './replayTypes';

const SMALL_PIG_CARD: PublicCard = {
  name: 'Small pig',
  side: 'P',
  type: 'unit',
  cost: 2,
  rarity: 'C',
  atk: 2,
  hp: 3,
  emoji: '🐷',
  text: 'Original v2 text',
  sigilType: null,
  countdown: null,
  charges: null,
  traits: ['guard'],
  token: false,
};

function makeSide(name: string, hp = 20): ReplaySideSnapshot {
  return {
    name,
    hp,
    coins: 2,
    maxCoins: 2,
    hand: [{ uid: 1, key: 'small_pig', name: 'Small pig', cost: 2 }],
    deckCount: 25,
    discardCount: 1,
    lanes: [null, null, null, null, null],
    sigils: [null, null],
    passed: false,
  };
}

function makeSnap(round: number, enginePhase: ReplaySnapshot['enginePhase']): ReplaySnapshot {
  return {
    round,
    enginePhase,
    firstPlayer: 'pigs',
    activeTurn: 'pigs',
    pigs: makeSide('Piggy / King'),
    birds: makeSide('Bird Bot'),
  };
}

function makeSampleReplay(): ReplayData {
  return {
    version: REPLAY_FORMAT_VERSION,
    gameId: 'test-game-001',
    mode: 'Standard (Bot)',
    date: '2026-12-15T20:00:00.000Z',
    firstPlayer: 'pigs',
    pigPlayerName: 'Piggy / King',
    birdPlayerName: 'Bird Bot',
    winner: 'pigs',
    endReason: 'concede',
    totalRounds: 1,
    cardDefs: {
      small_pig: SMALL_PIG_CARD,
    },
    steps: [
      {
        index: 0,
        round: 0,
        phase: 'mulligan',
        isRoundStart: false,
        logLine: 'Pigs go first',
        sfxCue: 'mulligan',
        snapshot: makeSnap(0, 'mulligan'),
      },
      {
        index: 1,
        round: 1,
        phase: 'round_start',
        isRoundStart: true,
        logLine: 'Round 1 begins',
        sfxCue: 'round_start',
        snapshot: makeSnap(1, 'play'),
      },
      {
        index: 2,
        round: 1,
        phase: 'game_end',
        isRoundStart: false,
        logLine: 'Piggy / King wins!',
        sfxCue: 'win',
        snapshot: {
          ...makeSnap(1, 'over'),
          pigs: {
            ...makeSide('Piggy / King', 18),
            lanes: [
              {
                uid: 99,
                key: 'small_pig',
                name: 'Small pig',
                atk: 4,
                baseAtk: 2,
                hasAtk: true,
                hp: 2,
                baseHp: 3,
                traits: ['guard', 'ward'],
                wardLabel: '2',
                stunned: true,
                token: false,
                madeBy: 'Egg dispenser',
                modifiers: ['Boost: +2/+0'],
              },
              null,
              null,
              null,
              null,
            ],
            sigils: [
              {
                uid: 50,
                key: 'small_pig',
                name: 'Small pig',
                sigilType: 'quest',
                cd: '∞',
                progress: 2,
              },
              null,
            ],
            passed: true,
          },
        },
        damages: [
          { side: 'birds', isBase: true, amount: 5 },
          { side: 'pigs', lane: 1, amount: 1 },
        ],
      },
    ],
  };
}

describe('replaySerialization', () => {
  it('formats sanitized PNG and TXT filenames', () => {
    const replay = makeSampleReplay();
    assert.equal(formatReplayFilename(replay, 'png'), 'ABBP_Replay_Piggy_King_vs_Bird_Bot.png');
    assert.equal(formatReplayFilename(replay, 'txt'), 'ABBP_Replay_Piggy_King_vs_Bird_Bot.txt');
  });

  it('chooses human player side as default perspective for bot matches', () => {
    const pigHuman = makeSampleReplay();
    assert.equal(defaultPerspectiveForReplay(pigHuman), 'P');

    const birdHuman: ReplayData = {
      ...pigHuman,
      pigPlayerName: 'Pig Bot',
      birdPlayerName: 'RedPlayer',
    };
    assert.equal(defaultPerspectiveForReplay(birdHuman), 'B');
  });

  it('losslessly round-trips ReplayData v2 with frozen cardDefs and compact unit/sigil/damage fields', async () => {
    const replay = makeSampleReplay();
    const payload = await encodeReplayPayload(replay);
    assert.ok(payload.startsWith('z.') || payload.startsWith('u.'));

    const decoded = await decodeReplayPayload(payload);
    assert.deepEqual(decoded, replay);
    assert.equal(decoded.cardDefs?.small_pig.text, 'Original v2 text');
    assert.equal(decoded.cardDefs?.small_pig.atk, 2);
  });

  it('builds .txt file with readable text followed by ABBP_REPLAY_V2 block and parses it back', async () => {
    const replay = makeSampleReplay();
    const payload = await encodeReplayPayload(replay);
    const txt = buildReplayTextFileContent(replay, payload);

    assert.ok(txt.startsWith(formatReplayText(replay)));
    assert.ok(txt.includes(REPLAY_TEXT_FOOTER_MARKER));

    const crlfTxt = txt.replace(/\n/g, '\r\n') + '\r\n';
    const parsed = await parseReplayFromInput(crlfTxt);
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.deepEqual(parsed.replay, replay);
    }
  });

  it('round-trips a full bot-vs-bot match with frozen cardDefs and beats verbose JSON size', async () => {
    const state = newGame({
      seed: 777,
      deckB: DECKS.B.list.map(([k, q]) => [k, q] as [string, number]),
      deckP: DECKS.P.list.map(([k, q]) => [k, q] as [string, number]),
      nameB: 'Birds Bot',
      nameP: 'Pigs Bot',
    });
    const rec = createReplayRecorder(state, { format: 'standard', vsBot: true, now: 1700000000000 });
    let guard = 0;
    while (!state.winner && guard++ < 600) {
      recordTracedTick(rec, state, 1700000000000 + guard * 500, 0);
      if (state.winner) break;
      const sides = state.phase === 'mulligan' ? (['B', 'P'] as const) : (['B', 'P'] as const);
      for (const s of sides) {
        if (state.winner) break;
        const move = chooseBotAction(view(state, s));
        if (move) {
          recordTracedAct(rec, state, s, move, 1700000000000 + guard * 500);
        }
      }
    }

    const replay = finalizeReplay(rec, state);
    assert.equal(replay.version, REPLAY_FORMAT_VERSION);
    assert.ok(replay.cardDefs && Object.keys(replay.cardDefs).length >= 5);

    const verboseJsonBytes = new TextEncoder().encode(JSON.stringify(replay)).byteLength;
    const encoded = await encodeReplayPayload(replay);
    const decoded = await decodeReplayPayload(encoded);
    assert.deepEqual(decoded.steps, replay.steps);
    assert.equal(decoded.firstPlayer, replay.firstPlayer);
    assert.equal(decoded.winner, replay.winner);
    for (const [k, def] of Object.entries(replay.cardDefs!)) {
      const dec = decoded.cardDefs?.[k];
      assert.ok(dec, `Missing cardDef for ${k}`);
      assert.equal(dec.name, def.name);
      assert.equal(dec.cost, def.cost);
      assert.equal(dec.atk, def.atk);
      assert.equal(dec.hp, def.hp);
      assert.equal(dec.text, def.text);
      assert.deepEqual(dec.traits, def.traits);
      assert.equal(dec.ward ?? null, def.ward ?? null);
    }
    assert.ok(encoded.length < verboseJsonBytes * 0.5, `Expected compact payload (${encoded.length}) < 50% of verbose JSON (${verboseJsonBytes})`);
  });

  it('computes deterministic 16-char hex IDs and validates short replay links and storage payloads', async () => {
    const replay = makeSampleReplay();
    const payload = await encodeReplayPayload(replay);

    const id1 = await computeReplayId(payload);
    const id2 = await computeReplayId(payload);
    const idOther = await computeReplayId(payload + 'x');
    assert.equal(id1, id2);
    assert.notEqual(id1, idOther);
    assert.equal(isShortReplayId(id1), true);
    assert.equal(isShortReplayId(payload), false);
    assert.equal(isShortReplayId('not-a-valid-id'), false);
    assert.equal(isShortReplayId('../etc/passwd'), false);

    const shortUrl = buildShortReplayShareUrl('https://example.com', '/play', id1);
    assert.equal(shortUrl, `https://example.com/play#replay=${id1}`);
    assert.equal(extractReplayIdFromHash(shortUrl.slice(shortUrl.indexOf('#'))), id1);
    assert.equal(extractReplayPayloadFromInput(shortUrl), id1);
    assert.equal(extractReplayPayloadFromInput(id1), id1);
    assert.equal(extractReplayIdFromHash('#replay=z.legacyInlinePayload'), null);

    assert.deepEqual(validateReplayStoragePayload(payload), { ok: true, payload });
    assert.equal(validateReplayStoragePayload('plain-text').ok, false);
    assert.equal(validateReplayStoragePayload('z.bad!chars').ok, false);
    assert.equal(validateReplayStoragePayload('z.' + 'A'.repeat(REPLAY_MAX_PAYLOAD_CHARS)).ok, false);

    assert.equal(getReplayGameVersion(replay), '2:v3');
    assert.equal(getReplayGameVersion({ ...replay, isV4Preview: true }), '2:v4-preview');
    assert.equal(sanitizeReplayGameVersion('2:v4-preview'), '2:v4-preview');
    assert.equal(sanitizeReplayGameVersion('bad version; DROP TABLE replays'), 'unknown');
  });

  it('rejects corrupted, unprefixed, or legacy v1 replay data cleanly', async () => {
    const missing = await parseReplayFromInput('Just some random text without a replay footer.');
    assert.equal(missing.ok, false);

    const corrupted = await parseReplayFromInput(
      `header\n${REPLAY_TEXT_FOOTER_MARKER}\nz.not_valid_compressed_bytes!!!`
    );
    assert.equal(corrupted.ok, false);

    await assert.rejects(() => decodeReplayPayload('not_prefixed_base64url'));

    assert.equal(validateReplayData(null), false);
    assert.equal(validateReplayData({ version: 1 }), false);
    assert.equal(validateReplayData({ ...makeSampleReplay(), steps: [] }), false);
  });
});
