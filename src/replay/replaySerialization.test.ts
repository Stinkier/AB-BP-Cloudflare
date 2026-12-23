import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatReplayText } from './replayRecorder';
import {
  REPLAY_LINK_MAX_CHARS,
  REPLAY_TEXT_FOOTER_MARKER,
  buildReplayShareUrl,
  buildReplayTextFileContent,
  decodeReplayPayload,
  defaultPerspectiveForReplay,
  encodeReplayPayload,
  extractReplayPayloadFromHash,
  formatReplayFilename,
  parseReplayFromInput,
  uint8ToBase64Url,
  validateReplayData,
} from './replaySerialization';
import type { ReplayData, ReplaySideSnapshot, ReplaySnapshot } from './replayTypes';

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
    pigs: makeSide('PigBot Tester'),
    birds: makeSide('Bird Bot'),
  };
}

function makeSampleReplay(): ReplayData {
  return {
    version: 1,
    gameId: 'test-game-001',
    mode: 'Standard (Bot)',
    date: '2026-12-15T20:00:00.000Z',
    firstPlayer: 'pigs',
    pigPlayerName: 'Piggy / King',
    birdPlayerName: 'Bird Bot',
    winner: 'pigs',
    endReason: 'concede',
    totalRounds: 1,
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
        snapshot: makeSnap(1, 'over'),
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

  it('round-trips ReplayData through deflate-raw payload and uncompressed u. fallback', async () => {
    const replay = makeSampleReplay();
    const payload = await encodeReplayPayload(replay);
    assert.ok(payload.startsWith('z.') || payload.startsWith('u.'));

    const decoded = await decodeReplayPayload(payload);
    assert.deepEqual(decoded, replay);

    const rawBytes = new TextEncoder().encode(JSON.stringify(replay));
    const fallbackPayload = `u.${uint8ToBase64Url(rawBytes)}`;
    const decodedFallback = await decodeReplayPayload(fallbackPayload);
    assert.deepEqual(decodedFallback, replay);
  });

  it('builds .txt file with readable text followed by ABBP_REPLAY_V1 block and parses it back (with CRLF)', async () => {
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

  it('extracts and parses #replay= URL hashes and flags >8000 char URLs', async () => {
    const replay = makeSampleReplay();
    const payload = await encodeReplayPayload(replay);
    const { url, tooLong } = buildReplayShareUrl('https://example.com', '/play', payload);
    assert.equal(tooLong, false);

    const hashPart = url.slice(url.indexOf('#'));
    assert.equal(extractReplayPayloadFromHash(hashPart), payload);

    const parsedFromUrl = await parseReplayFromInput(url);
    assert.equal(parsedFromUrl.ok, true);
    if (parsedFromUrl.ok) {
      assert.equal(parsedFromUrl.replay.gameId, replay.gameId);
    }

    const hugePayload = 'z.' + 'A'.repeat(REPLAY_LINK_MAX_CHARS + 10);
    const huge = buildReplayShareUrl('https://example.com', '/', hugePayload);
    assert.equal(huge.tooLong, true);
  });

  it('parses pasted replays with smart-dashed markers, code fences, trailing commentary, or trailing URL punctuation', async () => {
    const replay = makeSampleReplay();
    const payload = await encodeReplayPayload(replay);

    const smartDashText = `${formatReplayText(replay)}\n\n— ABBP_REPLAY_V1 (KEEP BELOW TO RELOAD IN-GAME) —\n\`\`\`\n${payload}\n\`\`\`\n\nGood game!`;
    const parsedSmart = await parseReplayFromInput(smartDashText);
    assert.equal(parsedSmart.ok, true);
    if (parsedSmart.ok) {
      assert.equal(parsedSmart.replay.gameId, replay.gameId);
    }

    const { url } = buildReplayShareUrl('https://example.com', '/play', payload);
    const sentenceUrl = `Watch this match: ${url}.`;
    const parsedSentenceUrl = await parseReplayFromInput(sentenceUrl);
    assert.equal(parsedSentenceUrl.ok, true);
    if (parsedSentenceUrl.ok) {
      assert.equal(parsedSentenceUrl.replay.gameId, replay.gameId);
    }
  });

  it('rejects corrupted or malformed replay data cleanly', async () => {
    const missing = await parseReplayFromInput('Just some random text without a replay footer.');
    assert.equal(missing.ok, false);

    const corrupted = await parseReplayFromInput(
      `header\n${REPLAY_TEXT_FOOTER_MARKER}\nz.not_valid_compressed_bytes!!!`
    );
    assert.equal(corrupted.ok, false);

    assert.equal(validateReplayData(null), false);
    assert.equal(validateReplayData({ version: 2 }), false);
    assert.equal(validateReplayData({ ...makeSampleReplay(), steps: [] }), false);
  });
});
