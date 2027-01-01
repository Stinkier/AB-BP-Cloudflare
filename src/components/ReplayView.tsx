import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { type PublicCard, type Side } from '../game/cards';
import { getActivePublicCards } from '../data/v4PreviewOverrides';
import {
  REPLAY_PIERCE_CARRYOVER_DELAY_MS,
  deriveReplayStepAnimations,
  type ReplayDrawEventPlan,
  type ReplayFloatDmgPlan,
  type ReplayRecallEventPlan,
  type ReplayTrickPopupPlan,
} from '../replay/replayAnimations';
import { buildReplayBoardView, buildReplayHandInspectSequence } from '../replay/replayBoardAdapter';
import {
  clampStepIndex,
  findLastRoundTarget,
  findNextRoundTarget,
  getStepCadenceMs,
  stepBackIndex,
  stepForwardIndex,
  type ReplayStepTransitionKind,
} from '../replay/replayPlayback';
import type { ReplayData, ReplaySideSnapshot } from '../replay/replayTypes';
import { scaleAnimMs } from '../utils/animSpeed';
import { playUiPopupEnter, playUiPopupLeave, playUiTabSelect } from '../utils/audio';
import { computeBaseDmgOffset, type FloatDmgOffset } from '../utils/floatDmgOffset';
import {
  cancelPendingReplayGameOverMusic,
  playReplayBaseCheerAudio,
  playReplayCardDrawSfx,
  playReplayContactHitAudio,
  playReplayDestroyedAudio,
  playReplayPiercingCarryoverAudio,
  syncReplayInitialMusic,
  syncReplayStepAudio,
  syncReplayStepMusic,
  syncReplayStepSfx,
} from '../utils/replayAudio';
import { buildBoardInspectSequence, type BoardInspectTarget, type InspectCardItem } from '../utils/cardGlossary';
import { MatchMenuModal, useAnimSpeed } from './AudioControlsModal';
import { BoardView, type DisplayBoardState, type TimerVisual } from './BoardView';
import { CardBack, MiniCard } from './CardVisuals';
import { CoinFlipOverlay } from './CoinFlipOverlay';
import { PileInfoModal, ZoomModal } from './Modals';
import { SaveReplayModal } from './ReplayShareModals';
import { REACT_SPARKLES } from './tutorial/tutorialTypes';
import { useFlipChildren } from '../utils/useFlipChildren';

const EMPTY_SET = new Set<string>();
const EMPTY_NUM_SET = new Set<number>();
const EMPTY_RECORD: Record<string, string> = {};
const EMPTY_BOOSTS: Record<string, { atk?: boolean; hp?: boolean }> = {};
const SMOKE_PUFFS: [string, string, string, string][] = [
  ['-42px', '-9px', '42px', '0ms'],
  ['-27px', '-35px', '48px', '25ms'],
  ['4px', '-42px', '54px', '5ms'],
  ['34px', '-27px', '44px', '40ms'],
  ['43px', '8px', '49px', '15ms'],
  ['13px', '27px', '55px', '55ms'],
  ['-25px', '25px', '46px', '35ms'],
  ['0px', '0px', '62px', '0ms'],
];

interface ReplayTrickOverlayItem {
  id: number;
  cardKey: string;
  x: number;
  y: number;
}

interface ReplayFloatDmgItem {
  id: number;
  x: number;
  y: number;
  ox?: number;
  oy?: number;
  amount: number;
  isBase?: boolean;
  isHeal?: boolean;
}

interface ReplayDrawFlyItem {
  id: number;
  side: Side;
  cardKey?: string;
  cost?: number;
  fromX: number;
  fromY: number;
  dx: number;
  dy: number;
  width: number;
  height: number;
  startScale: number;
  durationMs: number;
}

interface ReplayRecallFlyItem {
  id: number;
  side: Side;
  toMe: boolean;
  cardKey: string;
  vanished: boolean;
  fromX: number;
  fromY: number;
  dx: number;
  dy: number;
  width: number;
  height: number;
  startScale: number;
  durationMs: number;
}

interface ReplaySmokeItem {
  id: number;
  x: number;
  y: number;
}
const INACTIVE_TIMER: TimerVisual = {
  active: false,
  pct: 0,
  color: 'transparent',
  countText: '',
  urgent: false,
};

function LastRoundIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="4" y="5" width="2.4" height="14" rx="1" />
      <path d="M13.5 6.2a1 1 0 0 0-1.6-.8l-6.4 5a1 1 0 0 0 0 1.6l6.4 5a1 1 0 0 0 1.6-.8V6.2Z" />
      <path d="M20.5 6.2a1 1 0 0 0-1.6-.8l-6.4 5a1 1 0 0 0 0 1.6l6.4 5a1 1 0 0 0 1.6-.8V6.2Z" />
    </svg>
  );
}

function StepBackIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="5" y="5" width="2.6" height="14" rx="1.1" />
      <path d="M18.2 5.9a1 1 0 0 0-1.62-.78l-7.9 6.1a1 1 0 0 0 0 1.56l7.9 6.1a1 1 0 0 0 1.62-.78V5.9Z" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M7 5.2a1.1 1.1 0 0 1 1.68-.93l10.6 6.8a1.1 1.1 0 0 1 0 1.86l-10.6 6.8A1.1 1.1 0 0 1 7 18.8V5.2Z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="6.5" y="5" width="4" height="14" rx="1.4" />
      <rect x="13.5" y="5" width="4" height="14" rx="1.4" />
    </svg>
  );
}

function StepNextIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M5.8 5.9a1 1 0 0 1 1.62-.78l7.9 6.1a1 1 0 0 1 0 1.56l-7.9 6.1A1 1 0 0 1 5.8 18.1V5.9Z" />
      <rect x="16.4" y="5" width="2.6" height="14" rx="1.1" />
    </svg>
  );
}

function NextRoundIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M3.5 6.2a1 1 0 0 1 1.6-.8l6.4 5a1 1 0 0 1 0 1.6l-6.4 5a1 1 0 0 1-1.6-.8V6.2Z" />
      <path d="M10.5 6.2a1 1 0 0 1 1.6-.8l6.4 5a1 1 0 0 1 0 1.6l-6.4 5a1 1 0 0 1-1.6-.8V6.2Z" />
      <rect x="17.6" y="5" width="2.4" height="14" rx="1" />
    </svg>
  );
}

function ReplayHandModal({
  sideSnap,
  cards,
  disableEscape,
  onInspectCard,
  onClose,
}: {
  sideSnap: ReplaySideSnapshot;
  cards: Record<string, PublicCard>;
  disableEscape?: boolean;
  onInspectCard: (index: number) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    playUiPopupEnter();
  }, []);

  useEffect(() => {
    if (disableEscape) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        playUiPopupLeave();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [disableEscape, onClose]);

  const handleClose = () => {
    playUiPopupLeave();
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${sideSnap.name}'s Hand (${sideSnap.hand.length})`}
      data-testid="replay-hand-modal"
      onClick={handleClose}
    >
      <div className="pile-modal-box is-discard-view replay-hand-modal-box" onClick={(e) => e.stopPropagation()}>
        <h3 className="pile-modal-title" data-testid="replay-hand-modal-title">
          {sideSnap.name}&apos;s Hand ({sideSnap.hand.length})
        </h3>
        <div className="pile-discard-grid" data-testid="replay-hand-modal-grid">
          {sideSnap.hand.length > 0 ? (
            sideSnap.hand.map((item, idx) => {
              const card = cards[item.key];
              if (!card) return null;
              return (
                <div key={`${item.uid}-${idx}`} className="discard-grid-item">
                  <button
                    type="button"
                    className="discard-card-wrapper"
                    data-testid={`replay-hand-card-${idx}`}
                    aria-label={`Inspect ${card.name} (cost ${item.cost})`}
                    onClick={() => onInspectCard(idx)}
                  >
                    <MiniCard card={card} cost={item.cost} />
                  </button>
                </div>
              );
            })
          ) : (
            <p className="pile-discard-empty">No cards in hand</p>
          )}
        </div>
        <button
          type="button"
          className="pile-modal-close-btn"
          data-testid="replay-hand-modal-close"
          onClick={handleClose}
        >
          Close
        </button>
      </div>
    </div>
  );
}

interface ReplayViewProps {
  replay: ReplayData;
  perspectiveSide: Side;
  cards: Record<string, PublicCard>;
  musicSeed?: number;
  onBackToGame?: () => void;
  onExitReplay: () => void;
  onShowToast?: (msg: string) => void;
}

export function ReplayView({
  replay,
  perspectiveSide,
  cards,
  musicSeed,
  onBackToGame,
  onExitReplay,
  onShowToast,
}: ReplayViewProps) {
  const resolvedCards = useMemo<Record<string, PublicCard>>(() => {
    const live = getActivePublicCards(Boolean(replay.isV4Preview));
    return replay.cardDefs ? { ...live, ...replay.cardDefs } : live;
  }, [replay.isV4Preview, replay.cardDefs]);
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [handModalTarget, setHandModalTarget] = useState<'top' | 'bottom' | null>(null);
  const [pileModal, setPileModal] = useState<{ owner: 'me' | 'opp'; pile: 'discard' | 'deck' } | null>(null);
  const [zoomSession, setZoomSession] = useState<{ items: InspectCardItem[]; index: number } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [coinFlipOpen, setCoinFlipOpen] = useState(true);
  const [roundPopup, setRoundPopup] = useState<number | null>(null);
  const [reactSplash, setReactSplash] = useState(false);
  const animSpeed = useAnimSpeed();
  const animSpeedRef = useRef(animSpeed);
  animSpeedRef.current = animSpeed;

  const [enteringUnits, setEnteringUnits] = useState<Set<string>>(() => new Set());
  const [enteringSigils, setEnteringSigils] = useState<Set<string>>(() => new Set());
  const [bouncedSigils, setBouncedSigils] = useState<Record<string, number>>({});
  const [lungingUnits, setLungingUnits] = useState<Record<string, string>>({});
  const [boostedStats, setBoostedStats] = useState<Record<string, { atk?: boolean; hp?: boolean }>>({});
  const [boardOverride, setBoardOverride] = useState<DisplayBoardState | null>(null);
  const [trickOverlays, setTrickOverlays] = useState<ReplayTrickOverlayItem[]>([]);
  const [drawFlies, setDrawFlies] = useState<ReplayDrawFlyItem[]>([]);
  const [hiddenOppDrawUids, setHiddenOppDrawUids] = useState<Set<number>>(EMPTY_NUM_SET);
  const [hiddenBottomDrawUids, setHiddenBottomDrawUids] = useState<Set<number>>(EMPTY_NUM_SET);
  const [disableHandFlip, setDisableHandFlip] = useState(false);
  const [recallFlies, setRecallFlies] = useState<ReplayRecallFlyItem[]>([]);
  const [floatDamages, setFloatDamages] = useState<ReplayFloatDmgItem[]>([]);
  const [smokes, setSmokes] = useState<ReplaySmokeItem[]>([]);

  const stepIndexRef = useRef(0);
  const lpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lpFiredRef = useRef(false);
  const animTimersRef = useRef<number[]>([]);
  const animSeqRef = useRef(0);
  const forwardStepHoldRef = useRef<{ stepIndex: number; baseMs: number } | null>(null);
  const fxIdRef = useRef(1);
  const sigilBounceSeqRef = useRef(1);
  const baseDmgOffsetsRef = useRef<Record<string, ({ groupId: number } & FloatDmgOffset)[]>>({});
  const baseDmgGroupIdRef = useRef(0);

  const lastStepIndex = Math.max(0, replay.steps.length - 1);

  const resetBaseDmgEventGroup = useCallback(() => {
    baseDmgGroupIdRef.current += 1;
    baseDmgOffsetsRef.current = {};
  }, []);

  const scheduleAnimTimer = useCallback((seq: number, fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      animTimersRef.current = animTimersRef.current.filter((t) => t !== id);
      if (animSeqRef.current !== seq) return;
      fn();
    }, ms);
    animTimersRef.current.push(id);
    return id;
  }, []);

  const clearReplayAnimations = useCallback(() => {
    animSeqRef.current += 1;
    for (const id of animTimersRef.current) {
      window.clearTimeout(id);
    }
    animTimersRef.current = [];
    resetBaseDmgEventGroup();
    setEnteringUnits(EMPTY_SET);
    setEnteringSigils(EMPTY_SET);
    setBouncedSigils({});
    setLungingUnits(EMPTY_RECORD);
    setBoostedStats(EMPTY_BOOSTS);
    setBoardOverride(null);
    setTrickOverlays([]);
    setDrawFlies([]);
    setHiddenOppDrawUids(EMPTY_NUM_SET);
    setHiddenBottomDrawUids(EMPTY_NUM_SET);
    setRecallFlies([]);
    setFloatDamages([]);
    setSmokes([]);
    setRoundPopup(null);
    setReactSplash(false);
  }, [resetBaseDmgEventGroup]);

  const spawnFloatDamagesAndBoosts = useCallback(
    (
      seq: number,
      damages: ReplayFloatDmgPlan[],
      boosts: Record<string, { atk?: boolean; hp?: boolean }>
    ) => {
      const sp = (ms: number) => scaleAnimMs(ms, animSpeedRef.current);

      if (Object.keys(boosts).length > 0) {
        setBoostedStats(boosts);
        scheduleAnimTimer(seq, () => setBoostedStats(EMPTY_BOOSTS), sp(600));
      }

      for (const dmg of damages) {
        const el = dmg.isBase
          ? document.getElementById(dmg.owner === 'me' ? 'me-struct' : 'opp-struct')
          : dmg.lane != null
            ? document.getElementById(`slot-${dmg.owner}-${dmg.lane}`)
            : null;
        if (!el) continue;
        const r = el.getBoundingClientRect();
        const id = fxIdRef.current++;
        let ox = 0;
        let oy = 0;
        if (dmg.isBase) {
          const key = el.id || 'base';
          const groupId = baseDmgGroupIdRef.current;
          const sameEvent = (baseDmgOffsetsRef.current[key] || []).filter(
            (entry) => entry.groupId === groupId
          );
          const offset = computeBaseDmgOffset({
            existing: sameEvent,
            baseWidth: r.width,
            baseHeight: r.height,
          });
          ox = offset.dx;
          oy = offset.dy;
          baseDmgOffsetsRef.current[key] = [
            ...sameEvent,
            { groupId, dx: ox, dy: oy },
          ];
        }
        setFloatDamages((prev) => [
          ...prev,
          {
            id,
            x: r.left + r.width / 2,
            y: r.top + r.height / 2,
            ox,
            oy,
            amount: dmg.amount,
            isBase: dmg.isBase,
            isHeal: dmg.isHeal,
          },
        ]);
        scheduleAnimTimer(
          seq,
          () => {
            setFloatDamages((prev) => prev.filter((item) => item.id !== id));
          },
          sp(1600)
        );
      }
    },
    [scheduleAnimTimer]
  );

  const spawnDrawAnimations = useCallback(
    (seq: number, drawEvents: ReplayDrawEventPlan[]) => {
      if (drawEvents.length === 0) return;
      const sp = (ms: number) => scaleAnimMs(ms, animSpeedRef.current);
      const isSor = drawEvents.some((d) => d.isSor);
      const dur = sp(isSor ? 720 : 640);
      let meDrawIdx = 0;
      let oppDrawIdx = 0;
      const playedSfxAtStagger = new Set<number>();

      drawEvents.forEach((ev) => {
        const srcEl =
          (ev.srcLane != null && ev.srcOwner
            ? document.getElementById(`slot-${ev.srcOwner}-${ev.srcLane}`)
            : null) || document.getElementById(`${ev.owner}-deck-slot`);
        if (!srcEl) {
          if (ev.uid != null) {
            if (ev.owner === 'me') {
              setHiddenBottomDrawUids((prev) => {
                if (!prev.has(ev.uid!)) return prev;
                const next = new Set(prev);
                next.delete(ev.uid!);
                return next;
              });
            } else {
              setHiddenOppDrawUids((prev) => {
                if (!prev.has(ev.uid!)) return prev;
                const next = new Set(prev);
                next.delete(ev.uid!);
                return next;
              });
            }
          }
          return;
        }
        const dr = srcEl.getBoundingClientRect();
        const fromX = dr.left + dr.width / 2;
        const fromY = dr.top + dr.height / 2;

        const sideIdx = ev.owner === 'me' ? meDrawIdx++ : oppDrawIdx++;
        let toX = fromX;
        let toY = ev.owner === 'me' ? fromY + 110 : fromY - 65;
        let cardW = Math.max(46, Math.min(dr.width * 1.15, 82));
        let cardH = cardW * (2.5 / 3.5);

        const destCardEl =
          ev.owner === 'me'
            ? (ev.uid != null ? document.getElementById(`replay-bottom-hand-card-${ev.uid}`) : null) ||
              document.querySelector<HTMLElement>(`[data-bottom-card-idx="${ev.handIndex}"]`) ||
              document.getElementById('replay-bottom-hand-row')
            : (ev.uid != null
                ? document.querySelector<HTMLElement>(`[data-opp-card-uid="${ev.uid}"]`)
                : null) ||
              document.getElementById(`opp-hand-card-${sideIdx}`) ||
              document.getElementById('opp-hand-card-0') ||
              document.getElementById('opp-hand-row');

        if (destCardEl) {
          const cr = destCardEl.getBoundingClientRect();
          const isRowFallback =
            destCardEl.id === 'replay-bottom-hand-row' || destCardEl.id === 'opp-hand-row';
          if (cr.width > 0 && cr.height > 0) {
            if (isRowFallback) {
              cardH = cr.height;
              cardW = cardH * (3.5 / 2.5);
            } else {
              cardW = cr.width;
              cardH = cr.height;
            }
          }
          toX = cr.left + cr.width / 2;
          toY = cr.top + cr.height / 2;
        }

        const startScale =
          cardW > 0 && dr.width > 0 ? Math.max(0.55, Math.min(1.15, dr.width / cardW)) : 0.86;
        const stagger = isSor ? 0 : sideIdx * sp(150);
        const shouldPlaySfx = !playedSfxAtStagger.has(stagger);
        playedSfxAtStagger.add(stagger);
        const flyId = fxIdRef.current++;

        const launch = () => {
          if (shouldPlaySfx) playReplayCardDrawSfx();
          setDrawFlies((prev) => [
            ...prev,
            {
              id: flyId,
              side: ev.cardSide,
              cardKey: ev.cardKey,
              cost: ev.cost,
              fromX,
              fromY,
              dx: toX - fromX,
              dy: toY - fromY,
              width: cardW,
              height: cardH,
              startScale,
              durationMs: dur,
            },
          ]);
          scheduleAnimTimer(
            seq,
            () => {
              setDrawFlies((prev) => prev.filter((item) => item.id !== flyId));
              if (ev.uid != null) {
                if (ev.owner === 'me') {
                  setHiddenBottomDrawUids((prev) => {
                    if (!prev.has(ev.uid!)) return prev;
                    const next = new Set(prev);
                    next.delete(ev.uid!);
                    return next;
                  });
                } else {
                  setHiddenOppDrawUids((prev) => {
                    if (!prev.has(ev.uid!)) return prev;
                    const next = new Set(prev);
                    next.delete(ev.uid!);
                    return next;
                  });
                }
              }
            },
            dur + 12
          );
        };

        if (stagger <= 0) launch();
        else scheduleAnimTimer(seq, launch, stagger);
      });
    },
    [scheduleAnimTimer]
  );

  const spawnRecallAnimations = useCallback(
    (seq: number, recallEvents: ReplayRecallEventPlan[]) => {
      if (recallEvents.length === 0) return;
      const sp = (ms: number) => scaleAnimMs(ms, animSpeedRef.current);
      const dur = sp(480);
      const bottomHandEl = document.getElementById('replay-bottom-hand-row');
      const oppDeckEl = document.getElementById('opp-deck-slot');
      const lanesEl = document.getElementById('lanes-grid');
      const totalOppRecalls = recallEvents.filter((rc) => !rc.vanished && rc.toOwner !== 'me').length;
      let oppRecallIdx = 0;

      for (const rc of recallEvents) {
        const fromEl = document.getElementById(`slot-${rc.owner}-${rc.lane}`);
        if (!fromEl) continue;
        const fr = fromEl.getBoundingClientRect();
        const fromX = fr.left + fr.width / 2;
        const fromY = fr.top + fr.height / 2;
        const fromCardW = Math.max(66, fr.width * 0.94);

        const toMe = rc.toOwner === 'me';
        let toX = fromX;
        let toY = toMe ? window.innerHeight - 72 : 46;
        let cardW = fromCardW;
        let cardH = Math.max(48, cardW * (2.5 / 3.5));

        if (rc.vanished) {
          if (toMe && bottomHandEl) {
            const hr = bottomHandEl.getBoundingClientRect();
            toX = hr.left + hr.width / 2;
            toY = hr.top + hr.height / 2;
          } else if (!toMe) {
            const refEl = oppDeckEl || lanesEl;
            if (refEl) {
              const or = refEl.getBoundingClientRect();
              toX = lanesEl ? lanesEl.getBoundingClientRect().left + lanesEl.getBoundingClientRect().width / 2 : or.left + or.width / 2;
              toY = Math.max(24, or.top - 12);
            }
          }
        } else if (toMe && bottomHandEl) {
          const destEl =
            document.querySelector<HTMLElement>('#replay-bottom-hand-row .opp-hand-card:first-child') ||
            bottomHandEl;
          const cr = destEl.getBoundingClientRect();
          if (cr.width > 0 && cr.height > 0) {
            if (destEl.id === 'replay-bottom-hand-row') {
              cardH = cr.height;
              cardW = cardH * (3.5 / 2.5);
            } else {
              cardW = cr.width;
              cardH = cr.height;
            }
          }
          toX = cr.left + cr.width / 2;
          toY = cr.top + cr.height / 2;
        } else if (!toMe) {
          // New cards always enter the opponent's hand as the left-most card from the player's perspective.
          const sideIdx = oppRecallIdx++;
          const oppSlotIdx = Math.max(0, totalOppRecalls - 1 - sideIdx);
          const oppCardEl =
            document.getElementById(`opp-hand-card-${oppSlotIdx}`) ||
            document.getElementById('opp-hand-card-0') ||
            document.getElementById('opp-hand-row');
          if (oppCardEl) {
            const cr = oppCardEl.getBoundingClientRect();
            if (cr.width > 0 && cr.height > 0) {
              if (oppCardEl.id === 'opp-hand-row') {
                cardH = cr.height;
                cardW = cardH * (3.5 / 2.5);
              } else {
                cardW = cr.width;
                cardH = cr.height;
              }
            }
            toX = cr.left + cr.width / 2;
            toY = cr.top + cr.height / 2;
          }
        }

        const startScale =
          !rc.vanished && cardW > 0 && fromCardW > 0
            ? Math.max(0.65, Math.min(2.4, fromCardW / cardW))
            : 1;
        const id = fxIdRef.current++;

        setRecallFlies((prev) => [
          ...prev,
          {
            id,
            side: rc.cardSide,
            toMe,
            cardKey: rc.cardKey,
            vanished: rc.vanished,
            fromX,
            fromY,
            dx: toX - fromX,
            dy: toY - fromY,
            width: cardW,
            height: cardH,
            startScale,
            durationMs: dur,
          },
        ]);

        scheduleAnimTimer(
          seq,
          () => {
            setRecallFlies((prev) => prev.filter((item) => item.id !== id));
          },
          dur + 12
        );
      }
    },
    [scheduleAnimTimer]
  );

  const spawnSmokeAtSlots = useCallback(
    (seq: number, smokeSlots: string[]) => {
      const sp = (ms: number) => scaleAnimMs(ms, animSpeedRef.current);
      for (const slotKey of smokeSlots) {
        const [owner, lane] = slotKey.split(':');
        const el = document.getElementById(`slot-${owner}-${lane}`);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        const id = fxIdRef.current++;
        setSmokes((prev) => [...prev, { id, x: r.left + r.width / 2, y: r.top + r.height / 2 }]);
        scheduleAnimTimer(
          seq,
          () => {
            setSmokes((prev) => prev.filter((item) => item.id !== id));
          },
          sp(1050)
        );
      }
    },
    [scheduleAnimTimer]
  );

  const spawnTrickOverlay = useCallback(
    (seq: number, trick: ReplayTrickPopupPlan) => {
      if (animSeqRef.current !== seq) return;
      let x = window.innerWidth / 2;
      let y = window.innerHeight * 0.42;
      if (trick.targetOwner && trick.targetLane != null) {
        const el = document.getElementById(`slot-${trick.targetOwner}-${trick.targetLane}`);
        if (el) {
          const r = el.getBoundingClientRect();
          x = r.left + r.width / 2;
          y = Math.max(82, r.top - 10);
        }
      } else if (trick.targetOwner && trick.targetBase) {
        const el = document.getElementById(trick.targetOwner === 'me' ? 'me-struct' : 'opp-struct');
        if (el) {
          const r = el.getBoundingClientRect();
          x = r.left + r.width / 2;
          y = Math.max(82, r.top + r.height * 0.35);
        }
      } else {
        const lanesEl = document.getElementById('lanes-grid');
        if (lanesEl) {
          const r = lanesEl.getBoundingClientRect();
          x = r.left + r.width / 2;
          y = r.top + r.height / 2;
        }
      }
      const id = fxIdRef.current++;
      setTrickOverlays((prev) => [...prev, { id, cardKey: trick.cardKey, x, y }]);
      scheduleAnimTimer(
        seq,
        () => {
          setTrickOverlays((prev) => prev.filter((item) => item.id !== id));
        },
        scaleAnimMs(700, animSpeedRef.current)
      );
    },
    [scheduleAnimTimer]
  );

  // Initialize soundtrack pack, coin flip intro & starting step music on Replay mount or swap
  useEffect(() => {
    clearReplayAnimations();
    cancelPendingReplayGameOverMusic(true);
    forwardStepHoldRef.current = null;
    stepIndexRef.current = 0;
    setStepIndex(0);
    setIsPlaying(false);
    setHandModalTarget(null);
    setPileModal(null);
    setZoomSession(null);
    setSettingsOpen(false);
    setSaveModalOpen(false);
    setCoinFlipOpen(true);
    syncReplayInitialMusic(replay, replay.steps[0], perspectiveSide, musicSeed);
    return () => {
      cancelPendingReplayGameOverMusic(true);
      clearReplayAnimations();
    };
  }, [replay, perspectiveSide, musicSeed, clearReplayAnimations]);

  const goToStep = useCallback(
    (targetIndex: number, transition: ReplayStepTransitionKind, opts?: { forceSameStepAudio?: boolean }) => {
      const clamped = clampStepIndex(replay.steps, targetIndex);
      const prevIdx = stepIndexRef.current;
      const prevStep = replay.steps[prevIdx];
      const nextStep = replay.steps[clamped];
      if (!nextStep) return;

      if (clamped !== prevIdx || opts?.forceSameStepAudio) {
        clearReplayAnimations();
        const seq = animSeqRef.current;
        forwardStepHoldRef.current = null;
        stepIndexRef.current = clamped;
        setDisableHandFlip(transition !== 'forward');
        setStepIndex(clamped);

        if (transition === 'forward' && clamped > prevIdx) {
          const plan = deriveReplayStepAnimations(replay, clamped, prevIdx, perspectiveSide, resolvedCards);
          const sp = (ms: number) => scaleAnimMs(ms, animSpeedRef.current);
          forwardStepHoldRef.current = { stepIndex: clamped, baseMs: plan.stepDurationMs };

          if (plan.roundBanner != null) {
            setRoundPopup(plan.roundBanner);
            scheduleAnimTimer(seq, () => setRoundPopup(null), sp(1250));
          }
          if (plan.isReactEnter) {
            setReactSplash(true);
            scheduleAnimTimer(seq, () => setReactSplash(false), sp(1020));
          }

          if (plan.enteringUnits.length > 0) {
            setEnteringUnits(new Set(plan.enteringUnits));
            scheduleAnimTimer(seq, () => setEnteringUnits(EMPTY_SET), sp(420));
          }
          if (plan.enteringSigils.length > 0) {
            setEnteringSigils(new Set(plan.enteringSigils));
            scheduleAnimTimer(seq, () => setEnteringSigils(EMPTY_SET), sp(420));
          }
          if (plan.bouncedSigils.length > 0) {
            const bouncedKeys = plan.bouncedSigils;
            setBouncedSigils((prev) => {
              const next = { ...prev };
              for (const k of bouncedKeys) next[k] = sigilBounceSeqRef.current++;
              return next;
            });
            scheduleAnimTimer(seq, () => setBouncedSigils({}), sp(580));
          }
          if (plan.trickPopup) {
            const trick = plan.trickPopup;
            window.requestAnimationFrame(() => spawnTrickOverlay(seq, trick));
          }
          if (plan.drawEvents.length > 0) {
            const draws = plan.drawEvents;
            const nextHiddenOpp = new Set<number>();
            const nextHiddenBottom = new Set<number>();
            for (const d of draws) {
              if (d.uid == null) continue;
              if (d.owner === 'opp') nextHiddenOpp.add(d.uid);
              else nextHiddenBottom.add(d.uid);
            }
            if (nextHiddenOpp.size > 0) setHiddenOppDrawUids(nextHiddenOpp);
            if (nextHiddenBottom.size > 0) setHiddenBottomDrawUids(nextHiddenBottom);
            window.requestAnimationFrame(() => {
              if (animSeqRef.current !== seq) return;
              spawnDrawAnimations(seq, draws);
            });
          }
          if (plan.recallEvents.length > 0) {
            const recalls = plan.recallEvents;
            window.requestAnimationFrame(() => {
              if (animSeqRef.current !== seq) return;
              spawnRecallAnimations(seq, recalls);
            });
          }

          const hasLunges = !!(plan.strikeBoard && Object.keys(plan.lungingUnits).length > 0);
          const hasDestruction = plan.smokeSlots.length > 0;
          const computeCheerDelayMs = (baseHitDurMs: number, isLethalBase: boolean) => {
            const scaled = sp(Math.max(320, baseHitDurMs));
            return isLethalBase ? Math.max(scaled, Math.max(320, baseHitDurMs)) : scaled;
          };

          if (hasLunges) {
            // Multi-beat combat sequence mirroring live App.tsx:
            // Beat 1 (t=0): Sync combat music, lunge outward from strikeBoard
            syncReplayStepMusic({
              replay,
              step: nextStep,
              prevStep: clamped === prevIdx ? undefined : prevStep,
              perspectiveSide,
              transition,
              musicSeed,
            });
            setBoardOverride(plan.strikeBoard);
            setLungingUnits(plan.lungingUnits);

            // Beat 2 (t=contactDelayMs = 150ms): Contact!
            // Pop Bubble & subtract non-piercing Base HP (unit HPs wait until lunge return!)
            scheduleAnimTimer(
              seq,
              () => {
                const isPierceCarryover = !!plan.hitSfx?.hasPiercingBaseCarryover;
                const immediateDamages = isPierceCarryover
                  ? plan.floatDamages.filter((d) => !d.isBase)
                  : plan.floatDamages;
                const delayedBaseDamages = isPierceCarryover
                  ? plan.floatDamages.filter((d) => d.isBase)
                  : [];

                setBoardOverride(plan.contactBoard ?? plan.impactBoard);
                spawnFloatDamagesAndBoosts(seq, immediateDamages, EMPTY_BOOSTS);
                const sfxRes = plan.hitSfx
                  ? playReplayContactHitAudio(plan.hitSfx)
                  : { hasPiercingCarryover: false, baseHitDurationMs: 0, maxDurationMs: 0 };

                if (sfxRes.hasPiercingCarryover && plan.hitSfx) {
                  const carryoverPlan = plan.hitSfx;
                  scheduleAnimTimer(
                    seq,
                    () => {
                      setBoardOverride(plan.pierceBoard ?? plan.impactBoard);
                      if (delayedBaseDamages.length > 0) {
                        spawnFloatDamagesAndBoosts(seq, delayedBaseDamages, EMPTY_BOOSTS);
                      }
                      const pierceRes = playReplayPiercingCarryoverAudio(carryoverPlan);
                      if (plan.baseCheerSides.length > 0) {
                        const cheerSides = plan.baseCheerSides;
                        const wasLethal = !!carryoverPlan.baseHitLethal;
                        scheduleAnimTimer(
                          seq,
                          () => playReplayBaseCheerAudio(cheerSides, { wasLethalBase: wasLethal }),
                          computeCheerDelayMs(pierceRes.baseHitDurationMs, wasLethal)
                        );
                      }
                    },
                    sp(REPLAY_PIERCE_CARRYOVER_DELAY_MS)
                  );
                } else if (plan.baseCheerSides.length > 0) {
                  const cheerSides = plan.baseCheerSides;
                  const wasLethal = !!plan.hitSfx?.baseHitLethal;
                  scheduleAnimTimer(
                    seq,
                    () => playReplayBaseCheerAudio(cheerSides, { wasLethalBase: wasLethal }),
                    computeCheerDelayMs(sfxRes.baseHitDurationMs, wasLethal)
                  );
                }
              },
              sp(plan.contactDelayMs)
            );

            // Peak-contact pause (700ms hold), then snap back & drop surviving unit HPs at t=850ms
            scheduleAnimTimer(
              seq,
              () => {
                setLungingUnits(EMPTY_RECORD);
                setBoardOverride(hasDestruction ? plan.impactBoard : null);
                const returnBoosts = { ...plan.boostedStats, ...plan.combatHitBoosts };
                if (Object.keys(returnBoosts).length > 0) {
                  setBoostedStats(returnBoosts);
                  scheduleAnimTimer(seq, () => setBoostedStats(EMPTY_BOOSTS), sp(600));
                }
              },
              sp(plan.lungeReturnDelayMs)
            );

            // Beat 3 (t=destroyDelayMs, only if unit died): clear 0❤ unit, puff smoke, Bird/Pig destroyed SFX
            if (hasDestruction) {
              scheduleAnimTimer(
                seq,
                () => {
                  setBoardOverride(null);
                  spawnSmokeAtSlots(seq, plan.smokeSlots);
                  playReplayDestroyedAudio(plan.destroyedSides);
                },
                sp(plan.destroyDelayMs)
              );
            }
          } else if (hasDestruction) {
            // Non-combat lethal effect / trick:
            // - byEffect: keep unit visible while Destroyed 1-3 plays, then clear + smoke + Bird/Pig destroyed SFX
            // - damage kill: show damage & 0❤ immediately + impact SFX, wait HIT (~500ms), then clear + smoke + Bird/Pig destroyed
            const sfxRes = syncReplayStepSfx({
              step: nextStep,
              prevStep: clamped === prevIdx ? undefined : prevStep,
              transition,
              excludeKinds: plan.drawEvents.length > 0 ? ['unit_destroy', 'card_draw'] : ['unit_destroy'],
            });
            syncReplayStepMusic({
              replay,
              step: nextStep,
              prevStep: clamped === prevIdx ? undefined : prevStep,
              perspectiveSide,
              transition,
              musicSeed,
              reactDelayMs: Math.max(980, (sfxRes.reactThunderMs || 860) + 180),
            });
            setBoardOverride(plan.impactBoard);
            window.requestAnimationFrame(() => {
              if (animSeqRef.current !== seq) return;
              spawnFloatDamagesAndBoosts(seq, plan.floatDamages, plan.boostedStats);
            });
            const isLethalBase =
              nextStep.snapshot.birds.hp <= 0 || nextStep.snapshot.pigs.hp <= 0;
            if (plan.baseCheerSides.length > 0) {
              const cheerSides = plan.baseCheerSides;
              scheduleAnimTimer(
                seq,
                () => playReplayBaseCheerAudio(cheerSides, { wasLethalBase: isLethalBase }),
                computeCheerDelayMs(sfxRes.baseHitDurationMs, isLethalBase)
              );
            }
            const actualDestroyDelayMs = plan.isEffectDestroy
              ? Math.max(sp(450), sfxRes.effectDestroyDurationMs || sp(plan.destroyDelayMs))
              : Math.max(sp(plan.destroyDelayMs), Math.min(sp(sfxRes.maxDurationMs), 1300));
            scheduleAnimTimer(
              seq,
              () => {
                setBoardOverride(null);
                spawnSmokeAtSlots(seq, plan.smokeSlots);
                playReplayDestroyedAudio(plan.destroyedSides);
              },
              actualDestroyDelayMs
            );
          } else {
            // Standard single-beat play / draw / round start / react / pass / game_end
            if (
              plan.floatDamages.length > 0 ||
              Object.keys(plan.boostedStats).length > 0
            ) {
              window.requestAnimationFrame(() => {
                if (animSeqRef.current !== seq) return;
                spawnFloatDamagesAndBoosts(seq, plan.floatDamages, plan.boostedStats);
              });
            }
            const sfxRes = syncReplayStepAudio({
              replay,
              step: nextStep,
              prevStep: clamped === prevIdx ? undefined : prevStep,
              perspectiveSide,
              transition,
              musicSeed,
              excludeKinds: plan.drawEvents.length > 0 ? ['card_draw'] : undefined,
            });
            if (plan.baseCheerSides.length > 0) {
              const cheerSides = plan.baseCheerSides;
              const isLethalBase =
                nextStep.snapshot.birds.hp <= 0 || nextStep.snapshot.pigs.hp <= 0;
              scheduleAnimTimer(
                seq,
                () => playReplayBaseCheerAudio(cheerSides, { wasLethalBase: isLethalBase }),
                computeCheerDelayMs(sfxRes.baseHitDurationMs, isLethalBase)
              );
            }
          }
        } else {
          if (transition === 'round_jump' && (nextStep.isRoundStart || nextStep.sfxCue === 'round_start') && nextStep.round > 0) {
            const sp = (ms: number) => scaleAnimMs(ms, animSpeedRef.current);
            setRoundPopup(nextStep.round);
            scheduleAnimTimer(seq, () => setRoundPopup(null), sp(1250));
          }
          syncReplayStepAudio({
            replay,
            step: nextStep,
            prevStep: clamped === prevIdx ? undefined : prevStep,
            perspectiveSide,
            transition,
            musicSeed,
          });
        }
      }

      if (clamped >= lastStepIndex) {
        setIsPlaying(false);
      }
    },
    [
      replay,
      perspectiveSide,
      resolvedCards,
      musicSeed,
      lastStepIndex,
      clearReplayAnimations,
      scheduleAnimTimer,
      spawnDrawAnimations,
      spawnFloatDamagesAndBoosts,
      spawnRecallAnimations,
      spawnSmokeAtSlots,
      spawnTrickOverlay,
    ]
  );

  // Auto-playback timer driven by each step's actual animation duration + short pause (scaled by animSpeed)
  useEffect(() => {
    if (!isPlaying) return;
    if (stepIndex >= lastStepIndex) {
      setIsPlaying(false);
      return;
    }
    const curStep = replay.steps[stepIndex];
    const baseMs =
      forwardStepHoldRef.current?.stepIndex === stepIndex
        ? forwardStepHoldRef.current.baseMs
        : getStepCadenceMs(curStep);
    const delayMs = scaleAnimMs(baseMs, animSpeed);
    const timer = window.setTimeout(() => {
      const nextIdx = stepForwardIndex(replay.steps, stepIndex);
      goToStep(nextIdx, 'forward');
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, stepIndex, lastStepIndex, replay.steps, animSpeed, goToStep]);

  const boardModel = useMemo(
    () => buildReplayBoardView(replay, stepIndex, perspectiveSide, resolvedCards),
    [replay, stepIndex, perspectiveSide, resolvedCards]
  );

  const { step, bottomSideSnap, topSideSnap, view, displayBoard, discardCounts } = boardModel;

  const openBoardZoom = useCallback(
    (target: BoardInspectTarget) => {
      const seq = buildBoardInspectSequence(displayBoard, perspectiveSide, resolvedCards, target);
      if (seq.items.length > 0) {
        setZoomSession({ items: seq.items, index: seq.startIndex });
      }
    },
    [displayBoard, perspectiveSide, resolvedCards]
  );

  const clearLongPress = useCallback(() => {
    if (lpTimerRef.current) {
      clearTimeout(lpTimerRef.current);
      lpTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const cancel = () => clearLongPress();
    window.addEventListener('pointerup', cancel);
    window.addEventListener('pointercancel', cancel);
    return () => {
      window.removeEventListener('pointerup', cancel);
      window.removeEventListener('pointercancel', cancel);
      clearLongPress();
    };
  }, [clearLongPress]);

  const handleBoardPointerDown = useCallback(
    (target: BoardInspectTarget) => {
      lpFiredRef.current = false;
      clearLongPress();
      lpTimerRef.current = setTimeout(() => {
        lpFiredRef.current = true;
        openBoardZoom(target);
      }, 420);
    },
    [clearLongPress, openBoardZoom]
  );

  const handleSlotClick = useCallback(
    (owner: 'me' | 'opp', lane: number) => {
      if (lpFiredRef.current) {
        lpFiredRef.current = false;
        return;
      }
      const unit = (owner === 'me' ? displayBoard.me : displayBoard.opp).lanes[lane - 1];
      if (unit) {
        openBoardZoom({ kind: 'unit', owner, lane });
      }
    },
    [displayBoard, openBoardZoom]
  );

  const handleSigilSlotClick = useCallback(
    (owner: 'me' | 'opp', index: number) => {
      if (lpFiredRef.current) {
        lpFiredRef.current = false;
        return;
      }
      const sigil = (owner === 'me' ? displayBoard.me : displayBoard.opp).sigils[index];
      if (sigil) {
        openBoardZoom({ kind: 'sigil', owner, index });
      }
    },
    [displayBoard, openBoardZoom]
  );

  const topHandCards = useMemo(
    () => [...topSideSnap.hand].reverse(),
    [topSideSnap.hand]
  );
  const topHandCardUids = useMemo(
    () => topHandCards.map((c) => c.uid),
    [topHandCards]
  );
  const bottomHandCardsRef = useRef<HTMLDivElement | null>(null);
  const bottomFlipSkipKeys = useMemo(() => {
    const s = new Set<string>();
    for (const uid of hiddenBottomDrawUids) s.add(String(uid));
    return s;
  }, [hiddenBottomDrawUids]);
  const bottomFlipDepsKey = bottomSideSnap.hand.map((c) => c.uid).join(',');
  const handFlipDurMs = scaleAnimMs(480, animSpeed);
  const handResetKey = `${replay.gameId}:${perspectiveSide}`;
  useFlipChildren(bottomHandCardsRef, {
    depsKey: bottomFlipDepsKey,
    durationMs: handFlipDurMs,
    skipKeys: bottomFlipSkipKeys,
    disabled: disableHandFlip,
    resetKey: handResetKey,
  });

  const openHandCardZoom = useCallback(
    (hand: ReplaySideSnapshot['hand'], ownerName: string, startIdx: number) => {
      setIsPlaying(false);
      forwardStepHoldRef.current = null;
      clearReplayAnimations();
      const seq = buildReplayHandInspectSequence(hand, resolvedCards, startIdx, ownerName);
      if (seq.items.length > 0) {
        setZoomSession({ items: seq.items, index: seq.startIndex });
      }
    },
    [clearReplayAnimations, resolvedCards]
  );

  const bottomHandCount = bottomSideSnap.hand.length;
  const bottomHandOverlaps = bottomHandCount >= 5;

  const roundLabel = step.round === 0 ? 'Mulligan' : `Round ${step.round}`;
  const matchupTitle = `${replay.pigPlayerName} vs. ${replay.birdPlayerName}`;
  const activeHandSnap =
    handModalTarget === 'top' ? topSideSnap : handModalTarget === 'bottom' ? bottomSideSnap : null;

  const atFirstStep = stepIndex <= 0;
  const atLastStep = stepIndex >= Math.max(0, replay.steps.length - 1);

  return (
    <div
      id="game-shell"
      data-testid="replay-view"
      data-anim-speed={animSpeed.toFixed(1)}
      style={{ ['--anim-speed' as string]: String(animSpeed) } as CSSProperties}
    >
      <div id="game-container" className="is-replay-mode">
        <div id="top-bar">
          <div className="top-left-group">
            <span className="level-badge round-pill" id="round-badge" data-testid="replay-round-badge">
              {roundLabel}
            </span>
            <span
              className="opponent-pill"
              id="opponent-badge"
              data-testid="replay-matchup-pill"
              title={matchupTitle}
            >
              <span className="replay-pill-short">{topSideSnap.name}</span>
              <span className="replay-pill-full">{matchupTitle}</span>
            </span>
          </div>
          <div className="top-actions">
            <button
              type="button"
              id="menu-btn"
              data-testid="btn-match-menu"
              aria-haspopup="dialog"
              aria-expanded={settingsOpen}
              onClick={() => {
                setIsPlaying(false);
                forwardStepHoldRef.current = null;
                clearReplayAnimations();
                setSettingsOpen(true);
              }}
            >
              Settings
            </button>
          </div>
        </div>

        <BoardView
          view={view}
          displayBoard={boardOverride ?? displayBoard}
          cards={resolvedCards}
          side={perspectiveSide}
          selectedUid={null}
          myTurn={false}
          replayMode
          discardCounts={discardCounts}
          enteringUnits={enteringUnits}
          enteringSigils={enteringSigils}
          bouncedSigils={bouncedSigils}
          lungingUnits={lungingUnits}
          boostedStats={boostedStats}
          timerVisual={INACTIVE_TIMER}
          oppHandCardUids={topHandCardUids}
          oppHandCards={topHandCards}
          hiddenOppDrawUids={hiddenOppDrawUids}
          handFlipDurationMs={handFlipDurMs}
          disableOppHandFlip={disableHandFlip}
          oppHandResetKey={handResetKey}
          onOppHandClick={() => {
            setIsPlaying(false);
            forwardStepHoldRef.current = null;
            clearReplayAnimations();
            setHandModalTarget('top');
          }}
          onOppHandCardClick={(idx) => openHandCardZoom(topHandCards, topSideSnap.name, idx)}
          onSlotClick={handleSlotClick}
          onBaseClick={() => {}}
          onOpenPile={(owner, pile) => {
            setIsPlaying(false);
            forwardStepHoldRef.current = null;
            clearReplayAnimations();
            setPileModal({ owner, pile });
          }}
          onSigilSlotClick={handleSigilSlotClick}
          onBattlefieldCast={() => {}}
          onPass={() => {}}
          onReactEnter={() => {}}
          onReactSkip={() => {}}
          onCancelPlay={() => {}}
          onBoardPointerDown={handleBoardPointerDown}
        />

        {/* Face-up Bottom Hand Row (board-sized cards; tap a card to zoom or row backdrop for grid) */}
        <div
          id="replay-bottom-hand-row"
          data-testid="replay-bottom-hand-row"
          className={`opp-hand-row replay-bottom-hand-row is-faceup-hand ${bottomHandOverlaps ? 'is-overlapping' : ''}`.trim()}
          aria-label={`${bottomSideSnap.name}'s hand: ${bottomHandCount} ${bottomHandCount === 1 ? 'card' : 'cards'}`}
          title={`${bottomSideSnap.name} has ${bottomHandCount} ${bottomHandCount === 1 ? 'card' : 'cards'} in hand`}
          style={{ ['--hand-count' as string]: String(Math.max(1, bottomHandCount)) } as CSSProperties}
          onClick={() => {
            setIsPlaying(false);
            forwardStepHoldRef.current = null;
            clearReplayAnimations();
            setHandModalTarget('bottom');
          }}
        >
          {bottomHandCount > 0 ? (
            <div
              ref={bottomHandCardsRef}
              className="opp-hand-cards"
              data-testid="replay-bottom-hand-count"
              data-count={bottomHandCount}
            >
              {bottomSideSnap.hand.map((c, idx) => {
                const isHiddenDraw = hiddenBottomDrawUids.has(c.uid);
                const card = resolvedCards[c.key];
                if (!card) return null;
                return (
                  <button
                    key={c.uid}
                    type="button"
                    id={`replay-bottom-hand-card-${c.uid}`}
                    data-flip-key={String(c.uid)}
                    data-bottom-card-idx={idx}
                    className={`opp-hand-card is-faceup ${isHiddenDraw ? 'drawing-hidden' : ''}`.trim()}
                    aria-label={`Inspect ${bottomSideSnap.name}'s ${card.name} (cost ${c.cost})`}
                    style={{ zIndex: bottomHandCount - idx }}
                    onClick={(e) => {
                      e.stopPropagation();
                      openHandCardZoom(bottomSideSnap.hand, bottomSideSnap.name, idx);
                    }}
                  >
                    <MiniCard card={card} cost={c.cost} />
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="opp-hand-empty" data-testid="replay-bottom-hand-count" data-count={0}>
              No cards in hand
            </div>
          )}
        </div>

        {/* Bottom 5-button Replay Control Bar */}
        <nav
          id="replay-control-bar"
          className="replay-control-bar"
          data-testid="replay-control-bar"
          aria-label="Replay playback controls"
        >
          <button
            type="button"
            className="replay-ctrl-btn is-outer"
            data-testid="replay-btn-last-round"
            aria-label="Last round"
            title="Last round"
            disabled={atFirstStep}
            onClick={() => {
              setIsPlaying(false);
              const target = findLastRoundTarget(replay.steps, stepIndex);
              goToStep(target, 'round_jump');
            }}
          >
            <span className="replay-ctrl-icon">
              <LastRoundIcon />
            </span>
            <span className="replay-ctrl-label">Last round</span>
          </button>

          <button
            type="button"
            className="replay-ctrl-btn is-outer"
            data-testid="replay-btn-back"
            aria-label="Back"
            title="Back"
            disabled={atFirstStep}
            onClick={() => {
              setIsPlaying(false);
              const target = stepBackIndex(replay.steps, stepIndex);
              goToStep(target, 'back');
            }}
          >
            <span className="replay-ctrl-icon">
              <StepBackIcon />
            </span>
            <span className="replay-ctrl-label">Back</span>
          </button>

          <button
            type="button"
            className={`replay-ctrl-btn is-center ${isPlaying ? 'is-playing' : ''}`.trim()}
            data-testid="replay-btn-play-pause"
            aria-label={isPlaying ? 'Pause' : 'Play'}
            aria-pressed={isPlaying}
            title={isPlaying ? 'Pause' : 'Play'}
            disabled={replay.steps.length <= 1}
            onClick={() => {
              playUiTabSelect();
              if (isPlaying) {
                setIsPlaying(false);
                forwardStepHoldRef.current = null;
                clearReplayAnimations();
              } else {
                if (atLastStep) {
                  goToStep(0, 'back', { forceSameStepAudio: true });
                }
                setIsPlaying(true);
              }
            }}
          >
            <span className="replay-ctrl-icon">
              {isPlaying ? <PauseIcon /> : <PlayIcon />}
            </span>
            <span className="replay-ctrl-label">{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            className="replay-ctrl-btn is-outer"
            data-testid="replay-btn-next"
            aria-label="Next"
            title="Next"
            disabled={atLastStep}
            onClick={() => {
              setIsPlaying(false);
              const target = stepForwardIndex(replay.steps, stepIndex);
              goToStep(target, 'forward');
            }}
          >
            <span className="replay-ctrl-icon">
              <StepNextIcon />
            </span>
            <span className="replay-ctrl-label">Next</span>
          </button>

          <button
            type="button"
            className="replay-ctrl-btn is-outer"
            data-testid="replay-btn-next-round"
            aria-label="Next round"
            title="Next round"
            disabled={atLastStep}
            onClick={() => {
              setIsPlaying(false);
              const target = findNextRoundTarget(replay.steps, stepIndex);
              goToStep(target, 'round_jump');
            }}
          >
            <span className="replay-ctrl-icon">
              <NextRoundIcon />
            </span>
            <span className="replay-ctrl-label">Next round</span>
          </button>
        </nav>
      </div>

      {/* Tap-to-inspect Hand Modal */}
      {activeHandSnap && (
        <ReplayHandModal
          sideSnap={activeHandSnap}
          cards={resolvedCards}
          disableEscape={!!zoomSession}
          onInspectCard={(cardIdx) => {
            const seq = buildReplayHandInspectSequence(
              activeHandSnap.hand,
              resolvedCards,
              cardIdx,
              activeHandSnap.name
            );
            if (seq.items.length > 0) {
              setZoomSession({ items: seq.items, index: seq.startIndex });
            }
          }}
          onClose={() => setHandModalTarget(null)}
        />
      )}

      {/* Deck / Discard Info Modal */}
      {pileModal && (
        <PileInfoModal
          owner={pileModal.owner}
          pile={pileModal.pile}
          view={view}
          cards={resolvedCards}
          discardCountOverride={pileModal.owner === 'me' ? discardCounts.me : discardCounts.opp}
          onSwitchPile={(p) => setPileModal((prev) => (prev ? { ...prev, pile: p } : null))}
          onZoomCard={(k) => setZoomSession({ items: [{ id: `replay-pile:${k}`, key: k }], index: 0 })}
          onClose={() => setPileModal(null)}
        />
      )}

      {/* Full Card Zoom Modal */}
      {zoomSession && zoomSession.items[zoomSession.index] && (() => {
        const cur = zoomSession.items[zoomSession.index];
        return (
          <ZoomModal
            cardKey={cur.key}
            cards={resolvedCards}
            cost={cur.cost}
            atk={cur.atk}
            hasAtk={cur.hasAtk}
            hp={cur.hp}
            cd={cur.cd}
            traits={cur.traits}
            effects={cur.effects}
            questProgress={cur.questProgress}
            stunned={cur.stunned}
            isToken={cur.isToken}
            madeBy={cur.madeBy}
            contextLabel={cur.contextLabel}
            canPrev={zoomSession.index > 0}
            canNext={zoomSession.index < zoomSession.items.length - 1}
            zIndex={360}
            onPrev={() =>
              setZoomSession((prev) => (prev && prev.index > 0 ? { ...prev, index: prev.index - 1 } : prev))
            }
            onNext={() =>
              setZoomSession((prev) =>
                prev && prev.index < prev.items.length - 1 ? { ...prev, index: prev.index + 1 } : prev
              )
            }
            onClose={() => {
              lpFiredRef.current = false;
              setZoomSession(null);
            }}
          />
        );
      })()}

      {/* Settings Popup (with Replay Save button & Leave to Menu exit) */}
      {settingsOpen && (
        <MatchMenuModal
          canConcede={false}
          showConcede={false}
          matchActive={false}
          isReplayMode
          replayMatchup={matchupTitle}
          onConcede={() => {}}
          onSaveReplay={() => {
            setSettingsOpen(false);
            setSaveModalOpen(true);
          }}
          onBackToGame={onBackToGame}
          onLeaveToMenu={onExitReplay}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* Save Replay Modal */}
      {saveModalOpen && (
        <SaveReplayModal
          replay={replay}
          onShowToast={onShowToast}
          onBackToSettings={() => {
            setSaveModalOpen(false);
            setSettingsOpen(true);
          }}
          onClose={() => setSaveModalOpen(false)}
        />
      )}

      {/* Trick bounce/pop overlay */}
      {trickOverlays.map((t) => {
        const card = resolvedCards[t.cardKey];
        if (!card) return null;
        return (
          <div
            key={t.id}
            className="trick-pop-overlay"
            data-testid="trick-pop-overlay"
            style={{ left: t.x, top: t.y }}
          >
            <div className="trick-pop-inner">
              <MiniCard card={card} />
            </div>
          </div>
        );
      })}

      {/* Drawn card slide & face-up reveal overlay */}
      {drawFlies.map((d) => {
        const card = d.cardKey ? resolvedCards[d.cardKey] : null;
        return (
          <div
            key={d.id}
            className="draw-fly-wrapper is-compact-hand"
            data-testid="draw-fly-card"
            style={{
              left: d.fromX,
              top: d.fromY,
              width: d.width,
              height: d.height,
              ['--dx' as string]: `${d.dx}px`,
              ['--dy' as string]: `${d.dy}px`,
              ['--draw-start-scale' as string]: d.startScale.toFixed(3),
              ['--draw-dur' as string]: `${d.durationMs}ms`,
            }}
          >
            <div className={`draw-flip-inner ${card ? 'flip-reveal' : ''}`.trim()}>
              <div className="draw-face draw-face-back">
                <CardBack side={d.side} />
              </div>
              {card && (
                <div className="draw-face draw-face-front">
                  <MiniCard card={card} cost={d.cost} />
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* Recalled card return-to-hand flight overlay (no SFX per spec) */}
      {recallFlies.map((rc) => {
        const card = resolvedCards[rc.cardKey];
        if (!card) return null;
        return (
          <div
            key={rc.id}
            className={`recall-fly-card ${rc.vanished ? 'is-vanished' : ''}`.trim()}
            data-testid="recall-fly-card"
            style={{
              left: rc.fromX,
              top: rc.fromY,
              width: rc.width,
              height: rc.height,
              ['--rc-dx' as string]: `${rc.dx}px`,
              ['--rc-dy' as string]: `${rc.dy}px`,
              ['--rc-start-scale' as string]: rc.startScale.toFixed(3),
              ['--rc-dur' as string]: `${rc.durationMs}ms`,
            }}
          >
            <div className="recall-fly-inner">
              <MiniCard card={card} />
            </div>
          </div>
        );
      })}

      {/* Floating combat/effect damage numbers */}
      {floatDamages.map((f) => (
        <div
          key={f.id}
          className={`floating-damage ${f.isBase ? 'base-damage' : ''} ${f.isHeal ? 'heal-gain' : f.amount <= 0 ? 'zero-damage' : ''}`}
          style={
            {
              left: f.x,
              top: f.y,
              '--ox': `${f.ox ?? 0}px`,
              '--oy': `${f.oy ?? 0}px`,
            } as CSSProperties
          }
        >
          {f.isHeal ? `+${f.amount}` : f.amount > 0 ? `-${f.amount}` : '0'}
        </div>
      ))}

      {/* Destruction smoke clouds */}
      {smokes.map((s) => (
        <div key={s.id} className="destruction-smoke" style={{ left: s.x, top: s.y }}>
          {SMOKE_PUFFS.map((p, idx) => (
            <span
              key={idx}
              style={{
                ['--dx' as string]: p[0],
                ['--dy' as string]: p[1],
                ['--size' as string]: p[2],
                ['--delay' as string]: p[3],
              }}
            />
          ))}
        </div>
      ))}

      {/* Round Start Banner (synced with live round popup animation) */}
      {roundPopup != null && (
        <div id="round-popup" data-testid="round-popup" role="status" aria-live="polite">
          <div className="round-popup-box">Round {roundPopup}</div>
        </div>
      )}

      {/* REACT! Trigger Splash */}
      {reactSplash && (
        <div id="react-splash">
          {REACT_SPARKLES.map((spItem, idx) => (
            <span
              key={idx}
              className="react-sparkle"
              style={{
                ['--tx' as string]: spItem.tx,
                ['--ty' as string]: spItem.ty,
                ['--sz' as string]: spItem.sz,
                ['--col' as string]: spItem.col,
                ['--rot' as string]: spItem.rot,
                ['--delay' as string]: spItem.delay,
              }}
            >
              {spItem.glyph}
            </span>
          ))}
          <span className="react-word">REACT!</span>
        </div>
      )}

      {/* Beginning-of-replay 3D coin flip intro (not affected by speed slider) */}
      {coinFlipOpen && (
        <CoinFlipOverlay
          key={replay.gameId}
          first={replay.firstPlayer === 'pigs' ? 'P' : 'B'}
          mySide={perspectiveSide}
          speed={1}
          onDone={() => setCoinFlipOpen(false)}
        />
      )}
    </div>
  );
}
