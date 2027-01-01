import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { formatWardBadge, type PublicCard, type Side } from './game/cards';
import { isHandCondPlayActive, other, type GameEvent, type PlayerView, type UnitView } from './game/engine';
import {
  musicEngine,
  playBaseCheerSound,
  playBaseHitSound,
  playBubbleBreakSound,
  playCardDrawSound,
  playCardSelectSound,
  playEffectDestroySound,
  playImpactSound,
  playPiercingBaseImpact,
  playPiercingUnitImpact,
  playReactThunderSound,
  playRoundStartMelody,
  playShieldedHitSounds,
  playSigilPopSound,
  playStatBoostSound,
  playStatDebuffSound,
  playStunSound,
  playTrickSound,
  playUiError,
  playUiScreenIn,
  playUiScreenOut,
  playUiTabSelect,
  playUnitDestroyedSound,
  playUnitPopSound,
  preloadCoinFlipAudio,
} from './utils/audio';
import { isLowHpState } from './utils/audioManifest';
import { computeUnitStatChanges, type StatBounceMap } from './utils/statChanges';
import { computeBaseDmgOffset } from './utils/floatDmgOffset';
import {
  buildBoardInspectSequence,
  buildHandInspectSequence,
  resolveLiveInspectItem,
  type BoardInspectTarget,
  type InspectCardItem,
} from './utils/cardGlossary';
import { CardBack, FormattedDesc, FullCard, MiniCard } from './components/CardVisuals';
import { CardDesignerPage } from './components/CardDesignerPage';
import { COIN_BIRDS_IMG_SRC, COIN_PIGS_IMG_SRC, CoinFlipOverlay } from './components/CoinFlipOverlay';
import { CollectionPage } from './components/CollectionPage';
import { DraftView } from './components/DraftView';
import { HpTrackerPage } from './components/HpTrackerPage';
import { PackSimulatorPage } from './components/PackSimulatorPage';
import {
  MainMenu,
  type BotDifficulty,
  type MenuView,
  type PlayMode,
  type RejoinInfo,
  type SideChoice,
} from './components/MainMenu';
import { MulliganView, type MulliganOpeningPhase } from './components/MulliganView';
import { BoardView, type DisplayBoardState, type QuestFlashState, type TimerVisual } from './components/BoardView';
import { AudioSettingsModal, MatchMenuModal, useAnimSpeed } from './components/AudioControlsModal';
import { EndModal, PileInfoModal, WaitScreen, ZoomModal, type DiscardPickMode } from './components/Modals';
import { SpriteActionButton } from './components/SpriteActionButton';
import {
  AnchoredBoardPopup,
  AnchoredTrickOverlay,
  DeckPeekReorderOverlay,
  FocusedCardPopup,
  SplitCardChoiceOverlay,
  WardDiscardOverlay,
  type AnchoredTrickVisual,
} from './components/CardChoiceOverlays';
import { TutorialView } from './components/TutorialView';
import { scaleAnimMs } from './utils/animSpeed';
import {
  encodeDeckCode,
  getDeckFormat,
  getStarterSavedDecks,
  loadUserDecks,
  saveUserDecks,
  validateDeckList,
  type SavedDeck,
} from './game/deckUtils';
import { parseDraftTargetWins, toDeckList, type DraftPlayerView, type DraftTargetWins } from './game/draft';
import { ReplayView } from './components/ReplayView';
import { LoadReplayModal } from './components/ReplayShareModals';
import {
  defaultPerspectiveForReplay,
  extractReplayIdFromHash,
  fetchReplayFromServer,
} from './replay/replaySerialization';
import { getLastCompletedReplay, storeCompletedReplay } from './replay/replayStore';
import type { ReplayData } from './replay/replayTypes';
import { useFlipChildren } from './utils/useFlipChildren';
import { getActivePublicCards } from './data/v4PreviewOverrides';
import { getPreReleaseUpdates, subscribePreReleaseUpdates } from './utils/preRelease';

interface RoomMeta {
  opponentOnline: boolean;
  opponentName: string | null;
  rematch: { me: boolean; opp: boolean };
}

interface StateMsg {
  type: 'state';
  serverNow: number;
  events?: GameEvent[];
  mode?: PlayMode;
  targetWins?: DraftTargetWins;
  noTimer?: boolean;
  draftView?: DraftPlayerView | null;
  waiting: boolean;
  opponentOnline: boolean;
  opponentName: string | null;
  rematch?: { me: boolean; opp: boolean };
  view: PlayerView | null;
  replay?: ReplayData;
  _off?: number;
}

interface TrickOverlayItem {
  id: number;
  cardKey: string;
  x: number;
  y: number;
}

interface DrawFlyItem {
  id: number;
  uid: number;
  side: Side;
  isMe: boolean;
  isCompactHand?: boolean;
  reveal?: boolean;
  cardKey: string | null;
  fromX: number;
  fromY: number;
  dx: number;
  dy: number;
  width: number;
  height: number;
  startScale: number;
  durationMs: number;
}

interface DiscardFlyItem {
  id: number;
  side: Side;
  fromDeck: boolean;
  cardKey: string;
  fromX: number;
  fromY: number;
  dx: number;
  dy: number;
  width: number;
  height: number;
  durationMs: number;
}

interface RevealedDrawOverlay {
  id: number;
  cardKey: string;
  side: Side;
}

const DAILY_LIMIT_MSG = 'Daily server request limit reached — resets at Midnight UTC.';

function isDailyLimitHttpResponse(status: number, bodyText = ''): boolean {
  if (status === 429) return true;
  if (!bodyText) return false;
  return /\berror code:\s*1027\b|\b1027\b[\s\S]{0,80}(limit|worker|exceeded)|DAILY_LIMIT|free tier[\s\S]{0,40}limit|daily[\s\S]{0,40}limit|limit[\s\S]{0,40}exceeded|temporarily rate limited/i.test(
    bodyText
  );
}

async function isServerDailyLimitReached(): Promise<boolean> {
  try {
    const res = await fetch('/api/health', { cache: 'no-store' });
    if (res.ok) return false;
    const bodyText = await res.text().catch(() => '');
    return isDailyLimitHttpResponse(res.status, bodyText);
  } catch {
    return false;
  }
}

const PLAYABLE_EVENT_KINDS = new Set<GameEvent['k']>([
  'lane',
  'attack',
  'hit',
  'basehit',
  'baseHeal',
  'statChange',
  'unitMove',
  'destroy',
  'sigilCd',
  'sigilDestroy',
  'stun',
  'recall',
  'unitEnter',
  'sigilEnter',
  'trick',
  'draw',
  'discard',
  'roundStart',
  'questProgress',
  'bubblePop',
  'wardPaid',
  'handCost',
]);

interface RecallFlyItem {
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

interface FloatDmgItem {
  id: number;
  x: number;
  y: number;
  ox?: number;
  oy?: number;
  amount: number;
  isBase?: boolean;
  isHeal?: boolean;
}

interface SmokeItem {
  id: number;
  x: number;
  y: number;
}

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

const REACT_SPARKLES: { glyph: string; tx: string; ty: string; sz: string; col: string; rot: string; delay: string }[] = [
  { glyph: '✦', tx: '-132px', ty: '-58px', sz: '26px', col: '#fff59d', rot: '-140deg', delay: '0ms' },
  { glyph: '★', tx: '-92px', ty: '-92px', sz: '22px', col: '#ffd54f', rot: '160deg', delay: '25ms' },
  { glyph: '✧', tx: '-26px', ty: '-104px', sz: '24px', col: '#ffffff', rot: '-120deg', delay: '10ms' },
  { glyph: '★', tx: '48px', ty: '-96px', sz: '23px', col: '#ffca28', rot: '150deg', delay: '30ms' },
  { glyph: '✦', tx: '116px', ty: '-68px', sz: '27px', col: '#fff59d', rot: '170deg', delay: '0ms' },
  { glyph: '✧', tx: '148px', ty: '-6px', sz: '21px', col: '#80deea', rot: '-150deg', delay: '40ms' },
  { glyph: '★', tx: '124px', ty: '58px', sz: '25px', col: '#ffb74d', rot: '135deg', delay: '20ms' },
  { glyph: '✦', tx: '58px', ty: '92px', sz: '24px', col: '#ffffff', rot: '-160deg', delay: '35ms' },
  { glyph: '✧', tx: '-16px', ty: '98px', sz: '22px', col: '#fff176', rot: '145deg', delay: '15ms' },
  { glyph: '★', tx: '-88px', ty: '82px', sz: '25px', col: '#ffd54f', rot: '-130deg', delay: '25ms' },
  { glyph: '✦', tx: '-144px', ty: '24px', sz: '23px', col: '#80deea', rot: '165deg', delay: '35ms' },
  { glyph: '✧', tx: '-152px', ty: '-20px', sz: '20px', col: '#ffb74d', rot: '-145deg', delay: '10ms' },
];

const store = {
  get(k: string) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* ignore */
    }
  },
  del(k: string) {
    try {
      localStorage.removeItem(k);
    } catch {
      /* ignore */
    }
  },
};

const sstore = {
  get(k: string) {
    try {
      return sessionStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      sessionStorage.setItem(k, v);
    } catch {
      /* ignore */
    }
  },
  del(k: string) {
    try {
      sessionStorage.removeItem(k);
    } catch {
      /* ignore */
    }
  },
};

function rid() {
  if (typeof window !== 'undefined' && window.crypto?.randomUUID) {
    return window.crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  }
  return Math.random().toString(36).slice(2, 18);
}

function wsURL(path: string) {
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${path}`;
}

function forgetRoom() {
  store.del('abbp_room');
  sstore.del('abbp_room');
}

function getSavedRoom(): {
  code: string;
  side?: SideChoice;
  pid?: string;
  bot?: boolean;
  mode?: PlayMode;
  targetWins?: DraftTargetWins;
  noTimer?: boolean;
} | null {
  try {
    const raw = store.get('abbp_room') || sstore.get('abbp_room');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.code !== 'string') return null;
    const code = parsed.code.trim().toUpperCase();
    if (!code) return null;
    return { ...parsed, code };
  } catch {
    return null;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function snapshotBoardFromView(v: PlayerView): DisplayBoardState {
  const cp = (u: UnitView | null) => (u ? { ...u } : null);
  return {
    me: {
      lanes: v.me.lanes.map(cp),
      sigils: v.me.sigils.map((s) => (s ? { ...s } : null)),
      hp: v.me.hp,
      discard: [...v.me.discard],
    },
    opp: {
      lanes: v.opp.lanes.map(cp),
      sigils: v.opp.sigils.map((s) => (s ? { ...s } : null)),
      hp: v.opp.hp,
      discard: [...v.opp.discard],
    },
  };
}

const SLIDE_OUT_UNMOUNT_MS = 890;

function useSlidePanel(open: boolean): { mounted: boolean; visible: boolean } {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(open);

  useEffect(() => {
    let raf1 = 0;
    let raf2 = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    if (open) {
      setMounted(true);
      raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setVisible(true);
        });
      });
    } else {
      setVisible(false);
      timer = setTimeout(() => {
        setMounted(false);
      }, SLIDE_OUT_UNMOUNT_MS);
    }
    return () => {
      if (raf1) cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
      if (timer) clearTimeout(timer);
    };
  }, [open]);

  return { mounted, visible };
}

export default function App() {
  // Menu & Collection state
  const [screen, setScreen] = useState<'menu' | 'game' | 'tutorial' | 'replay'>('menu');
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const [menuView, setMenuView] = useState<MenuView>('home');
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [hpTrackerOpen, setHpTrackerOpen] = useState(false);
  const [cardDesignerOpen, setCardDesignerOpen] = useState(false);
  const [packSimulatorOpen, setPackSimulatorOpen] = useState(false);
  const collectionSlide = useSlidePanel(collectionOpen);
  const hpTrackerSlide = useSlidePanel(hpTrackerOpen);
  const cardDesignerSlide = useSlidePanel(cardDesignerOpen);
  const packSimulatorSlide = useSlidePanel(packSimulatorOpen);
  const [initialImportCode, setInitialImportCode] = useState<string | null>(null);
  const [tutorialLevel, setTutorialLevel] = useState<number | null>(null);
  const [playerName, setPlayerName] = useState<string>(() => store.get('abbp_name') || '');
  const [userDecks, setUserDecks] = useState<SavedDeck[]>(() => loadUserDecks());
  const [isV4Preview, setIsV4Preview] = useState<boolean>(() => getPreReleaseUpdates());
  const isV4PreviewRef = useRef(isV4Preview);
  isV4PreviewRef.current = isV4Preview;
  useEffect(() => {
    return subscribePreReleaseUpdates((enabled) => {
      setIsV4Preview(enabled);
    });
  }, []);
  const activeCards = useMemo(() => getActivePublicCards(isV4Preview), [isV4Preview]);
  const activeCardsRef = useRef(activeCards);
  activeCardsRef.current = activeCards;
  const [equippedDeckIds, setEquippedDeckIds] = useState<{ B: string; P: string }>(() => {
    const saved = loadUserDecks();
    const resolveForSide = (s: Side, rawId: string | null): string => {
      const fallback = s === 'B' ? 'starter_B' : 'starter_P';
      if (!rawId || rawId === fallback) return fallback;
      const found = saved.find((d) => d.id === rawId && d.side === s && getDeckFormat(d) === 'normal');
      return found ? found.id : fallback;
    };
    const legacyId = store.get('abbp_deck_id');
    const legacyDeck = legacyId ? saved.find((d) => d.id === legacyId) : undefined;
    const rawB = store.get('abbp_equipped_B') || (legacyDeck?.side === 'B' ? legacyDeck.id : null);
    const rawP = store.get('abbp_equipped_P') || (legacyDeck?.side === 'P' ? legacyDeck.id : null);
    return {
      B: resolveForSide('B', rawB),
      P: resolveForSide('P', rawP),
    };
  });
  const [equippedSingletonDeckIds, setEquippedSingletonDeckIds] = useState<{ B: string | null; P: string | null }>(
    () => {
      const saved = loadUserDecks();
      const initialPreview = getPreReleaseUpdates();
      const initialCards = getActivePublicCards(initialPreview);
      const resolveSingleton = (s: Side, rawId: string | null): string | null => {
        if (rawId) {
          const matched = saved.find((d) => d.id === rawId && d.side === s && getDeckFormat(d) === 'singleton');
          if (matched) return matched.id;
        }
        const validForSide = saved.filter(
          (d) =>
            d.side === s &&
            getDeckFormat(d) === 'singleton' &&
            validateDeckList(s, d.list, initialCards, 'singleton', { isV4Preview: initialPreview }).valid
        );
        return validForSide[0]?.id ?? null;
      };
      return {
        B: resolveSingleton('B', store.get('abbp_equipped_singleton_B')),
        P: resolveSingleton('P', store.get('abbp_equipped_singleton_P')),
      };
    }
  );
  const [sideChoice, setSideChoice] = useState<SideChoice>(() => {
    const savedChoice = store.get('abbp_menu_choice');
    if (savedChoice === 'B' || savedChoice === 'P' || savedChoice === 'any') return savedChoice;
    const legacyId = store.get('abbp_deck_id');
    if (legacyId === 'starter_B') return 'B';
    if (legacyId === 'starter_P') return 'P';
    if (legacyId && legacyId !== 'random') {
      const found = loadUserDecks().find((d) => d.id === legacyId);
      if (found) return found.side;
    }
    return 'any';
  });
  const [playMode, setPlayMode] = useState<PlayMode>(() => {
    const raw = store.get('abbp_play_mode');
    if (raw === 'draft') return 'draft';
    if (raw === 'singleton') return 'singleton';
    return 'standard';
  });
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('easy');
  const [draftTargetWins, setDraftTargetWins] = useState<DraftTargetWins>(() =>
    parseDraftTargetWins(store.get('abbp_draft_target_wins'), 3)
  );
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [menuStatus, setMenuStatus] = useState('');
  const [rejoinInfo, setRejoinInfo] = useState<RejoinInfo | null>(() => {
    const s = getSavedRoom();
    return s ? { code: s.code, mode: s.mode, targetWins: s.targetWins, bot: s.bot } : null;
  });
  const equippedDeckCodesRef = useRef<{ B: string | null; P: string | null }>({ B: null, P: null });
  const equippedSingletonDeckCodesRef = useRef<{ B: string | null; P: string | null }>({ B: null, P: null });

  // Game & Draft state
  const [cards, setCards] = useState<Record<string, PublicCard>>({});
  const [side, setSide] = useState<Side | null>(null);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [roomMode, setRoomMode] = useState<PlayMode>('standard');
  const [roomTargetWins, setRoomTargetWins] = useState<DraftTargetWins>(3);
  const [roomNoTimer, setRoomNoTimer] = useState(false);
  const [vsBot, setVsBot] = useState(false);
  const [draftView, setDraftView] = useState<DraftPlayerView | null>(null);
  const [draftSavedSig, setDraftSavedSig] = useState<string | null>(null);
  const [view, setView] = useState<PlayerView | null>(null);
  const [meta, setMeta] = useState<RoomMeta>({
    opponentOnline: false,
    opponentName: null,
    rematch: { me: false, opp: false },
  });
  const [selectedUid, setSelectedUid] = useState<number | null>(null);
  const [endDismissed, setEndDismissed] = useState(false);
  const [completedReplay, setCompletedReplay] = useState<ReplayData | null>(null);
  const [activeReplaySession, setActiveReplaySession] = useState<{
    replay: ReplayData;
    perspectiveSide: Side;
    musicSeed?: number;
    canReturnToGame?: boolean;
  } | null>(null);

  // Modals & UI overlays
  const [zoomSession, setZoomSession] = useState<{ items: InspectCardItem[]; index: number } | null>(null);
  const [pileModal, setPileModal] = useState<{ owner: 'me' | 'opp'; pile: 'discard' | 'deck' } | null>(null);
  const [matchMenuOpen, setMatchMenuOpen] = useState(false);
  const [audioModalOpen, setAudioModalOpen] = useState(false);
  const [loadReplayOpen, setLoadReplayOpen] = useState(false);
  const [editingDeckSide, setEditingDeckSide] = useState<Side | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [reactSplash, setReactSplash] = useState(false);
  const [roundPopup, setRoundPopup] = useState<number | null>(null);
  const roundPopupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [coinOverlay, setCoinOverlay] = useState<{ gameId: string; first: Side } | null>(null);
  const [openingPhase, setOpeningPhase] = useState<MulliganOpeningPhase>('done');
  const openingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [revealedDraw, setRevealedDraw] = useState<RevealedDrawOverlay | null>(null);
  const revealedDrawTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Animation states
  const [animating, setAnimating] = useState(false);
  const [displayBoardOverride, setDisplayBoardOverride] = useState<DisplayBoardState | null>(null);
  const [handCostOverrides, setHandCostOverrides] = useState<Record<number, number> | null>(null);
  const [inCombatAnimating, setInCombatAnimating] = useState(false);
  const [enteringUnits, setEnteringUnits] = useState<Set<string>>(() => new Set());
  const [enteringSigils, setEnteringSigils] = useState<Set<string>>(() => new Set());
  const [questFlashes, setQuestFlashes] = useState<Record<string, QuestFlashState>>({});
  const questFlashTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const questFlashSeqRef = useRef(0);
  const [wardFlashes, setWardFlashes] = useState<Record<string, number>>({});
  const wardFlashSeqRef = useRef(0);
  const [lethalWardConfirm, setLethalWardConfirm] = useState<{
    amount: number;
    label: string;
    onConfirm: () => void;
  } | null>(null);
  const [bouncedSigils, setBouncedSigils] = useState<Record<string, number>>({});
  const sigilBounceTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const sigilBounceSeqRef = useRef(0);
  const [lungingUnits, setLungingUnits] = useState<Record<string, string>>({});
  const [boostedStats, setBoostedStats] = useState<Record<string, { atk?: boolean; hp?: boolean }>>({});
  const boostTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [trickOverlays, setTrickOverlays] = useState<TrickOverlayItem[]>([]);
  const [drawFlies, setDrawFlies] = useState<DrawFlyItem[]>([]);
  const [discardFlies, setDiscardFlies] = useState<DiscardFlyItem[]>([]);
  const [recallFlies, setRecallFlies] = useState<RecallFlyItem[]>([]);
  const [hiddenDrawUids, setHiddenDrawUids] = useState<Set<number>>(() => new Set());
  const [hiddenOppDrawCount, setHiddenOppDrawCount] = useState(0);
  const [shrinkingTrick, setShrinkingTrick] = useState<AnchoredTrickVisual | null>(null);
  const shrinkTrickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [floatDamages, setFloatDamages] = useState<FloatDmgItem[]>([]);
  const baseDmgGroupIdRef = useRef(0);
  const baseDmgOffsetsRef = useRef<Record<string, { groupId: number; dx: number; dy: number }[]>>({});
  const [smokes, setSmokes] = useState<SmokeItem[]>([]);
  const inCombatMusicRef = useRef(false);
  const lastMusicPhaseRef = useRef<string | null>(null);
  const lastMusicRoundRef = useRef<{ gameId: string; round: number } | null>(null);
  const pausedRef = useRef(false);
  const pauseResolversRef = useRef<(() => void)[]>([]);
  const lastSentBotPauseRef = useRef(false);
  const animSpeed = useAnimSpeed();
  const animSpeedRef = useRef(animSpeed);
  animSpeedRef.current = animSpeed;

  // Timer visual tick state
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  // Refs for socket, queue, animation timings, long-press
  const wsRef = useRef<WebSocket | null>(null);
  const closingRef = useRef(false);
  const retryRef = useRef(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hbRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clockOffsetRef = useRef(0);
  const pidRef = useRef(rid());
  const roomRef = useRef<string | null>(null);
  const wantSideRef = useRef<SideChoice>('any');
  const vsBotRef = useRef(false);
  const roomModeRef = useRef<PlayMode>('standard');
  const roomTargetWinsRef = useRef<DraftTargetWins>(3);
  const roomNoTimerRef = useRef(false);
  const draftViewRef = useRef<DraftPlayerView | null>(null);
  const lastAutoPickToastRef = useRef<string | null>(null);
  const sideRef = useRef<Side | null>(null);
  const viewRef = useRef<PlayerView | null>(null);
  const cardsRef = useRef<Record<string, PublicCard>>({});
  const stateQueueRef = useRef<StateMsg[]>([]);
  const pumpingRef = useRef(false);
  const coinShownForGameRef = useRef<string | null>(null);
  const lastRoundMelodyRef = useRef<string | null>(null);
  const animTimingRef = useRef({
    LANE: 320,
    ATTACK: 850,
    HIT: 500,
    DESTROY: 500,
    STUN: 240,
    RECALL: 480,
    UNIT_ENTER: 380,
    SIGIL_ENTER: 380,
    SIGIL_CD: 520,
    TRICK: 680,
    DRAW: 1000,
    DRAW_SOR: 1250,
  });
  const fxIdRef = useRef(1);
  const lpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lpFiredRef = useRef(false);
  const lpDownAtRef = useRef(0);
  const unplayableErrTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync body state attribute for accessibility & testability
  useEffect(() => {
    if (screen === 'menu') {
      document.body.dataset.state = 'title';
    } else if (screen === 'tutorial') {
      document.body.dataset.state = 'tutorial';
    } else if (screen === 'replay') {
      document.body.dataset.state = 'replay';
    } else if (
      draftView &&
      (draftView.stage === 'initial_draft' ||
        draftView.stage === 'upgrade' ||
        (draftView.stage === 'series_over' && !view))
    ) {
      document.body.dataset.state = 'draft';
    } else if (view?.winner) {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [screen, view?.winner, draftView]);

  // Adaptive music state machine synchronized with current screen, side, match phase, round & HP
  useEffect(() => {
    if (screen === 'tutorial') {
      inCombatMusicRef.current = false;
      lastMusicPhaseRef.current = 'tutorial';
      return;
    }

    if (screen === 'replay') {
      inCombatMusicRef.current = false;
      lastMusicPhaseRef.current = 'replay';
      return;
    }

    if (screen === 'menu') {
      inCombatMusicRef.current = false;
      if (hpTrackerOpen) {
        lastMusicPhaseRef.current = 'hp_tracker';
        return;
      }
      if (collectionOpen && editingDeckSide) {
        lastMusicPhaseRef.current = `deckbuilder:${editingDeckSide}`;
        musicEngine.setMenuSideMusic(editingDeckSide);
      } else {
        lastMusicPhaseRef.current = 'main_menu';
        musicEngine.enterMainMenuMusic();
      }
      return;
    }

    const isDraftActive = !!(
      draftView &&
      side &&
      (draftView.stage === 'initial_draft' ||
        draftView.stage === 'upgrade' ||
        (draftView.stage === 'series_over' && !view))
    );
    if (isDraftActive && draftView) {
      inCombatMusicRef.current = false;
      lastMusicPhaseRef.current = `draft:${draftView.me.side}`;
      musicEngine.setMenuSideMusic(draftView.me.side, vsBot ? undefined : draftView.musicSeed);
      return;
    }

    if (!view || !side) {
      inCombatMusicRef.current = false;
      lastMusicPhaseRef.current = 'waiting';
      musicEngine.setSilent();
      return;
    }

    const syncedSeed = vsBot ? undefined : view.musicSeed;
    const lowHp = isLowHpState(view.me.hp, view.opp.hp);

    if (view.winner) {
      inCombatMusicRef.current = false;
      lastMusicPhaseRef.current = `over:${view.gameId}`;
      // Only rotate the Main Menu theme when a match actually completes (not concede)
      if (view.endReason !== 'concede') {
        musicEngine.markMatchCompletedForMenuRotation();
      }
      musicEngine.playGameOverMusic(view.gameId, view.winner, syncedSeed);
      return;
    }

    if (view.phase === 'mulligan') {
      inCombatMusicRef.current = false;
      lastMusicPhaseRef.current = 'mulligan';
      lastMusicRoundRef.current = { gameId: view.gameId, round: 0 };
      musicEngine.enterMulliganMusic(view.gameId, side, syncedSeed);
      return;
    }

    if (view.phase === 'react' && view.reactStarted) {
      inCombatMusicRef.current = false;
      // If applyStateNow already triggered the delayed React entry, keep its fade-in timer intact
      if (lastMusicPhaseRef.current !== 'react') {
        lastMusicPhaseRef.current = 'react';
        musicEngine.enterReactMusic(view.gameId, view.round, syncedSeed, view.reactCount);
      }
      return;
    }

    // While Combat animations are playing, playEvents owns Combat -> Next Round transitions
    if (inCombatMusicRef.current) {
      if (lowHp) {
        musicEngine.updateLowHpDuringMatch(view.gameId, view.round, true, syncedSeed);
      }
      return;
    }

    const prevPhase = lastMusicPhaseRef.current;
    const prevRoundRec = lastMusicRoundRef.current;
    const roundKey = `round:${view.gameId}:${view.round}`;

    if (prevPhase === 'react') {
      lastMusicPhaseRef.current = roundKey;
      lastMusicRoundRef.current = { gameId: view.gameId, round: view.round };
      musicEngine.enterRoundMusic(view.gameId, view.round, lowHp, 'react', syncedSeed);
      return;
    }

    if (prevPhase === 'mulligan') {
      lastMusicPhaseRef.current = roundKey;
      lastMusicRoundRef.current = { gameId: view.gameId, round: view.round };
      musicEngine.enterRoundMusic(view.gameId, view.round, lowHp, 'mulligan', syncedSeed);
      return;
    }

    if (prevPhase !== roundKey) {
      const sameGameNextRound =
        prevRoundRec && prevRoundRec.gameId === view.gameId && view.round > prevRoundRec.round && prevRoundRec.round > 0;
      lastMusicPhaseRef.current = roundKey;
      lastMusicRoundRef.current = { gameId: view.gameId, round: view.round };
      musicEngine.enterRoundMusic(view.gameId, view.round, lowHp, sameGameNextRound ? 'empty_combat' : 'direct', syncedSeed);
      return;
    }

    if (lowHp) {
      musicEngine.updateLowHpDuringMatch(view.gameId, view.round, true, syncedSeed);
    }
  }, [
    screen,
    collectionOpen,
    hpTrackerOpen,
    editingDeckSide,
    vsBot,
    draftView?.stage,
    draftView?.me.side,
    draftView?.musicSeed,
    side,
    view?.gameId,
    view?.musicSeed,
    view?.reactCount,
    view?.phase,
    view?.reactStarted,
    view?.round,
    view?.winner,
    view?.endReason,
    view?.me.hp,
    view?.opp.hp,
  ]);

  const inCombatNoPrompt = Boolean(
    inCombatAnimating || (view && !view.winner && view.phase === 'combat' && !view.pending)
  );
  const inCombat = Boolean(inCombatAnimating || (view && !view.winner && view.phase === 'combat'));

  // 100ms timer visual heartbeat — only active when an onscreen countdown timer is running
  const hasActiveTimer =
    screen === 'game' &&
    !roomNoTimer &&
    (Boolean(view?.timer && !view.winner && !inCombatNoPrompt) ||
      Boolean(draftView && !draftView.noTimer && draftView.me.deadlineAt != null) ||
      Boolean(draftView && !draftView.noTimer && draftView.stage === 'post_game' && draftView.postGameDeadlineAt != null));
  useEffect(() => {
    if (!hasActiveTimer) return;
    setNowTick(Date.now());
    const id = setInterval(() => setNowTick(Date.now()), 100);
    return () => clearInterval(id);
  }, [hasActiveTimer]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 2400);
  }, []);

  const sendMsg = useCallback((obj: unknown) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(obj));
    }
  }, []);

  const stopSocket = useCallback(() => {
    closingRef.current = true;
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    if (hbRef.current) clearInterval(hbRef.current);
    try {
      wsRef.current?.close(1000, 'bye');
    } catch {
      /* ignore */
    }
    wsRef.current = null;
  }, []);

  const startHeartbeat = useCallback(() => {
    if (hbRef.current) clearInterval(hbRef.current);
    hbRef.current = setInterval(() => sendMsg({ type: 'ping' }), 25000);
  }, [sendMsg]);

  const isSingleplayerPaused = !!(screen === 'game' && matchMenuOpen && vsBot && view && !view.winner);

  const waitWhilePaused = useCallback(async () => {
    while (pausedRef.current) {
      await new Promise<void>((resolve) => {
        pauseResolversRef.current.push(resolve);
      });
    }
  }, []);

  const spMs = useCallback((ms: number) => {
    return vsBotRef.current ? scaleAnimMs(ms, animSpeedRef.current) : ms;
  }, []);

  const waitPauseAware = useCallback(
    async (ms: number) => {
      let remaining = Math.max(0, vsBotRef.current ? scaleAnimMs(ms, animSpeedRef.current) : ms);
      while (remaining > 0) {
        if (pausedRef.current) {
          await waitWhilePaused();
          continue;
        }
        const chunk = Math.min(remaining, 60);
        const start = performance.now();
        await sleep(chunk);
        if (!pausedRef.current) {
          remaining -= Math.max(chunk, performance.now() - start);
        }
      }
      if (pausedRef.current) {
        await waitWhilePaused();
      }
    },
    [waitWhilePaused]
  );

  // Sync singleplayer pause state to client playback gate and server-side bot scheduler
  useEffect(() => {
    pausedRef.current = isSingleplayerPaused;
    if (!isSingleplayerPaused && pauseResolversRef.current.length > 0) {
      const resolvers = pauseResolversRef.current.splice(0, pauseResolversRef.current.length);
      for (const r of resolvers) r();
    }
    const shouldPauseBot = isSingleplayerPaused;
    if (shouldPauseBot !== lastSentBotPauseRef.current) {
      lastSentBotPauseRef.current = shouldPauseBot;
      if (vsBot && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        sendMsg({ type: 'pause', paused: shouldPauseBot });
      }
    }
  }, [isSingleplayerPaused, vsBot, sendMsg]);

  // Sync singleplayer animation speed to server-side bot thinking delays
  useEffect(() => {
    if (vsBot && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      sendMsg({ type: 'animSpeed', speed: animSpeed });
    }
  }, [animSpeed, vsBot, sendMsg]);

  const showMenu = useCallback(
    (msg = '') => {
      pausedRef.current = false;
      lastSentBotPauseRef.current = false;
      if (pauseResolversRef.current.length > 0) {
        const resolvers = pauseResolversRef.current.splice(0, pauseResolversRef.current.length);
        for (const r of resolvers) r();
      }
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        try {
          wsRef.current.send(JSON.stringify({ type: 'leave' }));
        } catch {
          /* ignore */
        }
      }
      stopSocket();
      viewRef.current = null;
      draftViewRef.current = null;
      sideRef.current = null;
      roomRef.current = null;
      roomNoTimerRef.current = false;
      stateQueueRef.current.length = 0;
      pumpingRef.current = false;
      setView(null);
      setDraftView(null);
      setDraftSavedSig(null);
      setSide(null);
      setRoomCode(null);
      setRoomNoTimer(false);
      setSelectedUid(null);
      setEndDismissed(false);
      setCompletedReplay(null);
      setActiveReplaySession(null);
      setDisplayBoardOverride(null);
      setAnimating(false);
      setInCombatAnimating(false);
      setZoomSession(null);
      setPileModal(null);
      setMatchMenuOpen(false);
      setLoadReplayOpen(false);
      if (openingTimerRef.current) {
        clearTimeout(openingTimerRef.current);
        openingTimerRef.current = null;
      }
      setOpeningPhase('done');
      setCoinOverlay(null);
      setRevealedDraw(null);
      if (revealedDrawTimerRef.current) {
        clearTimeout(revealedDrawTimerRef.current);
        revealedDrawTimerRef.current = null;
      }
      setDrawFlies([]);
      setDiscardFlies([]);
      setRecallFlies([]);
      inCombatMusicRef.current = false;
      lastMusicPhaseRef.current = null;
      lastMusicRoundRef.current = null;
      musicEngine.resetMatchSession();
      setSearching(false);
      setMenuStatus(msg);
      const saved = getSavedRoom();
      setRejoinInfo(
        saved
          ? { code: saved.code, mode: saved.mode, targetWins: saved.targetWins, bot: saved.bot }
          : null
      );
      setScreen('menu');
      history.replaceState(null, '', location.pathname);
    },
    [stopSocket]
  );

  // Trigger subtle VFX helpers (audio is dispatched synchronously by playEvents)
  const spawnFloatDmg = useCallback((el: Element | null, amount: number, isBase = false, isHeal = false) => {
    if (!el) return;
    const r = el.getBoundingClientRect();
    const id = fxIdRef.current++;
    const durationMs = spMs(1600);
    let ox = 0;
    let oy = 0;
    if (!isHeal) {
      const key = isBase
        ? el.id || 'base'
        : el.getAttribute('data-testid') || el.id || `${Math.round(r.left)}:${Math.round(r.top)}`;
      const groupId = baseDmgGroupIdRef.current;
      // Stagger simultaneous hits on the same base or unit slot (e.g., Knight intercepting Nest damage during TNTs)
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
      { id, x: r.left + r.width / 2, y: r.top + r.height / 2, ox, oy, amount, isBase, isHeal },
    ]);
    setTimeout(() => {
      setFloatDamages((prev) => prev.filter((item) => item.id !== id));
    }, durationMs);
  }, [spMs]);

  const spawnSmoke = useCallback((el: Element | null) => {
    if (!el) return;
    const r = el.getBoundingClientRect();
    const id = fxIdRef.current++;
    setSmokes((prev) => [...prev, { id, x: r.left + r.width / 2, y: r.top + r.height / 2 }]);
    setTimeout(() => {
      setSmokes((prev) => prev.filter((item) => item.id !== id));
    }, spMs(1050));
  }, [spMs]);

  const spawnRecallAnimation = useCallback(
    (recallEvents: GameEvent[], mySide: Side, targetHand: PlayerView['me']['hand'] = []) => {
      const handEl = document.getElementById('player-hand');
      const oppDeckEl = document.getElementById('opp-deck-slot');
      const lanesEl = document.getElementById('lanes-grid');
      const dur = spMs(animTimingRef.current.RECALL || 480);
      const sortedTargetHand = [...targetHand].sort(
        (a, b) => a.cost - b.cost || (cardsRef.current[a.key]?.name || '').localeCompare(cardsRef.current[b.key]?.name || '')
      );
      const totalOppRecalls = recallEvents.filter(
        (ev) => !ev.vanished && (ev.origOwner ?? ev.side) !== mySide
      ).length;
      let oppRecallIdx = 0;

      for (const ev of recallEvents) {
        if (!ev.side || !ev.lane || !ev.key) continue;
        const fromOwner: 'me' | 'opp' = ev.side === mySide ? 'me' : 'opp';
        const fromEl = document.getElementById(`slot-${fromOwner}-${ev.lane}`);
        if (!fromEl) continue;
        const fr = fromEl.getBoundingClientRect();
        const fromX = fr.left + fr.width / 2;
        const fromY = fr.top + fr.height / 2;
        const fromCardW = Math.max(66, fr.width * 0.94);

        const origSide: Side = ev.origOwner ?? ev.side;
        const toMe = origSide === mySide;
        let toX = fromX;
        let toY = toMe ? window.innerHeight - 72 : 46;
        let cardW = fromCardW;
        let cardH = Math.max(48, cardW * (2.5 / 3.5));

        if (ev.vanished) {
          if (toMe && handEl) {
            const hr = handEl.getBoundingClientRect();
            toX = hr.left + hr.width / 2;
            toY = hr.top + Math.min(hr.height * 0.45, 56);
          } else if (!toMe) {
            const refEl = oppDeckEl || lanesEl;
            if (refEl) {
              const or = refEl.getBoundingClientRect();
              toX = lanesEl ? lanesEl.getBoundingClientRect().left + lanesEl.getBoundingClientRect().width / 2 : or.left + or.width / 2;
              toY = Math.max(24, or.top - 12);
            }
          }
        } else if (toMe && handEl) {
          const domSlot = ev.uid != null ? document.getElementById(`hand-card-${ev.uid}`) : null;
          if (domSlot) {
            const cr = domSlot.getBoundingClientRect();
            if (cr.width > 0 && cr.height > 0) {
              cardW = cr.width;
              cardH = cr.height;
            }
            toX = cr.left + cr.width / 2;
            toY = cr.top + cr.height / 2;
          } else if (sortedTargetHand.length > 0) {
            const hr = handEl.getBoundingClientRect();
            const cols = sortedTargetHand.length > 8 ? 5 : 4;
            cardW = (hr.width - (cols - 1) * 6) / cols;
            cardH = cardW * (2.5 / 3.5);
            const handIndex = sortedTargetHand.findIndex((c) => c.uid === ev.uid);
            const slotIdx = handIndex >= 0 ? handIndex : Math.max(0, sortedTargetHand.length - 1);
            const col = slotIdx % cols;
            const row = Math.floor(slotIdx / cols);
            toX = hr.left + col * (cardW + 6) + cardW / 2;
            toY = hr.top + 8 + row * (cardH + 6) + cardH / 2;
          } else {
            const hr = handEl.getBoundingClientRect();
            toX = hr.left + hr.width / 2;
            toY = hr.top + Math.min(hr.height * 0.45, 56);
          }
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
          !ev.vanished && cardW > 0 && fromCardW > 0
            ? Math.max(0.65, Math.min(2.4, fromCardW / cardW))
            : 1;
        const id = fxIdRef.current++;

        setRecallFlies((prev) => [
          ...prev,
          {
            id,
            side: origSide,
            toMe,
            cardKey: ev.key!,
            vanished: !!ev.vanished,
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

        setTimeout(() => {
          setRecallFlies((prev) => prev.filter((r) => r.id !== id));
          if (!ev.vanished) {
            if (toMe && ev.uid != null) {
              setHiddenDrawUids((prev) => {
                const next = new Set(prev);
                next.delete(ev.uid!);
                return next;
              });
            } else if (!toMe) {
              setHiddenOppDrawCount((prev) => Math.max(0, prev - 1));
            }
          }
        }, dur + 12);
      }
    },
    [spMs]
  );

  const spawnTrickPopup = useCallback((cardKey: string, target: GameEvent['target'], mySide: Side) => {
    playTrickSound();
    let x = window.innerWidth / 2;
    let y = window.innerHeight * 0.42;

    if (target && target.kind === 'unit') {
      const owner = target.side === mySide ? 'me' : 'opp';
      const el = document.getElementById(`slot-${owner}-${target.lane}`);
      if (el) {
        const r = el.getBoundingClientRect();
        x = r.left + r.width / 2;
        y = Math.max(82, r.top - 10);
      }
    } else if (target && target.kind === 'base') {
      const owner = target.side === mySide ? 'me' : 'opp';
      const el = document.getElementById(owner === 'me' ? 'me-struct' : 'opp-struct');
      if (el) {
        const r = el.getBoundingClientRect();
        x = r.left + r.width / 2;
        y = Math.max(82, r.top + r.height * 0.35);
      }
    } else {
      // Non-targeting trick -> middle of the board
      const lanesEl = document.getElementById('lanes-grid');
      if (lanesEl) {
        const r = lanesEl.getBoundingClientRect();
        x = r.left + r.width / 2;
        y = r.top + r.height / 2;
      }
    }

    const id = fxIdRef.current++;
    setTrickOverlays((prev) => [...prev, { id, cardKey, x, y }]);
    setTimeout(() => {
      setTrickOverlays((prev) => prev.filter((t) => t.id !== id));
    }, spMs(700));
  }, [spMs]);

  const triggerRoundStartBanner = useCallback((roundNum: number, gameId: string) => {
    if (roundNum <= 0) return;
    const roundKey = `${gameId}:${roundNum}`;
    if (lastRoundMelodyRef.current === roundKey) return;
    lastRoundMelodyRef.current = roundKey;
    playRoundStartMelody();
    setRoundPopup(roundNum);
    if (roundPopupTimerRef.current) clearTimeout(roundPopupTimerRef.current);
    roundPopupTimerRef.current = setTimeout(() => setRoundPopup(null), spMs(1250));
  }, [spMs]);

  const spawnDrawAnimation = useCallback(
    (drawEvents: GameEvent[], targetHand: PlayerView['me']['hand'], mySide: Side) => {
      const myDeckEl = document.getElementById('me-deck-slot');
      const oppDeckEl = document.getElementById('opp-deck-slot');
      const handEl = document.getElementById('player-hand');
      const isSor = drawEvents.some((ev) => ev.sor);
      const myDur = spMs(isSor ? (animTimingRef.current.DRAW_SOR || 1250) : (animTimingRef.current.DRAW || 1000));
      const oppDur = spMs(isSor ? 720 : 640);
      const sortedTargetHand = [...targetHand].sort(
        (a, b) => a.cost - b.cost || (cardsRef.current[a.key]?.name || '').localeCompare(cardsRef.current[b.key]?.name || '')
      );

      const totalOppDraws = drawEvents.filter((ev) => ev.side !== mySide).length;
      let myDrawIdx = 0;
      let oppDrawIdx = 0;
      const playedSfxAtStagger = new Set<number>();

      drawEvents.forEach((ev) => {
        const isMe = ev.side === mySide;
        const srcOwner: 'me' | 'opp' = (ev.srcSide || ev.side) === mySide ? 'me' : 'opp';
        let srcEl: HTMLElement | null = null;
        if (ev.srcKind === 'unit' && ev.srcLane != null) {
          srcEl = document.getElementById(`slot-${srcOwner}-${ev.srcLane}`);
        } else if (ev.srcKind === 'sigil' && ev.srcSlot != null) {
          srcEl = document.getElementById(`sigil-${srcOwner}-${ev.srcSlot}`);
        } else if (ev.srcKind === 'discard') {
          srcEl = document.getElementById(`${srcOwner}-discard-slot`);
        }
        if (!srcEl) srcEl = isMe ? myDeckEl : oppDeckEl;
        if (!srcEl) return;
        const dr = srcEl.getBoundingClientRect();
        const fromX = dr.left + dr.width / 2;
        const fromY = dr.top + dr.height / 2;

        let toX = fromX;
        let toY = isMe ? fromY + 110 : fromY - 65;
        let cardW = Math.max(76, Math.min(dr.width * 1.15, 118));
        let cardH = cardW * (2.5 / 3.5);
        let sideIdx = 0;

        if (isMe && handEl) {
          sideIdx = myDrawIdx++;
          const domSlot = ev.uid != null ? document.getElementById(`hand-card-${ev.uid}`) : null;
          if (domSlot) {
            const cr = domSlot.getBoundingClientRect();
            cardW = cr.width;
            cardH = cr.height;
            toX = cr.left + cr.width / 2;
            toY = cr.top + cr.height / 2;
          } else {
            const hr = handEl.getBoundingClientRect();
            const cols = sortedTargetHand.length > 8 ? 5 : 4;
            cardW = (hr.width - (cols - 1) * 6) / cols;
            cardH = cardW * (2.5 / 3.5);
            const handIndex = sortedTargetHand.findIndex((c) => c.uid === ev.uid);
            const slotIdx = handIndex >= 0 ? handIndex : Math.max(0, sortedTargetHand.length - 1);
            const col = slotIdx % cols;
            const row = Math.floor(slotIdx / cols);
            toX = hr.left + col * (cardW + 6) + cardW / 2;
            toY = hr.top + 8 + row * (cardH + 6) + cardH / 2;
          }
        } else if (!isMe) {
          sideIdx = oppDrawIdx++;
          // Opponent draws enter from the left; land innermost new slot first so hiddenOppDrawCount decrements reveal the exact landed slot
          const myOppSlotIdx = Math.max(0, totalOppDraws - 1 - sideIdx);
          const oppCardEl =
            document.getElementById(`opp-hand-card-${myOppSlotIdx}`) ||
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

        const startScale = cardW > 0 && dr.width > 0 ? Math.max(0.55, Math.min(1.15, dr.width / cardW)) : 0.86;
        const isRevealedOpp = !isMe && !!ev.reveal && !!ev.key;
        const cardKey = isMe
          ? (targetHand.find((c) => c.uid === ev.uid)?.key ?? (ev.reveal && ev.key ? ev.key : null))
          : isRevealedOpp
            ? ev.key!
            : null;
        const id = fxIdRef.current++;
        const dur = isMe ? myDur : oppDur;
        const stagger = isSor ? 0 : sideIdx * spMs(isMe ? 250 : 150);
        const shouldPlaySfx = !playedSfxAtStagger.has(stagger);
        playedSfxAtStagger.add(stagger);

        const launch = () => {
          if (shouldPlaySfx) playCardDrawSound();
          setDrawFlies((prev) => [
            ...prev,
            {
              id,
              uid: ev.uid ?? 0,
              side: ev.side!,
              isMe,
              isCompactHand: !isMe,
              reveal: isRevealedOpp,
              cardKey,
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
          if (isRevealedOpp && cardKey) {
            const revealId = fxIdRef.current++;
            setRevealedDraw({ id: revealId, cardKey, side: ev.side! });
            if (revealedDrawTimerRef.current) clearTimeout(revealedDrawTimerRef.current);
            revealedDrawTimerRef.current = setTimeout(() => {
              setRevealedDraw((cur) => (cur?.id === revealId ? null : cur));
            }, spMs(2600));
          }
          setTimeout(() => {
            setDrawFlies((prev) => prev.filter((d) => d.id !== id));
            if (isMe && ev.uid != null) {
              setHiddenDrawUids((prev) => {
                const next = new Set(prev);
                next.delete(ev.uid!);
                return next;
              });
            } else if (!isMe) {
              setHiddenOppDrawCount((prev) => Math.max(0, prev - 1));
            }
          }, dur + 12);
        };

        if (stagger <= 0) launch();
        else setTimeout(launch, stagger);
      });
    },
    [spMs]
  );

  const handleCoinDone = useCallback(() => {
    setCoinOverlay(null);
    setOpeningPhase('done');
  }, []);

  const triggerStatBounce = useCallback((bounces: StatBounceMap) => {
    if (Object.keys(bounces).length === 0) return;
    setBoostedStats((prev) => ({ ...prev, ...bounces }));
    if (boostTimerRef.current) clearTimeout(boostTimerRef.current);
    boostTimerRef.current = setTimeout(() => setBoostedStats({}), spMs(600));
  }, [spMs]);

  const applyStateNow = useCallback(
    (
      m: StateMsg,
      playback?: { hitDmgByUid: ReadonlyMap<number, number>; playedBoard: DisplayBoardState }
    ) => {
      const prevV = viewRef.current;
      const prevDraft = draftViewRef.current;
      const nextV = m.waiting ? null : m.view;
      const nextDraft = m.draftView ?? null;
      clockOffsetRef.current = m._off ?? 0;

      if (m.mode) {
        roomModeRef.current = m.mode;
        setRoomMode(m.mode);
      }
      if (m.targetWins === 2 || m.targetWins === 3 || m.targetWins === 4 || m.targetWins === 5) {
        roomTargetWinsRef.current = m.targetWins;
        setRoomTargetWins(m.targetWins);
      }
      if (typeof m.noTimer === 'boolean') {
        roomNoTimerRef.current = m.noTimer;
        setRoomNoTimer(m.noTimer);
      }

      if (nextV && prevV && prevV.winner && !nextV.winner) {
        setEndDismissed(false);
        setSelectedUid(null);
        setCompletedReplay(null);
      }
      if (nextDraft && prevDraft && prevDraft.stage !== nextDraft.stage) {
        if (nextDraft.stage === 'upgrade' || nextDraft.stage === 'initial_draft') {
          setEndDismissed(false);
          setSelectedUid(null);
        }
      }

      // Notify on PvP draft timer auto-pick
      if (nextDraft?.me.lastAutoPicked && !vsBotRef.current) {
        const autoTag = `${nextDraft.upgradeRound}:${nextDraft.me.phase}:${nextDraft.me.pickNumber}:${nextDraft.me.lastAutoPicked}`;
        if (lastAutoPickToastRef.current !== autoTag) {
          lastAutoPickToastRef.current = autoTag;
          const autoKey = nextDraft.me.lastAutoPicked;
          const cardName = cardsRef.current[autoKey]?.name;
          if (cardName) {
            showToast(`Time up — auto-picked ${cardName}`);
          } else if (autoKey === 'cuts_auto' || autoKey.startsWith('cut')) {
            showToast('Time up — randomly cut 2 cards');
          } else {
            showToast('Time up — auto-selected starter package');
          }
        }
      }

      // Trigger beginning-of-game opening sequence once per fresh gameId during mulligan:
      // Phase 1 (Hearthstone 4-card deal) runs first, then Phases 2–5 (CoinFlipOverlay).
      if (nextV && nextV.phase === 'mulligan' && coinShownForGameRef.current !== nextV.gameId) {
        coinShownForGameRef.current = nextV.gameId;
        preloadCoinFlipAudio();
        if (typeof Image !== 'undefined') {
          const b = new Image();
          b.src = COIN_BIRDS_IMG_SRC;
          const p = new Image();
          p.src = COIN_PIGS_IMG_SRC;
        }
        if (openingTimerRef.current) {
          clearTimeout(openingTimerRef.current);
          openingTimerRef.current = null;
        }
        setCoinOverlay(null);
        setOpeningPhase('dealing');
        const targetGameId = nextV.gameId;
        const targetFirst = nextV.first;
        // 4 cards: index 3 starts at 450ms and flies 500ms -> 950ms + 150ms beat = 1100ms scaled
        const dealTotalMs = spMs(950) + spMs(150);
        openingTimerRef.current = setTimeout(() => {
          openingTimerRef.current = null;
          if (viewRef.current?.gameId !== targetGameId || viewRef.current?.phase !== 'mulligan') {
            setOpeningPhase('done');
            return;
          }
          setOpeningPhase('coin');
          setCoinOverlay({ gameId: targetGameId, first: targetFirst });
        }, dealTotalMs);
      } else if (nextV && nextV.phase !== 'mulligan' && openingTimerRef.current) {
        clearTimeout(openingTimerRef.current);
        openingTimerRef.current = null;
        setOpeningPhase('done');
      }

      // Notifications on state deltas (suppress audio/overlay bursts when backgrounded in Replay)
      if (prevV && nextV && nextV.phase !== 'mulligan' && screenRef.current === 'game') {
        if (nextV.round > 0 && nextV.round > prevV.round) {
          triggerRoundStartBanner(nextV.round, nextV.gameId);
        }
        if (!(prevV.phase === 'react' && prevV.reactStarted) && nextV.phase === 'react' && nextV.reactStarted) {
          lastMusicPhaseRef.current = 'react';
          const thunderMs = playReactThunderSound();
          setReactSplash(true);
          setTimeout(() => setReactSplash(false), spMs(1020));
          musicEngine.enterReactMusicDelayed(
            nextV.gameId,
            Math.max(980, thunderMs + 180),
            nextV.round,
            vsBotRef.current ? undefined : nextV.musicSeed,
            nextV.reactCount
          );
        }
        if (nextV.strikes.me > prevV.strikes.me) {
          showToast(`⚠ Inactivity strike ${nextV.strikes.me}/${nextV.strikes.max} — ${nextV.strikes.max} in a row kicks you`);
        } else if (nextV.strikes.opp > prevV.strikes.opp) {
          showToast(`Opponent ran out of time (strike ${nextV.strikes.opp}/${nextV.strikes.max})`);
        }
        if (prevV.phase !== 'mulligan') {
          let comparePrev = prevV;
          let remainingHitDmg: ReadonlyMap<number, number> | undefined = playback?.hitDmgByUid;
          if (playback?.playedBoard) {
            const prevEffectsByUid = new Map<number, UnitView['effects']>();
            for (const u of [...prevV.me.lanes, ...prevV.opp.lanes]) {
              if (u) prevEffectsByUid.set(u.uid, u.effects);
            }
            const withPrevEffects = (lanes: (UnitView | null)[]) =>
              lanes.map((u) =>
                u ? { ...u, effects: u.effects?.length ? u.effects : (prevEffectsByUid.get(u.uid) ?? []) } : null
              );
            comparePrev = {
              ...prevV,
              me: {
                ...prevV.me,
                hp: playback.playedBoard.me.hp,
                lanes: withPrevEffects(playback.playedBoard.me.lanes),
              },
              opp: {
                ...prevV.opp,
                hp: playback.playedBoard.opp.hp,
                lanes: withPrevEffects(playback.playedBoard.opp.lanes),
              },
            };
            // playedBoard already subtracted all played `hit` damage during playEvents
            remainingHitDmg = undefined;
          }
          const { bounces, playIncreaseSound, playDecreaseSound } = computeUnitStatChanges(
            comparePrev,
            nextV,
            remainingHitDmg
          );
          const meBaseGain = Math.max(0, nextV.me.hp - comparePrev.me.hp);
          const oppBaseGain = Math.max(0, nextV.opp.hp - comparePrev.opp.hp);
          const baseHealed = meBaseGain > 0 || oppBaseGain > 0;
          if (meBaseGain > 0) spawnFloatDmg(document.getElementById('me-struct'), meBaseGain, true, true);
          if (oppBaseGain > 0) spawnFloatDmg(document.getElementById('opp-struct'), oppBaseGain, true, true);
          if (playIncreaseSound || baseHealed) playStatBoostSound();
          if (playDecreaseSound) playStatDebuffSound();
          if (Object.keys(bounces).length > 0) {
            triggerStatBounce(bounces);
          }
        }
      }

      if (m.replay && nextV?.winner) {
        storeCompletedReplay(m.replay);
        setCompletedReplay(m.replay);
      }

      viewRef.current = nextV;
      draftViewRef.current = nextDraft;
      setView(nextV);
      setDraftView(nextDraft);
      setMeta({
        opponentOnline: m.opponentOnline,
        opponentName: m.opponentName,
        rematch: m.rematch || { me: false, opp: false },
      });
    },
    [showToast, spMs, spawnFloatDmg, triggerRoundStartBanner, triggerStatBounce]
  );

  const triggerQuestFlash = useCallback(
    (owner: 'me' | 'opp', slot: number, info: { text: string; costPlayed?: number; completed?: boolean }) => {
      const key = `${owner}:${slot}`;
      const id = ++questFlashSeqRef.current;
      const prevTimer = questFlashTimersRef.current.get(key);
      if (prevTimer) clearTimeout(prevTimer);
      setQuestFlashes((prev) => ({
        ...prev,
        [key]: { id, text: info.text, costPlayed: info.costPlayed, completed: info.completed },
      }));
      const timer = setTimeout(() => {
        questFlashTimersRef.current.delete(key);
        setQuestFlashes((prev) => {
          if (prev[key]?.id !== id) return prev;
          const next = { ...prev };
          delete next[key];
          return next;
        });
      }, spMs(2050));
      questFlashTimersRef.current.set(key, timer);
    },
    [spMs]
  );

  const triggerSigilBounce = useCallback(
    (keys: string[]) => {
      if (keys.length === 0) return;
      const updates: Record<string, number> = {};
      for (const key of keys) {
        const id = ++sigilBounceSeqRef.current;
        updates[key] = id;
        const prevTimer = sigilBounceTimersRef.current.get(key);
        if (prevTimer) clearTimeout(prevTimer);
        const timer = setTimeout(() => {
          sigilBounceTimersRef.current.delete(key);
          setBouncedSigils((prev) => {
            if (prev[key] !== id) return prev;
            const next = { ...prev };
            delete next[key];
            return next;
          });
        }, spMs(580));
        sigilBounceTimersRef.current.set(key, timer);
      }
      setBouncedSigils((prev) => ({ ...prev, ...updates }));
    },
    [spMs]
  );

  useEffect(() => {
    const timers = questFlashTimersRef.current;
    const sigTimers = sigilBounceTimersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
      sigTimers.forEach((t) => clearTimeout(t));
      sigTimers.clear();
    };
  }, []);

  const playEvents = useCallback(
    async (
      evs: GameEvent[],
      prevView: PlayerView,
      nextView: PlayerView
    ): Promise<{ hitDmgByUid: Map<number, number>; playedBoard: DisplayBoardState }> => {
      const hitDmgByUid = new Map<number, number>();
      const board = snapshotBoardFromView(prevView);
      const mySide = sideRef.current;
      if (!mySide) return { hitDmgByUid, playedBoard: board };
      const resetBaseDmgEventGroup = () => {
        baseDmgGroupIdRef.current += 1;
        baseDmgOffsetsRef.current = {};
      };
      resetBaseDmgEventGroup();
      const A = animTimingRef.current;
      const toOwner = (s: Side): 'me' | 'opp' => (s === mySide ? 'me' : 'opp');
      const slotEl = (owner: 'me' | 'opp', lane: number) => document.getElementById(`slot-${owner}-${lane}`);
      const structEl = (owner: 'me' | 'opp') => document.getElementById(owner === 'me' ? 'me-struct' : 'opp-struct');

      const ownPierceUids = new Set<number>();
      const ownShieldedUids = new Set<number>();
      const authoritativeUids = new Set<number>();
      const liveHandCosts: Record<number, number> = {};
      for (const h of prevView.me.hand) {
        liveHandCosts[h.uid] = h.cost;
      }
      const applyHandCostEvent = (ev: GameEvent) => {
        if (ev.k !== 'handCost' || ev.side !== mySide || !ev.handCosts) return;
        let changed = false;
        for (const [uidStr, nextCost] of Object.entries(ev.handCosts)) {
          const uid = Number(uidStr);
          if (liveHandCosts[uid] !== nextCost) {
            liveHandCosts[uid] = nextCost;
            changed = true;
          }
        }
        if (changed) {
          setHandCostOverrides({ ...liveHandCosts });
        }
      };
      const flushHandCosts = (list: GameEvent[]) => {
        while (list.length > 0) {
          applyHandCostEvent(list.shift()!);
        }
      };
      for (const owner of ['me', 'opp'] as const) {
        const realSide = owner === 'me' ? mySide : other(mySide);
        const sideView = owner === 'me' ? prevView.me : prevView.opp;
        const hadSharpBeaks = realSide === 'B' && sideView.sigils.some((s) => s && s.key === 'sharp_beaks');
        const hadMatilda = realSide === 'B' && sideView.lanes.some((u) => u && (u.copiedKey || u.key) === 'altruistic_matilda');
        sideView.lanes.forEach((u, idx) => {
          if (!u) return;
          const def = cardsRef.current[u.copiedKey || u.key];
          const innate = !!def?.traits.includes('piercing');
          const innateShielded = !!def?.traits.includes('shielded');
          const adjChemist =
            (idx > 0 && (sideView.lanes[idx - 1]?.copiedKey || sideView.lanes[idx - 1]?.key) === 'chemist_pig') ||
            (idx < 3 && (sideView.lanes[idx + 1]?.copiedKey || sideView.lanes[idx + 1]?.key) === 'chemist_pig');
          if (innate || (u.pierce && !adjChemist && !hadSharpBeaks)) {
            ownPierceUids.add(u.uid);
          }
          if (innateShielded || (u.shielded && !hadMatilda)) {
            ownShieldedUids.add(u.uid);
          }
        });
      }

      const recomputeBoardAuras = () => {
        for (const owner of ['me', 'opp'] as const) {
          const realSide = owner === 'me' ? mySide : other(mySide);
          const lanes = board[owner].lanes;
          const sigils = board[owner].sigils;
          const hasMatilda = realSide === 'B' && lanes.some((u) => u && (u.copiedKey || u.key) === 'altruistic_matilda');
          const hasSharpBeaks = realSide === 'B' && sigils.some((s) => s && s.key === 'sharp_beaks');
          lanes.forEach((u, idx) => {
            if (!u) return;
            const effK = u.copiedKey || u.key;
            u.hp = Math.max(0, u.hp);
            if (effK === 'dahila' || effK === 'dahlia' || effK === 'giant_muscle_pig') {
              u.atk = u.hp;
            } else {
              u.atk = Math.max(0, u.atk);
            }
            if (authoritativeUids.has(u.uid)) return;
            const def = cardsRef.current[effK];
            const adjChemist =
              (idx > 0 && (lanes[idx - 1]?.copiedKey || lanes[idx - 1]?.key) === 'chemist_pig') ||
              (idx < 3 && (lanes[idx + 1]?.copiedKey || lanes[idx + 1]?.key) === 'chemist_pig');
            u.shielded = !!def?.traits.includes('shielded') || ownShieldedUids.has(u.uid) || hasMatilda;
            u.pierce =
              !u.cantMultiTarget && (!!def?.traits.includes('piercing') || ownPierceUids.has(u.uid) || hasSharpBeaks || adjChemist);
          });
        }
      };

      const syncBoard = () => {
        recomputeBoardAuras();
        setDisplayBoardOverride({
          me: {
            lanes: board.me.lanes.map((u) => (u ? { ...u } : null)),
            sigils: board.me.sigils.map((s) => (s ? { ...s } : null)),
            hp: board.me.hp,
            discard: [...board.me.discard],
          },
          opp: {
            lanes: board.opp.lanes.map((u) => (u ? { ...u } : null)),
            sigils: board.opp.sigils.map((s) => (s ? { ...s } : null)),
            hp: board.opp.hp,
            discard: [...board.opp.discard],
          },
        });
      };

      setAnimating(true);
      const syncedSeed = vsBotRef.current ? undefined : prevView.musicSeed;
      const hasCombatLanes = evs.some((e) => e.k === 'lane');
      const hasRoundStart = evs.some((e) => e.k === 'roundStart');
      if (hasCombatLanes || prevView.phase === 'combat') {
        setInCombatAnimating(true);
      }
      if (hasCombatLanes) {
        inCombatMusicRef.current = true;
        musicEngine.enterCombatMusic(
          prevView.gameId,
          prevView.round,
          isLowHpState(board.me.hp, board.opp.hp),
          syncedSeed
        );
      }
      syncBoard();

      const checkBoardLowHp = () => {
        if (isLowHpState(board.me.hp, board.opp.hp)) {
          musicEngine.updateLowHpDuringMatch(prevView.gameId, prevView.round, true, syncedSeed);
        }
      };

      const cheerAfterBaseHits = async (baseEvents: GameEvent[], baseHitDurationMs: number): Promise<number> => {
        let nestDmg = 0;
        let castleDmg = 0;
        for (const bh of baseEvents) {
          const amt = bh.amount ?? 0;
          if (bh.side === 'B') nestDmg += amt;
          else if (bh.side === 'P') castleDmg += amt;
        }
        const cheerSides: Side[] = [];
        if (nestDmg >= 4) cheerSides.push('P'); // Pig cheer on Nest 4+ hit
        if (castleDmg >= 4) cheerSides.push('B'); // Bird cheer on Castle 4+ hit
        if (cheerSides.length === 0) return 0;

        // Strictly wait for Base hit / Base defeated (or Metal hit) to finish before playing cheer
        await waitPauseAware(Math.max(320, baseHitDurationMs));
        let cheerDur = 0;
        for (const cs of cheerSides) {
          const d = playBaseCheerSound(cs);
          if (d > cheerDur) cheerDur = d;
        }
        return cheerDur;
      };

      try {
        let i = 0;
        const consumeTrailingHandCosts = () => {
          while (i < evs.length && evs[i].k === 'handCost') {
            applyHandCostEvent(evs[i++]);
          }
        };
        while (i < evs.length) {
          await waitWhilePaused();
          const e = evs[i];

          if (e.k === 'handCost') {
            applyHandCostEvent(e);
            i++;
          } else if (e.k === 'unitEnter' && e.side && e.lane && e.key) {
            const o = toOwner(e.side);
            const finalSide = o === 'me' ? nextView.me : nextView.opp;
            const finalUnit = finalSide.lanes[e.lane - 1];
            const def = cardsRef.current[e.key];
            if (finalUnit) {
              const realSide = o === 'me' ? mySide : other(mySide);
              const fSharpBeaks = realSide === 'B' && finalSide.sigils.some((s) => s && s.key === 'sharp_beaks');
              const fMatilda = realSide === 'B' && finalSide.lanes.some((u) => u && (u.copiedKey || u.key) === 'altruistic_matilda');
              const fIdx = e.lane - 1;
              const fAdjChemist =
                (fIdx > 0 && finalSide.lanes[fIdx - 1]?.key === 'chemist_pig') ||
                (fIdx < 3 && finalSide.lanes[fIdx + 1]?.key === 'chemist_pig');
              if (finalUnit.pierce && !fAdjChemist && !fSharpBeaks) {
                ownPierceUids.add(finalUnit.uid);
              }
              if (finalUnit.shielded && !fMatilda) {
                ownShieldedUids.add(finalUnit.uid);
              }
            }
            if (e.atk != null || e.hp != null) {
              const entryUid = e.uid ?? 0;
              if (entryUid) authoritativeUids.add(entryUid);
              const entryWard = e.ward ?? def?.ward;
              board[o].lanes[e.lane - 1] = {
                uid: entryUid,
                key: e.key,
                atk: e.atk ?? def?.atk ?? 0,
                baseAtk: def?.atk ?? 0,
                hasAtk: e.hasAtk ?? finalUnit?.hasAtk ?? (def?.atk != null),
                hp: e.hp ?? def?.hp ?? 1,
                baseHp: def?.hp ?? 1,
                shielded: e.shielded ?? !!def?.traits.includes('shielded'),
                pierce: e.piercing ?? !!def?.traits.includes('piercing'),
                guard: e.guard ?? !!def?.traits.includes('guard'),
                repel: e.repel ?? !!def?.traits.includes('repel'),
                repelActive: e.repelActive ?? !!def?.traits.includes('repel'),
                bubble: e.bubble ?? !!def?.traits.includes('bubble'),
                lifesteal: e.lifesteal ?? !!def?.traits.includes('lifesteal'),
                ...(entryWard ? { ward: entryWard, wardLabel: formatWardBadge(entryWard) } : {}),
                stunned: !!e.stunned,
                token: !!e.token,
                effects: [],
              };
            } else {
              board[o].lanes[e.lane - 1] = finalUnit
                ? { ...finalUnit }
                : {
                    uid: e.uid ?? 0,
                    key: e.key,
                    atk: def?.atk ?? 0,
                    baseAtk: def?.atk ?? 0,
                    hasAtk: e.hasAtk ?? (def?.atk != null),
                    hp: def?.hp ?? 1,
                    baseHp: def?.hp ?? 1,
                    shielded: !!def?.traits.includes('shielded'),
                    pierce: !!def?.traits.includes('piercing'),
                    guard: !!def?.traits.includes('guard'),
                    repel: !!def?.traits.includes('repel'),
                    bubble: !!def?.traits.includes('bubble'),
                    lifesteal: !!def?.traits.includes('lifesteal'),
                    ...(def?.ward ? { ward: def.ward, wardLabel: formatWardBadge(def.ward) } : {}),
                    stunned: false,
                    token: !!e.token,
                    effects: [],
                  };
            }
            i++;
            consumeTrailingHandCosts();
            syncBoard();
            playUnitPopSound();
            const key = `${o}:${e.lane}`;
            setEnteringUnits((prev) => new Set(prev).add(key));
            setTimeout(() => {
              setEnteringUnits((prev) => {
                const n = new Set(prev);
                n.delete(key);
                return n;
              });
            }, spMs(A.UNIT_ENTER + 40));
            await waitPauseAware(A.UNIT_ENTER);
          } else if (e.k === 'sigilEnter' && e.side && e.slot != null && e.key) {
            const o = toOwner(e.side);
            const def = cardsRef.current[e.key];
            const sType = def?.sigilType || 'countdown';
            board[o].sigils[e.slot] = {
              key: e.key,
              sigilType: sType,
              cd: sType === 'charge' ? (def?.charges ?? 1) : (def?.countdown ?? 1),
            };
            i++;
            consumeTrailingHandCosts();
            syncBoard();
            playSigilPopSound();
            const key = `${o}:${e.slot}`;
            setEnteringSigils((prev) => new Set(prev).add(key));
            setTimeout(() => {
              setEnteringSigils((prev) => {
                const n = new Set(prev);
                n.delete(key);
                return n;
              });
            }, spMs(A.SIGIL_ENTER + 40));
            await waitPauseAware(A.SIGIL_ENTER);
          } else if (e.k === 'sigilCd') {
            const batch: GameEvent[] = [];
            while (i < evs.length && ((evs[i].k === 'sigilCd' && evs[i].fxGroup === e.fxGroup) || evs[i].k === 'handCost')) {
              if (evs[i].k === 'handCost') applyHandCostEvent(evs[i++]);
              else batch.push(evs[i++]);
            }
            const bouncedKeys: string[] = [];
            for (const sc of batch) {
              if (sc.side && sc.slot != null && sc.cd != null) {
                const o = toOwner(sc.side);
                const sig = board[o].sigils[sc.slot];
                if (sig) {
                  sig.cd = sc.cd;
                  bouncedKeys.push(`${o}:${sc.slot}`);
                }
              }
            }
            syncBoard();
            if (bouncedKeys.length > 0) triggerSigilBounce(bouncedKeys);
            const nextIsDestroy = i < evs.length && evs[i].k === 'sigilDestroy';
            await waitPauseAware(nextIsDestroy ? Math.max(600, A.SIGIL_CD || 520) : (A.SIGIL_CD || 520));
          } else if (e.k === 'sigilDestroy') {
            const batch: GameEvent[] = [];
            while (i < evs.length && ((evs[i].k === 'sigilDestroy' && evs[i].fxGroup === e.fxGroup) || evs[i].k === 'handCost')) {
              if (evs[i].k === 'handCost') applyHandCostEvent(evs[i++]);
              else batch.push(evs[i++]);
            }
            for (const sd of batch) {
              if (sd.side && sd.slot != null) {
                const o = toOwner(sd.side);
                const sig = board[o].sigils[sd.slot];
                const dKey = sd.key || sig?.key;
                if (dKey) board[o].discard.push(dKey);
                board[o].sigils[sd.slot] = null;
              }
            }
            syncBoard();
            const effectDur = playEffectDestroySound(batch.length);
            await waitPauseAware(inCombatMusicRef.current ? Math.max(A.DESTROY, effectDur) : Math.max(A.DESTROY, Math.min(720, effectDur)));
          } else if (e.k === 'questProgress' && e.side && e.slot != null) {
            const o = toOwner(e.side);
            triggerQuestFlash(o, e.slot, {
              text: `${e.progress ?? 0}/${e.goal ?? 0}`,
              costPlayed: e.costPlayed,
              completed: !!e.completed,
            });
            i++;
            if (e.completed) {
              await waitPauseAware(750);
              board[o].sigils[e.slot] = null;
              consumeTrailingHandCosts();
              syncBoard();
            } else {
              consumeTrailingHandCosts();
            }
          } else if (e.k === 'trick' && e.key) {
            i++;
            consumeTrailingHandCosts();
            spawnTrickPopup(e.key, e.target ?? null, mySide);
            await waitPauseAware(A.TRICK);
          } else if (e.k === 'roundStart') {
            resetBaseDmgEventGroup();
            // 1-second pause after combat resolves (and end-of-round sigils expire) before next round starts
            if (inCombatMusicRef.current) {
              await waitPauseAware(1000);
            }
            setInCombatAnimating(false);
            const nextRoundNum = e.round ?? nextView.round;
            const curLowHp = isLowHpState(board.me.hp, board.opp.hp);
            if (inCombatMusicRef.current) {
              inCombatMusicRef.current = false;
              lastMusicPhaseRef.current = `round:${nextView.gameId}:${nextRoundNum}`;
              lastMusicRoundRef.current = { gameId: nextView.gameId, round: nextRoundNum };
              musicEngine.enterRoundMusic(nextView.gameId, nextRoundNum, curLowHp, 'combat', vsBotRef.current ? undefined : nextView.musicSeed);
            } else if (prevView.phase === 'mulligan') {
              lastMusicPhaseRef.current = `round:${nextView.gameId}:${nextRoundNum}`;
              lastMusicRoundRef.current = { gameId: nextView.gameId, round: nextRoundNum };
              musicEngine.enterRoundMusic(nextView.gameId, nextRoundNum, curLowHp, 'mulligan', vsBotRef.current ? undefined : nextView.musicSeed);
            } else if (nextRoundNum > prevView.round) {
              // Empty-board combat skip: never started combat music
              lastMusicPhaseRef.current = `round:${nextView.gameId}:${nextRoundNum}`;
              lastMusicRoundRef.current = { gameId: nextView.gameId, round: nextRoundNum };
              musicEngine.enterRoundMusic(nextView.gameId, nextRoundNum, curLowHp, 'empty_combat', vsBotRef.current ? undefined : nextView.musicSeed);
            }

            triggerRoundStartBanner(nextRoundNum, nextView.gameId);
            // Reveal next round number and refilled eggs/snouts right as the round begins
            const cur = viewRef.current || prevView;
            const wasMulligan = cur.phase === 'mulligan';
            const roundView: PlayerView = {
              ...cur,
              phase: wasMulligan ? nextView.phase : cur.phase,
              round: nextRoundNum,
              eggs: nextView.eggs,
              maxEggs: nextView.maxEggs,
              opp: { ...cur.opp, eggs: nextView.opp.eggs },
            };
            i++;
            consumeTrailingHandCosts();
            viewRef.current = roundView;
            setView(roundView);
            if (wasMulligan) {
              await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
            }
          } else if (e.k === 'draw') {
            const isSor = !!e.sor;
            const drawGroup: GameEvent[] = [];
            while (i < evs.length && ((evs[i].k === 'draw' && !!evs[i].sor === isSor && evs[i].fxGroup === e.fxGroup) || evs[i].k === 'handCost')) {
              if (evs[i].k === 'handCost') applyHandCostEvent(evs[i++]);
              else drawGroup.push(evs[i++]);
            }
            if (isSor && nextView.round > 0) {
              triggerRoundStartBanner(nextView.round, nextView.gameId);
            }
            // Reserve the exact final sorted slot invisibly BEFORE updating hand state so no cards jump/snap back
            const newlyDrawnMyUids = drawGroup
              .filter((ev) => ev.side === mySide && ev.uid != null)
              .map((ev) => ev.uid!);
            const newlyDrawnOppCount = drawGroup.filter((ev) => ev.side !== mySide).length;
            if (newlyDrawnMyUids.length > 0) {
              setHiddenDrawUids((prev) => {
                const next = new Set(prev);
                for (const uid of newlyDrawnMyUids) next.add(uid);
                return next;
              });
            }
            if (newlyDrawnOppCount > 0) {
              setHiddenOppDrawCount((prev) => prev + newlyDrawnOppCount);
            }
            const cur = viewRef.current || prevView;
            let targetHand = nextView.me.hand;
            if (isSor || nextView.round === cur.round) {
              const updatedView: PlayerView = {
                ...cur,
                phase: cur.phase === 'mulligan' ? nextView.phase : cur.phase,
                round: isSor ? nextView.round : cur.round,
                eggs: isSor ? nextView.eggs : cur.eggs,
                maxEggs: isSor ? nextView.maxEggs : cur.maxEggs,
                me: { ...cur.me, hand: nextView.me.hand, deck: nextView.me.deck },
                opp: { ...cur.opp, handCount: nextView.opp.handCount, deck: nextView.opp.deck, eggs: isSor ? nextView.opp.eggs : cur.opp.eggs },
              };
              viewRef.current = updatedView;
              setView(updatedView);
            } else {
              // Mid-combat non-SOR draw (e.g. Leprechaun Pig dying before next round): add ONLY the drawn cards without bumping round/eggs!
              const drawnSet = new Set(newlyDrawnMyUids);
              const existingUids = new Set(cur.me.hand.map((h) => h.uid));
              const added = nextView.me.hand.filter((h) => drawnSet.has(h.uid) && !existingUids.has(h.uid));
              targetHand = [...cur.me.hand, ...added];
              const myDeckDrawCount = drawGroup.filter(
                (ev) => ev.side === mySide && (!ev.srcKind || ev.srcKind === 'deck')
              ).length;
              const oppDeckDrawCount = drawGroup.filter(
                (ev) => ev.side !== mySide && (!ev.srcKind || ev.srcKind === 'deck')
              ).length;
              const oppDrawCount = drawGroup.filter((ev) => ev.side !== mySide).length;
              const partialView: PlayerView = {
                ...cur,
                me: { ...cur.me, hand: targetHand, deck: Math.max(0, cur.me.deck - myDeckDrawCount) },
                opp: {
                  ...cur.opp,
                  handCount: cur.opp.handCount + oppDrawCount,
                  deck: Math.max(0, cur.opp.deck - oppDeckDrawCount),
                },
              };
              viewRef.current = partialView;
              setView(partialView);
            }
            await new Promise<void>((r) => requestAnimationFrame(() => r()));
            spawnDrawAnimation(drawGroup, targetHand, mySide);
            const myCount = drawGroup.filter((ev) => ev.side === mySide).length;
            const oppCount = drawGroup.filter((ev) => ev.side !== mySide).length;
            const myWait =
              myCount > 0 ? (isSor ? (A.DRAW_SOR || 1250) : (A.DRAW || 1000) + (myCount - 1) * 250) : 0;
            const oppWait =
              oppCount > 0 ? (isSor ? 720 : 640 + (oppCount - 1) * 150) : 0;
            const waitMs = Math.max(myWait, oppWait);
            if (waitMs > 0) await waitPauseAware(waitMs);
          } else if (e.k === 'discard') {
            const discGroup: GameEvent[] = [];
            while (i < evs.length && ((evs[i].k === 'discard' && evs[i].fxGroup === e.fxGroup) || evs[i].k === 'handCost')) {
              if (evs[i].k === 'handCost') applyHandCostEvent(evs[i++]);
              else discGroup.push(evs[i++]);
            }
            const animatedItems: {
              ev: GameEvent;
              fromDeck: boolean;
              owner: 'me' | 'opp';
              fromX: number;
              fromY: number;
              toX: number;
              toY: number;
              width: number;
              height: number;
              dur: number;
            }[] = [];

            const cur = viewRef.current || prevView;
            const removedHandUids = new Set<number>();
            let myDeckMilled = 0;
            let oppDeckMilled = 0;
            let oppHandDiscarded = 0;
            let immediateBoardChanged = false;

            for (const ev of discGroup) {
              if (!ev.side || !ev.key) continue;
              const isMe = ev.side === mySide;
              const owner = toOwner(ev.side);
              const fromDeck = ev.srcKind === 'deck';
              if (fromDeck) {
                if (isMe) myDeckMilled++;
                else oppDeckMilled++;
              } else if (isMe) {
                if (ev.uid != null) removedHandUids.add(ev.uid);
              } else {
                oppHandDiscarded++;
              }

              const destEl = document.getElementById(`${owner}-discard-slot`);
              const srcEl = fromDeck
                ? document.getElementById(`${owner}-deck-slot`)
                : isMe
                  ? (ev.uid != null ? document.getElementById(`hand-card-${ev.uid}`) : null) ||
                    document.getElementById('player-hand')
                  : document.getElementById('opp-hand-card-0') ||
                    document.getElementById('opp-hand-row');

              if (!destEl || !srcEl) {
                board[owner].discard.push(ev.key);
                immediateBoardChanged = true;
                continue;
              }

              const sr = srcEl.getBoundingClientRect();
              const dr = destEl.getBoundingClientRect();
              const flipsFaceUp = fromDeck || !isMe;
              const cardW = flipsFaceUp ? Math.max(72, Math.min(dr.width * 1.15, 112)) : Math.max(72, Math.min(sr.width, 118));
              const cardH = flipsFaceUp ? cardW * (2.5 / 3.5) : Math.max(54, Math.min(sr.height, cardW * (2.5 / 3.5)));
              animatedItems.push({
                ev,
                fromDeck: flipsFaceUp,
                owner,
                fromX: sr.left + sr.width / 2,
                fromY: sr.top + sr.height / 2,
                toX: dr.left + dr.width / 2,
                toY: dr.top + dr.height / 2,
                width: cardW,
                height: cardH,
                dur: spMs(fromDeck ? 560 : 420),
              });
            }

            if (removedHandUids.size > 0 || myDeckMilled > 0 || oppDeckMilled > 0 || oppHandDiscarded > 0) {
              const updatedView: PlayerView = {
                ...cur,
                me: {
                  ...cur.me,
                  hand: removedHandUids.size > 0 ? cur.me.hand.filter((c) => !removedHandUids.has(c.uid)) : cur.me.hand,
                  deck: Math.max(0, cur.me.deck - myDeckMilled),
                },
                opp: {
                  ...cur.opp,
                  handCount: Math.max(0, cur.opp.handCount - oppHandDiscarded),
                  deck: Math.max(0, cur.opp.deck - oppDeckMilled),
                },
              };
              viewRef.current = updatedView;
              setView(updatedView);
            }
            if (immediateBoardChanged) {
              syncBoard();
            }

            if (animatedItems.length > 0) {
              const staggerBase = 180;
              let maxRawEnd = 0;
              animatedItems.forEach((item, idx) => {
                const rawDur = item.fromDeck ? 560 : 420;
                const rawStart = idx * staggerBase;
                if (rawStart + rawDur > maxRawEnd) maxRawEnd = rawStart + rawDur;
                const stagger = spMs(rawStart);
                const flyId = fxIdRef.current++;
                setTimeout(() => {
                  if (item.fromDeck) playCardDrawSound();
                  setDiscardFlies((prev) => [
                    ...prev,
                    {
                      id: flyId,
                      side: item.ev.side!,
                      fromDeck: item.fromDeck,
                      cardKey: item.ev.key!,
                      fromX: item.fromX,
                      fromY: item.fromY,
                      dx: item.toX - item.fromX,
                      dy: item.toY - item.fromY,
                      width: item.width,
                      height: item.height,
                      durationMs: item.dur,
                    },
                  ]);
                  setTimeout(() => {
                    setDiscardFlies((prev) => prev.filter((x) => x.id !== flyId));
                    board[item.owner].discard.push(item.ev.key!);
                    syncBoard();
                  }, item.dur + 20);
                }, stagger);
              });
              await waitPauseAware(maxRawEnd + 40);
            }
          } else if (e.k === 'lane') {
            resetBaseDmgEventGroup();
            await waitPauseAware(A.LANE);
            i++;
          } else if (e.k === 'attack') {
            baseDmgGroupIdRef.current += 1;
            const group: GameEvent[] = [];
            const hits: GameEvent[] = [];
            const pendingAttackHandCosts: GameEvent[] = [];
            while (i < evs.length && ((evs[i].k === 'attack' && evs[i].fxGroup === e.fxGroup) || evs[i].k === 'handCost')) {
              if (evs[i].k === 'handCost') pendingAttackHandCosts.push(evs[i++]);
              else group.push(evs[i++]);
            }
            while (i < evs.length && (((evs[i].k === 'hit' || evs[i].k === 'basehit') && evs[i].fxGroup === e.fxGroup) || evs[i].k === 'handCost')) {
              if (evs[i].k === 'handCost') pendingAttackHandCosts.push(evs[i++]);
              else hits.push(evs[i++]);
            }

            const lungeMap: Record<string, string> = {};
            for (const a of group) {
              if (!a.side || !a.lane) continue;
              const o = toOwner(a.side);
              const cls =
                a.tgt === 'unit'
                  ? o === 'me'
                    ? 'headbutt-up'
                    : 'headbutt-down'
                  : o === 'me'
                    ? 'headbutt-castle'
                    : 'headbutt-nest';
              lungeMap[`${o}:${a.lane}`] = cls;
            }
            setLungingUnits(lungeMap);
            await waitPauseAware(150);

            const unitHits = hits.filter((h) => h.k === 'hit' && h.side && h.lane);
            const bubblePopUnitHits = unitHits.filter((h) => h.bubblePop);
            const piercingUnitHits = unitHits.filter((h) => h.piercing && !h.bubblePop);
            const piercingBaseHits = hits.filter((h) => h.k === 'basehit' && h.side && h.piercing);
            const normalBaseHits = hits.filter((h) => h.k === 'basehit' && h.side && !h.piercing);
            const shieldedNonPierceUnits = unitHits.filter((h) => h.shielded && !h.piercing && !h.bubblePop);
            const shieldedPierceUnits = unitHits.filter((h) => h.shielded && h.piercing && !h.bubblePop);
            const normalUnitHits = unitHits.filter((h) => !h.shielded && !h.piercing && !h.bubblePop);

            // 1. Immediate unit hit visuals + non-piercing base hit visuals
            for (const h of unitHits) {
              const o = toOwner(h.side!);
              if (h.bubblePop) {
                const u = board[o].lanes[h.lane! - 1];
                if (u) {
                  authoritativeUids.add(u.uid);
                  u.bubble = false;
                }
              }
              spawnFloatDmg(slotEl(o, h.lane!), h.amount ?? 0);
            }
            for (const bh of normalBaseHits) {
              const o = toOwner(bh.side!);
              spawnFloatDmg(structEl(o), bh.amount ?? 0, true);
              board[o].hp = Math.max(0, board[o].hp - (bh.amount ?? 0));
            }
            if (normalBaseHits.length > 0 || bubblePopUnitHits.length > 0) {
              if (normalBaseHits.length > 0 && piercingBaseHits.length === 0) {
                flushHandCosts(pendingAttackHandCosts);
              }
              syncBoard();
              if (normalBaseHits.length > 0) checkBoardLowHp();
            }

            // 2. Synced immediate attack audio (t = 0)
            let immediateSfxMs = 0;
            let normalBaseHitDurMs = 0;
            if (bubblePopUnitHits.length > 0) {
              immediateSfxMs = Math.max(immediateSfxMs, playBubbleBreakSound(bubblePopUnitHits.length));
            }
            const hasPiercingSequence = piercingUnitHits.length > 0 && piercingBaseHits.length > 0;
            if (hasPiercingSequence) {
              // Piercing replaces normal hit with Thorns Trigger; if unit is also Shielded, plays BOTH Thorns Trigger + Metal
              immediateSfxMs = Math.max(
                immediateSfxMs,
                playPiercingUnitImpact({
                  unitCount: piercingUnitHits.length,
                  shieldedUnitCount: shieldedPierceUnits.length,
                })
              );
            } else if (piercingUnitHits.length > 0) {
              if (shieldedPierceUnits.length > 0) {
                immediateSfxMs = Math.max(immediateSfxMs, playShieldedHitSounds(shieldedPierceUnits.length));
              }
              const nonShieldedPierce = piercingUnitHits.filter((h) => !h.shielded && (h.amount ?? 0) > 0);
              if (nonShieldedPierce.length > 0) {
                immediateSfxMs = Math.max(immediateSfxMs, playImpactSound(nonShieldedPierce.length));
              }
            }

            const shieldedNormalBase = normalBaseHits.filter((bh) => bh.shielded);
            const unshieldedNormalBase = normalBaseHits.filter((bh) => !bh.shielded);
            const totalImmediateShielded = shieldedNonPierceUnits.length + shieldedNormalBase.length;
            if (totalImmediateShielded > 0) {
              const sDur = playShieldedHitSounds(totalImmediateShielded);
              immediateSfxMs = Math.max(immediateSfxMs, sDur);
              if (shieldedNormalBase.length > 0) {
                normalBaseHitDurMs = Math.max(normalBaseHitDurMs, sDur);
                if (shieldedNormalBase.some((bh) => bh.lethal)) {
                  const defDur = playBaseHitSound({ lethal: true, count: shieldedNormalBase.length });
                  immediateSfxMs = Math.max(immediateSfxMs, defDur);
                  normalBaseHitDurMs = Math.max(normalBaseHitDurMs, defDur);
                }
              }
            }

            const audibleNormalUnits = normalUnitHits.filter((h) => (h.amount ?? 0) > 0);
            if (audibleNormalUnits.length > 0) {
              immediateSfxMs = Math.max(immediateSfxMs, playImpactSound(audibleNormalUnits.length));
            }
            if (unshieldedNormalBase.length > 0) {
              const baseLethal = unshieldedNormalBase.some((bh) => bh.lethal);
              const nonZeroBase = unshieldedNormalBase.filter((bh) => (bh.amount ?? 0) > 0).length;
              if (baseLethal || nonZeroBase > 0) {
                const bDur = playBaseHitSound({ lethal: baseLethal, count: Math.max(1, nonZeroBase) });
                immediateSfxMs = Math.max(immediateSfxMs, bDur);
                normalBaseHitDurMs = Math.max(normalBaseHitDurMs, bDur);
              }
            }

            // 3. Delayed 120ms Piercing carryover: Auracurse + Base hit/Metal + Nest/Castle -X animation & HP update together
            let elapsedAfterImpactMs = 0;
            let trailingSfxRemainingMs = immediateSfxMs;
            if (hasPiercingSequence) {
              await waitPauseAware(120);
              elapsedAfterImpactMs += 120;
              trailingSfxRemainingMs = Math.max(0, trailingSfxRemainingMs - 120);

              const pierceLethal = piercingBaseHits.some(
                (bh) => bh.lethal || (bh.side && board[toOwner(bh.side)].hp - (bh.amount ?? 0) <= 0)
              );
              const pierceBaseShielded = piercingBaseHits.some((bh) => bh.shielded);
              for (const bh of piercingBaseHits) {
                const o = toOwner(bh.side!);
                spawnFloatDmg(structEl(o), bh.amount ?? 0, true);
                board[o].hp = Math.max(0, board[o].hp - (bh.amount ?? 0));
              }
              flushHandCosts(pendingAttackHandCosts);
              syncBoard();
              checkBoardLowHp();

              const pierceHasAudibleBaseHit =
                pierceLethal || pierceBaseShielded || piercingBaseHits.some((bh) => (bh.amount ?? 0) > 0);
              const { auraDurationMs, baseHitDurationMs } = pierceHasAudibleBaseHit
                ? playPiercingBaseImpact({
                    lethal: pierceLethal,
                    shielded: pierceBaseShielded,
                    baseCount: piercingBaseHits.length,
                  })
                : { auraDurationMs: 0, baseHitDurationMs: 0 };
              trailingSfxRemainingMs = Math.max(trailingSfxRemainingMs, auraDurationMs, baseHitDurationMs);

              const cheerDur = await cheerAfterBaseHits(piercingBaseHits, baseHitDurationMs);
              if (cheerDur > 0) {
                const waited = Math.max(320, baseHitDurationMs);
                elapsedAfterImpactMs += waited;
                trailingSfxRemainingMs = Math.max(0, trailingSfxRemainingMs - waited, cheerDur);
              }
            } else if (normalBaseHits.length > 0) {
              const cheerDur = await cheerAfterBaseHits(normalBaseHits, normalBaseHitDurMs);
              if (cheerDur > 0) {
                const waited = Math.max(320, normalBaseHitDurMs);
                elapsedAfterImpactMs += waited;
                trailingSfxRemainingMs = Math.max(0, trailingSfxRemainingMs - waited, cheerDur);
              }
            }

            const baseAttackWait = Math.max(0, A.ATTACK - 150 - elapsedAfterImpactMs);
            // In combat, wait for both attack visuals AND active SFX in this lane to resolve before moving to next lane
            const fullAttackWait = inCombatMusicRef.current
              ? Math.max(baseAttackWait, trailingSfxRemainingMs)
              : baseAttackWait;
            const lungeResetDelay = Math.min(baseAttackWait, fullAttackWait);
            if (lungeResetDelay > 0) {
              await waitPauseAware(lungeResetDelay);
            }
            setLungingUnits({});
            const hitBounces: StatBounceMap = {};
            for (const h of unitHits) {
              if (!h.side || !h.lane) continue;
              const o = toOwner(h.side);
              const u = board[o].lanes[h.lane - 1];
              const dmg = h.amount ?? 0;
              if (u && dmg > 0) {
                hitDmgByUid.set(u.uid, (hitDmgByUid.get(u.uid) || 0) + dmg);
                u.hp = Math.max(0, u.hp - dmg);
                if (u.hp > 0) hitBounces[`${o}:${h.lane}`] = { hp: true };
              }
            }
            if (Object.keys(hitBounces).length > 0) triggerStatBounce(hitBounces);
            flushHandCosts(pendingAttackHandCosts);
            syncBoard();
            if (fullAttackWait > lungeResetDelay) {
              await waitPauseAware(fullAttackWait - lungeResetDelay);
            }
          } else if (e.k === 'hit' || e.k === 'basehit') {
            baseDmgGroupIdRef.current += 1;
            const batch: GameEvent[] = [];
            while (i < evs.length && (((evs[i].k === 'hit' || evs[i].k === 'basehit') && evs[i].fxGroup === e.fxGroup) || evs[i].k === 'handCost')) {
              if (evs[i].k === 'handCost') applyHandCostEvent(evs[i++]);
              else batch.push(evs[i++]);
            }
            const batchBounces: StatBounceMap = {};
            let normalUnitHitCount = 0;
            let shieldedCount = 0;
            let bubblePopCount = 0;
            const unshieldedBaseBatch: GameEvent[] = [];
            const shieldedBaseBatch: GameEvent[] = [];
            const allBaseBatch: GameEvent[] = [];

            for (const ev of batch) {
              if (!ev.side) continue;
              const o = toOwner(ev.side);
              if (ev.k === 'hit' && ev.lane) {
                const dmg = ev.amount ?? 0;
                spawnFloatDmg(slotEl(o, ev.lane), dmg);
                const u = board[o].lanes[ev.lane - 1];
                if (ev.bubblePop) {
                  bubblePopCount++;
                  if (u) {
                    authoritativeUids.add(u.uid);
                    u.bubble = false;
                  }
                } else if (ev.shielded) {
                  // Any Shielded target taking damage (attack, trick, or ability) plays Metal hit/damage
                  shieldedCount++;
                } else if (dmg > 0) {
                  normalUnitHitCount++;
                }
                if (u && dmg > 0) {
                  hitDmgByUid.set(u.uid, (hitDmgByUid.get(u.uid) || 0) + dmg);
                  u.hp = Math.max(0, u.hp - dmg);
                  if (u.hp > 0) batchBounces[`${o}:${ev.lane}`] = { hp: true };
                }
              } else if (ev.k === 'basehit') {
                spawnFloatDmg(structEl(o), ev.amount ?? 0, true);
                board[o].hp = Math.max(0, board[o].hp - (ev.amount ?? 0));
                allBaseBatch.push(ev);
                if (ev.shielded) {
                  shieldedCount++;
                  shieldedBaseBatch.push(ev);
                } else {
                  unshieldedBaseBatch.push(ev);
                }
              }
            }

            let maxSfxDur = 0;
            let baseHitDur = 0;
            if (bubblePopCount > 0) {
              maxSfxDur = Math.max(maxSfxDur, playBubbleBreakSound(bubblePopCount));
            }
            // Unified call guarantees 4 distinct Metal hit/damage sounds for e.g. Matilda + 2 birds + shielded Nest
            if (shieldedCount > 0) {
              const sDur = playShieldedHitSounds(shieldedCount);
              maxSfxDur = Math.max(maxSfxDur, sDur);
              if (shieldedBaseBatch.length > 0) {
                baseHitDur = Math.max(baseHitDur, sDur);
                if (shieldedBaseBatch.some((bh) => bh.lethal)) {
                  const defDur = playBaseHitSound({ lethal: true, count: shieldedBaseBatch.length });
                  maxSfxDur = Math.max(maxSfxDur, defDur);
                  baseHitDur = Math.max(baseHitDur, defDur);
                }
              }
            }
            if (normalUnitHitCount > 0) {
              maxSfxDur = Math.max(maxSfxDur, playImpactSound(normalUnitHitCount));
            }
            if (unshieldedBaseBatch.length > 0) {
              const lethal = unshieldedBaseBatch.some((bh) => bh.lethal);
              const nonZero = unshieldedBaseBatch.filter((bh) => (bh.amount ?? 0) > 0).length;
              if (lethal || nonZero > 0) {
                const bDur = playBaseHitSound({ lethal, count: Math.max(1, nonZero) });
                maxSfxDur = Math.max(maxSfxDur, bDur);
                baseHitDur = Math.max(baseHitDur, bDur);
              }
            }
            if (allBaseBatch.length > 0) {
              checkBoardLowHp();
            }
            if (Object.keys(batchBounces).length > 0) triggerStatBounce(batchBounces);
            syncBoard();

            let waitedForCheer = 0;
            let cheerRemaining = 0;
            if (allBaseBatch.length > 0) {
              const cheerDur = await cheerAfterBaseHits(allBaseBatch, baseHitDur);
              if (cheerDur > 0) {
                waitedForCheer = Math.max(320, baseHitDur);
                cheerRemaining = cheerDur;
              }
            }
            const visualRem = Math.max(0, A.HIT - waitedForCheer);
            const sfxRem = Math.max(0, maxSfxDur - waitedForCheer, cheerRemaining);
            await waitPauseAware(inCombatMusicRef.current ? Math.max(visualRem, sfxRem) : Math.max(visualRem, cheerRemaining > 0 ? Math.min(cheerRemaining, 900) : 0));
          } else if (e.k === 'destroy') {
            const batch: GameEvent[] = [];
            const pendingDestroyHandCosts: GameEvent[] = [];
            while (i < evs.length && ((evs[i].k === 'destroy' && evs[i].fxGroup === e.fxGroup) || evs[i].k === 'handCost')) {
              if (evs[i].k === 'handCost') pendingDestroyHandCosts.push(evs[i++]);
              else batch.push(evs[i++]);
            }
            const destroyedSides: Side[] = [];
            const effectCount = batch.filter((d) => d.byEffect).length;
            for (const d of batch) {
              if (d.side && d.lane) {
                destroyedSides.push(d.side);
              }
            }
            // Destroy effects (e.g. Hot chili) play Destroyed 1-3 FIRST, THEN Bird/Pig destroyed.
            // Normal HP <= 0 deaths play ONLY Bird/Pig destroyed (never Destroyed 1-3).
            if (effectCount > 0) {
              const effDur = playEffectDestroySound(effectCount);
              await waitPauseAware(Math.max(450, effDur));
            }
            for (const d of batch) {
              if (d.side && d.lane) {
                const o = toOwner(d.side);
                const dying = board[o].lanes[d.lane - 1];
                if (d.key && (!dying || !dying.token)) {
                  board[o].discard.push(d.key);
                }
                spawnSmoke(slotEl(o, d.lane));
                board[o].lanes[d.lane - 1] = null;
              }
            }
            const unitDestroyDur = playUnitDestroyedSound(destroyedSides);
            flushHandCosts(pendingDestroyHandCosts);
            syncBoard();
            await waitPauseAware(Math.max(A.DESTROY, unitDestroyDur));
          } else if (e.k === 'stun') {
            const batch: GameEvent[] = [];
            while (i < evs.length && ((evs[i].k === 'stun' && evs[i].fxGroup === e.fxGroup) || evs[i].k === 'handCost')) {
              if (evs[i].k === 'handCost') applyHandCostEvent(evs[i++]);
              else batch.push(evs[i++]);
            }
            for (const st of batch) {
              if (st.side && st.lane) {
                const o = toOwner(st.side);
                const u = board[o].lanes[st.lane - 1];
                if (u) u.stunned = true;
              }
            }
            const stunDur = playStunSound(batch.length);
            syncBoard();
            await waitPauseAware(inCombatMusicRef.current ? Math.max(A.STUN || 240, stunDur) : A.STUN || 240);
          } else if (e.k === 'recall') {
            const batch: GameEvent[] = [];
            while (i < evs.length && ((evs[i].k === 'recall' && evs[i].fxGroup === e.fxGroup) || evs[i].k === 'handCost')) {
              if (evs[i].k === 'handCost') applyHandCostEvent(evs[i++]);
              else batch.push(evs[i++]);
            }
            const recalledMyUids = batch
              .filter((rc) => !rc.vanished && (rc.origOwner ?? rc.side) === mySide && rc.uid != null)
              .map((rc) => rc.uid!);
            const recalledOppCount = batch.filter(
              (rc) => !rc.vanished && (rc.origOwner ?? rc.side) !== mySide
            ).length;
            if (recalledMyUids.length > 0) {
              setHiddenDrawUids((prev) => {
                const next = new Set(prev);
                for (const uid of recalledMyUids) next.add(uid);
                return next;
              });
            }
            if (recalledOppCount > 0) {
              setHiddenOppDrawCount((prev) => prev + recalledOppCount);
            }
            const cur = viewRef.current || prevView;
            let targetHand = cur.me.hand;
            if (recalledMyUids.length > 0 || recalledOppCount > 0) {
              const recalledSet = new Set(recalledMyUids);
              const existingUids = new Set(cur.me.hand.map((h) => h.uid));
              const added = nextView.me.hand.filter((h) => recalledSet.has(h.uid) && !existingUids.has(h.uid));
              targetHand = added.length > 0 ? [...cur.me.hand, ...added] : cur.me.hand;
              const partialView: PlayerView = {
                ...cur,
                me: { ...cur.me, hand: targetHand },
                opp: {
                  ...cur.opp,
                  handCount: cur.opp.handCount + recalledOppCount,
                },
              };
              viewRef.current = partialView;
              setView(partialView);
              await new Promise<void>((r) => requestAnimationFrame(() => r()));
            }
            spawnRecallAnimation(batch, mySide, targetHand);
            for (const rc of batch) {
              if (rc.side && rc.lane) {
                const o = toOwner(rc.side);
                board[o].lanes[rc.lane - 1] = null;
              }
            }
            syncBoard();
            await waitPauseAware(A.RECALL || 480);
          } else if (e.k === 'unitMove') {
            const batch: GameEvent[] = [];
            while (i < evs.length && ((evs[i].k === 'unitMove' && evs[i].fxGroup === e.fxGroup) || evs[i].k === 'handCost')) {
              if (evs[i].k === 'handCost') applyHandCostEvent(evs[i++]);
              else batch.push(evs[i++]);
            }
            for (const mv of batch) {
              if (!mv.side || !mv.lane) continue;
              const destOwner = toOwner(mv.side);
              let movedUnit: UnitView | null = null;
              if (mv.fromSide && mv.fromLane) {
                const srcOwner = toOwner(mv.fromSide);
                const candidate = board[srcOwner].lanes[mv.fromLane - 1];
                if (candidate && (mv.uid == null || candidate.uid === mv.uid)) {
                  movedUnit = candidate;
                  board[srcOwner].lanes[mv.fromLane - 1] = null;
                }
              }
              if (!movedUnit && mv.uid != null) {
                for (const ow of ['me', 'opp'] as const) {
                  const idx = board[ow].lanes.findIndex((u) => u && u.uid === mv.uid);
                  if (idx >= 0) {
                    movedUnit = board[ow].lanes[idx];
                    board[ow].lanes[idx] = null;
                    break;
                  }
                }
              }
              if (movedUnit) {
                board[destOwner].lanes[mv.lane - 1] = movedUnit;
              }
            }
            syncBoard();
            await waitPauseAware(180);
          } else if (e.k === 'statChange') {
            const batch: GameEvent[] = [];
            while (i < evs.length && ((evs[i].k === 'statChange' && evs[i].fxGroup === e.fxGroup) || evs[i].k === 'handCost')) {
              if (evs[i].k === 'handCost') applyHandCostEvent(evs[i++]);
              else batch.push(evs[i++]);
            }
            const batchBounces: StatBounceMap = {};
            let playUp = false;
            let playDown = false;
            for (const sc of batch) {
              if (!sc.side || !sc.lane) continue;
              const o = toOwner(sc.side);
              let u = board[o].lanes[sc.lane - 1];
              if ((!u || (sc.uid != null && u.uid !== sc.uid)) && sc.uid != null) {
                const foundIdx = board[o].lanes.findIndex((x) => x && x.uid === sc.uid);
                if (foundIdx >= 0) u = board[o].lanes[foundIdx];
              }
              if (!u) continue;
              authoritativeUids.add(u.uid);
              const nextAtk = sc.atk ?? u.atk;
              const nextHp = sc.hp ?? u.hp;
              const atkDiff = nextAtk !== u.atk;
              const hpDiff = nextHp !== u.hp;
              u.atk = nextAtk;
              u.hp = nextHp;
              if (sc.hasAtk != null) u.hasAtk = sc.hasAtk;
              if (sc.shielded != null) u.shielded = sc.shielded;
              if (sc.piercing != null) u.pierce = sc.piercing;
              if (sc.guard != null) u.guard = sc.guard;
              if (sc.repel != null) u.repel = sc.repel;
              if (sc.repelActive != null) u.repelActive = sc.repelActive;
              if (sc.bubble != null) u.bubble = sc.bubble;
              if (sc.lifesteal != null) u.lifesteal = sc.lifesteal;
              if (sc.ward !== undefined) {
                u.ward = sc.ward;
                u.wardLabel = sc.ward ? formatWardBadge(sc.ward) : undefined;
              }
              if (sc.stunned != null) u.stunned = sc.stunned;
              if (atkDiff || hpDiff) {
                const key = `${o}:${sc.lane}`;
                batchBounces[key] = {
                  atk: batchBounces[key]?.atk || atkDiff || undefined,
                  hp: batchBounces[key]?.hp || hpDiff || undefined,
                };
              }
              if (sc.isIncrease) playUp = true;
              if (sc.isDecrease) playDown = true;
            }
            syncBoard();
            if (Object.keys(batchBounces).length > 0) triggerStatBounce(batchBounces);
            if (playUp) playStatBoostSound();
            if (playDown) playStatDebuffSound();
            if ((playUp || playDown) && i < evs.length) {
              await waitPauseAware(evs[i].fxGroup !== e.fxGroup ? 380 : 260);
            }
          } else if (e.k === 'bubblePop' && e.side && e.lane) {
            const batch: GameEvent[] = [];
            while (i < evs.length && ((evs[i].k === 'bubblePop' && evs[i].fxGroup === e.fxGroup) || evs[i].k === 'handCost')) {
              if (evs[i].k === 'handCost') applyHandCostEvent(evs[i++]);
              else batch.push(evs[i++]);
            }
            for (const bp of batch) {
              if (!bp.side || !bp.lane) continue;
              const o = toOwner(bp.side);
              const u = board[o].lanes[bp.lane - 1];
              if (u) {
                authoritativeUids.add(u.uid);
                u.bubble = false;
              }
            }
            const sfxDur = playBubbleBreakSound(Math.max(1, batch.length));
            syncBoard();
            await waitPauseAware(Math.max(160, sfxDur));
          } else if (e.k === 'wardPaid') {
            i++;
            if (e.side && e.lane) {
              const o = toOwner(e.side);
              const flashKey = `${o}:${e.lane}`;
              const seq = ++wardFlashSeqRef.current;
              setWardFlashes((prev) => ({ ...prev, [flashKey]: seq }));
              setTimeout(() => {
                setWardFlashes((prev) => {
                  if (prev[flashKey] !== seq) return prev;
                  const next = { ...prev };
                  delete next[flashKey];
                  return next;
                });
              }, 540);
            }
            playStatBoostSound();
            await waitPauseAware(180);
          } else if (e.k === 'baseHeal') {
            const batch: GameEvent[] = [];
            while (i < evs.length && ((evs[i].k === 'baseHeal' && evs[i].fxGroup === e.fxGroup) || evs[i].k === 'handCost')) {
              if (evs[i].k === 'handCost') applyHandCostEvent(evs[i++]);
              else batch.push(evs[i++]);
            }
            for (const bh of batch) {
              if (!bh.side) continue;
              const o = toOwner(bh.side);
              const prevHp = board[o].hp;
              const nextHp = bh.hp ?? prevHp + (bh.amount ?? 0);
              const gain = bh.amount ?? Math.max(0, nextHp - prevHp);
              if (gain > 0) {
                spawnFloatDmg(structEl(o), gain, true, true);
              }
              board[o].hp = nextHp;
            }
            playStatBoostSound();
            syncBoard();
            if (i < evs.length) {
              await waitPauseAware(evs[i].fxGroup !== e.fxGroup ? 380 : 220);
            }
          } else {
            i++;
          }
        }
      } finally {
        if (inCombatMusicRef.current && (nextView.winner || (!hasRoundStart && !nextView.pending && nextView.round > prevView.round))) {
          inCombatMusicRef.current = false;
        }
        setLungingUnits({});
        setDisplayBoardOverride(null);
        setHandCostOverrides(null);
        setInCombatAnimating(false);
        setAnimating(false);
      }
      return { hitDmgByUid, playedBoard: board };
    },
    [
      spawnDrawAnimation,
      spawnFloatDmg,
      spawnRecallAnimation,
      spawnSmoke,
      spawnTrickPopup,
      triggerQuestFlash,
      triggerRoundStartBanner,
      triggerSigilBounce,
      triggerStatBounce,
      waitPauseAware,
      waitWhilePaused,
    ]
  );

  const pumpQueue = useCallback(async () => {
    if (pumpingRef.current) return;
    pumpingRef.current = true;
    while (stateQueueRef.current.length > 0) {
      await waitWhilePaused();
      const m = stateQueueRef.current.shift()!;
      const evs = (m.events || []).filter((e) => PLAYABLE_EVENT_KINDS.has(e.k));
      const currentV = viewRef.current;
      let playback: { hitDmgByUid: Map<number, number>; playedBoard: DisplayBoardState } | undefined;
      if (currentV && m.view && !m.waiting && evs.length > 0 && !document.hidden && screenRef.current === 'game' && m.view.phase !== 'mulligan') {
        try {
          playback = await playEvents(evs, currentV, m.view);
        } catch {
          /* never stall the game on an animation error */
        }
      }
      await waitWhilePaused();
      applyStateNow(m, playback);
    }
    pumpingRef.current = false;
  }, [applyStateNow, playEvents, waitWhilePaused]);

  const connectGame = useCallback(() => {
    stopSocket();
    closingRef.current = false;
    const code = roomRef.current;
    if (!code) return;
    const q = new URLSearchParams({
      pid: pidRef.current,
      name: playerName.trim().slice(0, 16),
      side: sideRef.current || wantSideRef.current,
    });
    if (vsBotRef.current) q.set('bot', '1');
    if (roomNoTimerRef.current) q.set('noTimer', '1');
    q.set('preview', isV4PreviewRef.current ? '1' : '0');
    if (roomModeRef.current === 'draft') {
      q.set('mode', 'draft');
      q.set('targetWins', String(roomTargetWinsRef.current));
    } else if (roomModeRef.current === 'singleton') {
      q.set('mode', 'singleton');
    }
    const targetSide = sideRef.current || wantSideRef.current;
    if (roomModeRef.current !== 'draft') {
      if (targetSide === 'B') {
        if (equippedDeckCodesRef.current.B) q.set('deck', equippedDeckCodesRef.current.B);
        if (equippedSingletonDeckCodesRef.current.B) q.set('sdeck', equippedSingletonDeckCodesRef.current.B);
      } else if (targetSide === 'P') {
        if (equippedDeckCodesRef.current.P) q.set('deck', equippedDeckCodesRef.current.P);
        if (equippedSingletonDeckCodesRef.current.P) q.set('sdeck', equippedSingletonDeckCodesRef.current.P);
      } else {
        if (equippedDeckCodesRef.current.B) q.set('deckB', equippedDeckCodesRef.current.B);
        if (equippedDeckCodesRef.current.P) q.set('deckP', equippedDeckCodesRef.current.P);
        if (equippedSingletonDeckCodesRef.current.B) q.set('sdeckB', equippedSingletonDeckCodesRef.current.B);
        if (equippedSingletonDeckCodesRef.current.P) q.set('sdeckP', equippedSingletonDeckCodesRef.current.P);
      }
    }
    let ws: WebSocket;
    try {
      ws = new WebSocket(wsURL(`/ws/game/${code}?${q.toString()}`));
    } catch {
      playUiError();
      showMenu('Could not reach the game server. Try again.');
      return;
    }
    wsRef.current = ws;
    let opened = false;

    ws.onopen = () => {
      opened = true;
      retryRef.current = 0;
      startHeartbeat();
    };
    ws.onmessage = (e) => {
      let m: Record<string, unknown>;
      try {
        m = JSON.parse(String(e.data));
      } catch {
        return;
      }
      if (m.type === 'hello') {
        const confirmedCode = String(m.code || roomRef.current || '').trim().toUpperCase();
        sideRef.current = m.side as Side;
        cardsRef.current = m.cards as Record<string, PublicCard>;
        roomRef.current = confirmedCode;
        const resolvedMode: PlayMode =
          m.mode === 'draft' ? 'draft' : m.mode === 'singleton' ? 'singleton' : 'standard';
        const resolvedTW: DraftTargetWins = parseDraftTargetWins(m.targetWins, 3);
        const resolvedNoTimer = !!m.noTimer;
        const resolvedBot = typeof m.vsBot === 'boolean' ? m.vsBot : vsBotRef.current;
        roomModeRef.current = resolvedMode;
        roomTargetWinsRef.current = resolvedTW;
        roomNoTimerRef.current = resolvedNoTimer;
        vsBotRef.current = resolvedBot;
        if (m.anim && typeof m.anim === 'object') {
          Object.assign(animTimingRef.current, m.anim);
        }
        setSide(m.side as Side);
        setCards(m.cards as Record<string, PublicCard>);
        setRoomCode(confirmedCode);
        setRoomMode(resolvedMode);
        setRoomTargetWins(resolvedTW);
        setRoomNoTimer(resolvedNoTimer);
        setVsBot(resolvedBot);
        if (!resolvedBot && confirmedCode) {
          history.replaceState(null, '', `?room=${confirmedCode}`);
        }
        // Persist confirmed seat + resolved mode/targetWins for Rejoin (handles joining private draft rooms by code)
        const rec = JSON.stringify({
          code: confirmedCode,
          side: m.side as Side,
          pid: pidRef.current,
          bot: resolvedBot,
          mode: resolvedMode,
          targetWins: resolvedTW,
          noTimer: resolvedNoTimer,
        });
        store.set('abbp_room', rec);
        sstore.set('abbp_room', rec);
        setRejoinInfo({
          code: confirmedCode,
          mode: resolvedMode,
          targetWins: resolvedTW,
          bot: resolvedBot,
        });
        if (resolvedBot && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'animSpeed', speed: animSpeedRef.current }));
        }
        return;
      }
      if (m.type === 'pong') return;
      if (m.type === 'error') {
        playUiError();
        if (m.fatal) {
          const saved = getSavedRoom();
          if (saved && saved.code === roomRef.current && saved.pid === pidRef.current) {
            forgetRoom();
          }
          const msg = String(m.msg || 'Room error.');
          showMenu(msg);
          if (m.code === 'preview_mismatch') showToast(msg);
          return;
        }
        showToast(String(m.msg || 'Action rejected.'));
        return;
      }
      if (m.type === 'state') {
        const sm = m as unknown as StateMsg;
        sm._off = (sm.serverNow || Date.now()) - Date.now();
        stateQueueRef.current.push(sm);
        void pumpQueue();
      }
    };
    ws.onclose = () => {
      if (closingRef.current) return;
      if (!opened && retryRef.current === 0) {
        playUiError();
        void isServerDailyLimitReached().then((limited) => {
          if (limited && !closingRef.current) {
            stopSocket();
            showMenu(DAILY_LIMIT_MSG);
            showToast(DAILY_LIMIT_MSG);
          }
        });
      }
      if (retryRef.current++ < 25) {
        retryTimerRef.current = setTimeout(connectGame, Math.min(800 * retryRef.current, 5000));
      } else {
        playUiError();
        showMenu('Connection lost. Use "Rejoin" to return.');
      }
    };
  }, [playerName, pumpQueue, showMenu, showToast, startHeartbeat, stopSocket]);

  const enterRoom = useCallback(
    (
      code: string,
      want: SideChoice,
      options?: { resumePid?: string; vsBot?: boolean; mode?: PlayMode; targetWins?: DraftTargetWins; noTimer?: boolean }
    ) => {
      const normalizedCode = code.trim().toUpperCase();
      const saved = getSavedRoom();
      const matchedSaved =
        saved && saved.code === normalizedCode && saved.pid ? saved : null;
      const nextPid = options?.resumePid || matchedSaved?.pid || rid();
      const rawMode = options?.mode ?? matchedSaved?.mode;
      const nextMode: PlayMode =
        rawMode === 'draft' ? 'draft' : rawMode === 'singleton' ? 'singleton' : 'standard';
      const nextTW: DraftTargetWins = parseDraftTargetWins(
        options?.targetWins ?? matchedSaved?.targetWins,
        3
      );
      const nextNoTimer = options?.noTimer ?? !!matchedSaved?.noTimer;
      const nextBot = options?.vsBot ?? !!matchedSaved?.bot;
      const nextWant: SideChoice =
        want && want !== 'any' ? want : matchedSaved?.side || 'any';
      pidRef.current = nextPid;
      roomRef.current = normalizedCode;
      wantSideRef.current = nextWant;
      vsBotRef.current = nextBot;
      roomModeRef.current = nextMode;
      roomTargetWinsRef.current = nextTW;
      roomNoTimerRef.current = nextNoTimer;
      sideRef.current = null;
      viewRef.current = null;
      draftViewRef.current = null;
      lastAutoPickToastRef.current = null;
      retryRef.current = 0;
      coinShownForGameRef.current = null;
      if (openingTimerRef.current) {
        clearTimeout(openingTimerRef.current);
        openingTimerRef.current = null;
      }
      setOpeningPhase('done');
      setCoinOverlay(null);
      stateQueueRef.current.length = 0;

      // Persist abbp_room and update URL only after the server confirms admission in 'hello'
      // so entering a full or invalid room never overwrites an active saved seat.
      setRoomCode(normalizedCode);
      setRoomMode(nextMode);
      setRoomTargetWins(nextTW);
      setRoomNoTimer(nextNoTimer);
      setVsBot(nextBot);
      setSide(null);
      setView(null);
      setDraftView(null);
      setDraftSavedSig(null);
      setSelectedUid(null);
      setEndDismissed(false);
      setCompletedReplay(null);
      setActiveReplaySession(null);
      setScreen('game');
      connectGame();
    },
    [connectGame]
  );

  const checkNormalDeckReady = useCallback(
    (choice: SideChoice): string | null => {
      const sides: Side[] = choice === 'B' ? ['B'] : choice === 'P' ? ['P'] : ['B', 'P'];
      const allDecks = [...getStarterSavedDecks(), ...userDecks];
      for (const s of sides) {
        const found = allDecks.find(
          (d) => d.id === equippedDeckIds[s] && d.side === s && getDeckFormat(d) === 'normal'
        );
        if (!found || found.builtIn) continue;
        const v = validateDeckList(s, found.list, activeCards, 'normal', { isV4Preview });
        if (!v.valid) {
          if (v.removedCards && v.removedCards.length > 0) {
            return `"${found.name}" contains card(s) removed in Version 4 Pre-Release. Swap them out in Collection before starting a match.`;
          }
          if (v.previewOnlyCards && v.previewOnlyCards.length > 0) {
            return `"${found.name}" contains Pre-Release only card(s). Swap them out or turn on Version 4 Pre-Release in Announcements.`;
          }
          return `"${found.name}" is invalid for this ruleset. Update it in Collection first.`;
        }
      }
      return null;
    },
    [activeCards, equippedDeckIds, isV4Preview, userDecks]
  );

  const checkSingletonDeckReady = useCallback(
    (choice: SideChoice): string | null => {
      const sides: Side[] = choice === 'B' ? ['B'] : choice === 'P' ? ['P'] : ['B', 'P'];
      for (const s of sides) {
        const eqId = equippedSingletonDeckIds[s];
        if (eqId) {
          const found = userDecks.find((d) => d.id === eqId && d.side === s && getDeckFormat(d) === 'singleton');
          if (found) {
            const v = validateDeckList(s, found.list, activeCards, 'singleton', { isV4Preview });
            if (!v.valid) {
              if (v.removedCards && v.removedCards.length > 0) {
                return `"${found.name}" contains card(s) removed in Version 4 Pre-Release. Swap them out in Collection before starting a match.`;
              }
              if (v.previewOnlyCards && v.previewOnlyCards.length > 0) {
                return `"${found.name}" contains Pre-Release only card(s). Swap them out or turn on Version 4 Pre-Release in Announcements.`;
              }
            }
          }
        }
      }
      const hasB = !!equippedSingletonDeckCodesRef.current.B;
      const hasP = !!equippedSingletonDeckCodesRef.current.P;
      if (choice === 'B' && !hasB) {
        return 'Build a valid Singleton Bird deck (29–30 cards, max 1 copy each) in Collection first.';
      }
      if (choice === 'P' && !hasP) {
        return 'Build a valid Singleton Pig deck (29–30 cards, max 1 copy each) in Collection first.';
      }
      if (choice === 'any' && (!hasB || !hasP)) {
        return 'Build valid Singleton Bird and Pig decks in Collection to queue as Random, or select a specific side.';
      }
      return null;
    },
    [activeCards, equippedSingletonDeckIds, isV4Preview, userDecks]
  );

  // Menu actions
  const handleQuickMatch = useCallback(() => {
    const cleanName = playerName.trim().slice(0, 16);
    if (!cleanName) {
      playUiError();
      setMenuStatus('Please enter a name (1–16 characters) to play PvP.');
      return;
    }
    if (playMode === 'singleton') {
      const err = checkSingletonDeckReady(sideChoice);
      if (err) {
        playUiError();
        setMenuStatus(err);
        showToast(err);
        return;
      }
    } else if (playMode === 'standard') {
      const err = checkNormalDeckReady(sideChoice);
      if (err) {
        playUiError();
        setMenuStatus(err);
        showToast(err);
        return;
      }
    }
    store.set('abbp_name', cleanName);
    stopSocket();
    closingRef.current = false;
    setSearching(true);
    const modeLabel =
      playMode === 'draft'
        ? `Draft (First to ${draftTargetWins})`
        : playMode === 'singleton'
          ? 'Singleton'
          : 'Standard';
    setMenuStatus(`Searching ${modeLabel} for an opponent…`);
    let ws: WebSocket;
    try {
      ws = new WebSocket(wsURL('/ws/queue'));
    } catch {
      playUiError();
      setSearching(false);
      setMenuStatus('Could not reach matchmaking server. Try again.');
      return;
    }
    wsRef.current = ws;
    const qpid = rid();
    const label: Record<SideChoice, string> = { B: 'Birds', P: 'Pigs', any: 'Random' };
    let queueOpened = false;
    ws.onopen = () => {
      queueOpened = true;
      sendMsg({
        type: 'join',
        pid: qpid,
        name: cleanName,
        side: sideChoice,
        mode: playMode,
        targetWins: playMode === 'draft' ? draftTargetWins : undefined,
        isV4Preview: isV4PreviewRef.current,
      });
      startHeartbeat();
    };
    ws.onmessage = (e) => {
      let m: Record<string, unknown>;
      try {
        m = JSON.parse(String(e.data));
      } catch {
        return;
      }
      if (m.type === 'error') {
        playUiError();
        setSearching(false);
        setMenuStatus(String(m.msg || 'Matchmaking error. Try again.'));
        return;
      }
      if (m.type === 'queued') {
        const others = (m.others as SideChoice[]) || [];
        setMenuStatus(
          others.length
            ? `Searching ${modeLabel} as ${label[sideChoice]}… ${others.length} other player${others.length > 1 ? 's are' : ' is'} waiting as ${[...new Set(others.map((o) => label[o]))].join(' / ')}. Pick the opposite side or Random to match.`
            : `Searching ${modeLabel} as ${label[sideChoice]}… waiting for an opponent.`
        );
      }
      if (m.type === 'matched') {
        stopSocket();
        setSearching(false);
        enterRoom(String(m.code), m.side as Side, {
          mode: m.mode === 'draft' ? 'draft' : m.mode === 'singleton' ? 'singleton' : 'standard',
          targetWins: parseDraftTargetWins(m.targetWins, 3),
        });
      }
    };
    ws.onerror = () => {
      if (!closingRef.current) {
        playUiError();
      }
    };
    ws.onclose = () => {
      if (!closingRef.current) {
        playUiError();
        setSearching(false);
        if (!queueOpened) {
          void isServerDailyLimitReached().then((limited) => {
            if (limited) {
              setMenuStatus(DAILY_LIMIT_MSG);
              showToast(DAILY_LIMIT_MSG);
            } else {
              setMenuStatus('Lost connection to matchmaking. Try again.');
            }
          });
        } else {
          setMenuStatus('Lost connection to matchmaking. Try again.');
        }
      }
    };
  }, [checkNormalDeckReady, checkSingletonDeckReady, draftTargetWins, enterRoom, playMode, playerName, sendMsg, showToast, sideChoice, startHeartbeat, stopSocket]);

  const handlePlayBot = useCallback(async () => {
    const pveMode: PlayMode = playMode === 'draft' ? 'draft' : 'standard';
    if (pveMode !== 'draft' && botDifficulty !== 'easy') {
      playUiError();
      showToast('Coming soon!');
      return;
    }
    if (pveMode !== 'draft') {
      const err = checkNormalDeckReady(sideChoice);
      if (err) {
        playUiError();
        setMenuStatus(err);
        showToast(err);
        return;
      }
    }
    store.set('abbp_name', playerName.trim().slice(0, 16));
    try {
      const r = await fetch(`/api/new-room?preview=${isV4PreviewRef.current ? '1' : '0'}`);
      if (!r.ok) {
        const bodyText = await r.text().catch(() => '');
        if (isDailyLimitHttpResponse(r.status, bodyText)) {
          playUiError();
          setMenuStatus(DAILY_LIMIT_MSG);
          showToast(DAILY_LIMIT_MSG);
          return;
        }
        throw new Error(`HTTP ${r.status}`);
      }
      const { code } = await r.json();
      enterRoom(code, sideChoice, {
        vsBot: true,
        mode: pveMode,
        targetWins: draftTargetWins,
      });
    } catch {
      playUiError();
      setMenuStatus('Could not start bot match. Try again.');
    }
  }, [botDifficulty, checkNormalDeckReady, draftTargetWins, enterRoom, playMode, playerName, showToast, sideChoice]);

  const handleCreatePrivate = useCallback(async (noTimer = false) => {
    const cleanName = playerName.trim().slice(0, 16);
    if (!cleanName) {
      playUiError();
      setMenuStatus('Please enter a name (1–16 characters) to play PvP.');
      return;
    }
    if (playMode === 'singleton') {
      const err = checkSingletonDeckReady(sideChoice);
      if (err) {
        playUiError();
        setMenuStatus(err);
        showToast(err);
        return;
      }
    } else if (playMode === 'standard') {
      const err = checkNormalDeckReady(sideChoice);
      if (err) {
        playUiError();
        setMenuStatus(err);
        showToast(err);
        return;
      }
    }
    store.set('abbp_name', cleanName);
    try {
      const rq = new URLSearchParams({
        mode: playMode,
        preview: isV4PreviewRef.current ? '1' : '0',
      });
      if (playMode === 'draft') rq.set('targetWins', String(draftTargetWins));
      if (noTimer) rq.set('noTimer', '1');
      const r = await fetch(`/api/new-room?${rq.toString()}`);
      if (!r.ok) {
        const bodyText = await r.text().catch(() => '');
        if (isDailyLimitHttpResponse(r.status, bodyText)) {
          playUiError();
          setMenuStatus(DAILY_LIMIT_MSG);
          showToast(DAILY_LIMIT_MSG);
          return;
        }
        throw new Error(`HTTP ${r.status}`);
      }
      const { code } = await r.json();
      enterRoom(code, sideChoice, { mode: playMode, targetWins: draftTargetWins, noTimer });
    } catch {
      playUiError();
      setMenuStatus('Could not create a room. Try again.');
    }
  }, [checkNormalDeckReady, checkSingletonDeckReady, draftTargetWins, enterRoom, playMode, playerName, showToast, sideChoice]);

  const handleJoinPrivate = useCallback(() => {
    const cleanName = playerName.trim().slice(0, 16);
    if (!cleanName) {
      playUiError();
      setMenuStatus('Please enter a name (1–16 characters) to play PvP.');
      return;
    }
    const code = roomCodeInput.trim().toUpperCase();
    if (code.length < 3) {
      playUiError();
      setMenuStatus('Enter the room code first.');
      return;
    }
    store.set('abbp_name', cleanName);
    enterRoom(code, 'any');
  }, [enterRoom, playerName, roomCodeInput]);

  const handleRejoin = useCallback(() => {
    const saved = getSavedRoom();
    if (saved) {
      enterRoom(saved.code, saved.side || 'any', {
        resumePid: saved.pid,
        vsBot: saved.bot,
        mode: saved.mode,
        targetWins: saved.targetWins,
        noTimer: saved.noTimer,
      });
    }
  }, [enterRoom]);

  const handleCancelSearch = useCallback(() => {
    sendMsg({ type: 'cancel' });
    stopSocket();
    setSearching(false);
    setMenuStatus('');
  }, [sendMsg, stopSocket]);

  // Keep custom equipped deck code refs in sync for both sides (Normal & Singleton)
  useEffect(() => {
    const allDecks = [...getStarterSavedDecks(), ...userDecks];
    const normalCodeFor = (s: Side): string | null => {
      const found = allDecks.find(
        (d) => d.id === equippedDeckIds[s] && d.side === s && getDeckFormat(d) === 'normal'
      );
      if (
        found &&
        !found.builtIn &&
        validateDeckList(found.side, found.list, activeCards, 'normal', { isV4Preview }).valid
      ) {
        return encodeDeckCode(found, undefined, { includeName: false });
      }
      return null;
    };
    const singletonCodeFor = (s: Side): string | null => {
      const validSingleton = userDecks.filter(
        (d) =>
          d.side === s &&
          getDeckFormat(d) === 'singleton' &&
          validateDeckList(d.side, d.list, activeCards, 'singleton', { isV4Preview }).valid
      );
      const picked =
        (equippedSingletonDeckIds[s] ? validSingleton.find((d) => d.id === equippedSingletonDeckIds[s]) : null) ||
        validSingleton[0] ||
        null;
      return picked ? encodeDeckCode(picked, undefined, { includeName: false }) : null;
    };
    equippedDeckCodesRef.current = { B: normalCodeFor('B'), P: normalCodeFor('P') };
    equippedSingletonDeckCodesRef.current = { B: singletonCodeFor('B'), P: singletonCodeFor('P') };
  }, [activeCards, equippedDeckIds, equippedSingletonDeckIds, isV4Preview, userDecks]);

  const handleSelectSideChoice = useCallback((choice: SideChoice) => {
    setSideChoice(choice);
    store.set('abbp_menu_choice', choice);
  }, []);

  const handleEquipDeck = useCallback(
    (deckId: string) => {
      const allDecks = [...getStarterSavedDecks(), ...userDecks];
      const found = allDecks.find((d) => d.id === deckId);
      if (!found) return;
      if (getDeckFormat(found) === 'singleton') {
        setEquippedSingletonDeckIds((prev) => ({ ...prev, [found.side]: found.id }));
        store.set(found.side === 'B' ? 'abbp_equipped_singleton_B' : 'abbp_equipped_singleton_P', found.id);
      } else {
        setEquippedDeckIds((prev) => ({ ...prev, [found.side]: found.id }));
        store.set(found.side === 'B' ? 'abbp_equipped_B' : 'abbp_equipped_P', found.id);
      }
      // Automatically make the equipped deck's side the active Side & Deck
      handleSelectSideChoice(found.side);
    },
    [userDecks, handleSelectSideChoice]
  );

  const handleSaveUserDeck = useCallback((deck: SavedDeck) => {
    const format = getDeckFormat(deck);
    const isValidForFormat = validateDeckList(
      deck.side,
      deck.list,
      activeCardsRef.current,
      format,
      { isV4Preview: isV4PreviewRef.current }
    ).valid;
    let updatedDecks: SavedDeck[] = [];
    setUserDecks((prev) => {
      const exists = prev.some((d) => d.id === deck.id);
      const next = exists ? prev.map((d) => (d.id === deck.id ? deck : d)) : [...prev, deck];
      updatedDecks = next;
      saveUserDecks(next);
      return next;
    });
    // If an equipped Normal deck became invalid or converted to Singleton, fall back to starter deck
    if (format !== 'normal' || !isValidForFormat) {
      setEquippedDeckIds((prev) => {
        if (prev[deck.side] !== deck.id) return prev;
        const fallback = deck.side === 'B' ? 'starter_B' : 'starter_P';
        store.set(deck.side === 'B' ? 'abbp_equipped_B' : 'abbp_equipped_P', fallback);
        return { ...prev, [deck.side]: fallback };
      });
    }
    // Sync Singleton equipped deck (auto-equip first valid Singleton deck, or fall back if converted/invalid)
    if (format === 'singleton' && isValidForFormat) {
      setEquippedSingletonDeckIds((prev) => {
        if (prev[deck.side]) return prev;
        store.set(deck.side === 'B' ? 'abbp_equipped_singleton_B' : 'abbp_equipped_singleton_P', deck.id);
        return { ...prev, [deck.side]: deck.id };
      });
    } else {
      setEquippedSingletonDeckIds((prev) => {
        if (prev[deck.side] !== deck.id) return prev;
        const nextValid = updatedDecks.find(
          (d) =>
            d.id !== deck.id &&
            d.side === deck.side &&
            getDeckFormat(d) === 'singleton' &&
            validateDeckList(d.side, d.list, activeCardsRef.current, 'singleton', {
              isV4Preview: isV4PreviewRef.current,
            }).valid
        );
        const nextId = nextValid?.id ?? null;
        if (nextId) {
          store.set(deck.side === 'B' ? 'abbp_equipped_singleton_B' : 'abbp_equipped_singleton_P', nextId);
        } else {
          store.del(deck.side === 'B' ? 'abbp_equipped_singleton_B' : 'abbp_equipped_singleton_P');
        }
        return { ...prev, [deck.side]: nextId };
      });
    }
  }, []);

  const handleDeleteUserDeck = useCallback((deckId: string) => {
    let remaining: SavedDeck[] = [];
    setUserDecks((prev) => {
      const next = prev.filter((d) => d.id !== deckId);
      remaining = next;
      saveUserDecks(next);
      return next;
    });
    setEquippedDeckIds((prev) => {
      const next = { ...prev };
      let changed = false;
      if (next.B === deckId) {
        next.B = 'starter_B';
        store.set('abbp_equipped_B', 'starter_B');
        changed = true;
      }
      if (next.P === deckId) {
        next.P = 'starter_P';
        store.set('abbp_equipped_P', 'starter_P');
        changed = true;
      }
      return changed ? next : prev;
    });
    setEquippedSingletonDeckIds((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const s of ['B', 'P'] as Side[]) {
        if (next[s] === deckId) {
          const fallback = remaining.find(
            (d) =>
              d.side === s &&
              getDeckFormat(d) === 'singleton' &&
              validateDeckList(s, d.list, activeCardsRef.current, 'singleton', {
                isV4Preview: isV4PreviewRef.current,
              }).valid
          );
          next[s] = fallback?.id ?? null;
          const key = s === 'B' ? 'abbp_equipped_singleton_B' : 'abbp_equipped_singleton_P';
          if (next[s]) store.set(key, next[s]!);
          else store.del(key);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, []);

  const handleSaveDraftDeck = useCallback(() => {
    if (!draftView || draftView.me.deck.length === 0) return;
    const deckSig = [...draftView.me.deck].sort().join(',');
    const sideLabel = draftView.me.side === 'B' ? 'Birds' : 'Pigs';
    const pkgSuffix = draftView.me.packageName ? ` - ${draftView.me.packageName}` : '';
    const savedDeck: SavedDeck = {
      id: `deck_${rid()}`,
      name: `Draft: ${sideLabel}${pkgSuffix}`,
      side: draftView.me.side,
      list: toDeckList(draftView.me.deck),
      format: 'singleton',
      updatedAt: Date.now(),
    };
    handleSaveUserDeck(savedDeck);
    setDraftSavedSig(deckSig);
    showToast(`Saved "${savedDeck.name}" to Collection!`);
  }, [draftView, handleSaveUserDeck, showToast]);

  const openReplayViewer = useCallback(
    (replay: ReplayData) => {
      stopSocket();
      forgetRoom();
      setCollectionOpen(false);
      setHpTrackerOpen(false);
      setCardDesignerOpen(false);
      setLoadReplayOpen(false);
      setAudioModalOpen(false);
      setMatchMenuOpen(false);
      setCompletedReplay(replay);
      setActiveReplaySession({
        replay,
        perspectiveSide: defaultPerspectiveForReplay(replay),
        musicSeed: Date.now(),
      });
      setScreen('replay');
    },
    [stopSocket]
  );

  const loadReplayFromUrlHash = useCallback(
    (hash: string): boolean => {
      const id = extractReplayIdFromHash(hash);
      if (!id) return false;
      history.replaceState(null, '', location.pathname + location.search);
      void fetchReplayFromServer(id).then((res) => {
        if (!res.ok) {
          playUiError();
          showToast(res.error || 'Invalid or missing replay link.');
          return;
        }
        openReplayViewer(res.replay);
      });
      return true;
    },
    [openReplayViewer, showToast]
  );

  // Boot URL params (#replay=..., ?room=..., ?importDeck=..., or ?autostart=1)
  const bootedRef = useRef(false);
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    if (loadReplayFromUrlHash(location.hash)) return;
    const params = new URLSearchParams(location.search);
    const urlRoom = params.get('room');
    const urlImportDeck = params.get('d');
    if (urlRoom && /^[A-Za-z0-9]{3,12}$/.test(urlRoom)) {
      enterRoom(urlRoom.toUpperCase(), 'any');
    } else if (urlImportDeck) {
      setInitialImportCode(urlImportDeck);
      setCollectionOpen(true);
      history.replaceState(null, '', location.pathname);
    } else if (params.get('autostart') === '1') {
      void handlePlayBot();
    }
  }, [enterRoom, handlePlayBot, loadReplayFromUrlHash]);

  // Listen for manual #replay= hash pastes while already on the page
  useEffect(() => {
    const onHashChange = () => {
      loadReplayFromUrlHash(location.hash);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [loadReplayFromUrlHash]);

  // Visibility reconnect
  useEffect(() => {
    const onVis = () => {
      if (
        !document.hidden &&
        roomRef.current &&
        (viewRef.current || draftViewRef.current) &&
        (!wsRef.current || wsRef.current.readyState > 1) &&
        !closingRef.current
      ) {
        connectGame();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [connectGame]);

  // Long-press zoom helper
  const clearLongPress = useCallback(() => {
    if (lpTimerRef.current) clearTimeout(lpTimerRef.current);
    lpTimerRef.current = null;
  }, []);

  const openBoardZoom = useCallback(
    (target: BoardInspectTarget) => {
      if (!side) return;
      const boardSource =
        displayBoardOverride ??
        (view
          ? {
              me: { lanes: view.me.lanes, sigils: view.me.sigils, hp: view.me.hp },
              opp: { lanes: view.opp.lanes, sigils: view.opp.sigils, hp: view.opp.hp },
            }
          : null);
      if (!boardSource) return;
      const seq = buildBoardInspectSequence(boardSource, side, cards, target);
      if (seq.items.length > 0) {
        setZoomSession({ items: seq.items, index: seq.startIndex });
      }
    },
    [displayBoardOverride, view, side, cards]
  );

  const openHandZoom = useCallback(
    (uid: number) => {
      if (!view) return;
      const seq = buildHandInspectSequence(view, cards, uid, handCostOverrides);
      if (seq.items.length > 0) {
        if (unplayableErrTimerRef.current) {
          clearTimeout(unplayableErrTimerRef.current);
          unplayableErrTimerRef.current = null;
        }
        setZoomSession({ items: seq.items, index: seq.startIndex });
      }
    },
    [view, cards, handCostOverrides]
  );

  const clearUnplayableErrTimer = useCallback(() => {
    if (unplayableErrTimerRef.current) {
      clearTimeout(unplayableErrTimerRef.current);
      unplayableErrTimerRef.current = null;
    }
  }, []);

  const triggerUnplayableCardFeedback = useCallback(
    (toastMsg?: string) => {
      // If the user held the card near the long-press threshold, assume they were trying to zoom rather than play it
      const holdMs = lpDownAtRef.current > 0 ? Date.now() - lpDownAtRef.current : 0;
      if (holdMs >= 260) return;
      clearUnplayableErrTimer();
      // Wait briefly before buzzing in case the player initiates a hold/zoom immediately
      unplayableErrTimerRef.current = setTimeout(() => {
        unplayableErrTimerRef.current = null;
        playUiError();
        if (toastMsg) showToast(toastMsg);
      }, 170);
    },
    [clearUnplayableErrTimer, showToast]
  );

  const handleBoardPointerDown = useCallback(
    (target: BoardInspectTarget) => {
      clearUnplayableErrTimer();
      lpDownAtRef.current = Date.now();
      lpFiredRef.current = false;
      clearLongPress();
      lpTimerRef.current = setTimeout(() => {
        lpFiredRef.current = true;
        openBoardZoom(target);
      }, 420);
    },
    [clearLongPress, clearUnplayableErrTimer, openBoardZoom]
  );

  const handleHandPointerDown = useCallback(
    (uid: number) => {
      clearUnplayableErrTimer();
      lpDownAtRef.current = Date.now();
      lpFiredRef.current = false;
      clearLongPress();
      lpTimerRef.current = setTimeout(() => {
        lpFiredRef.current = true;
        openHandZoom(uid);
      }, 420);
    },
    [clearLongPress, clearUnplayableErrTimer, openHandZoom]
  );

  useEffect(() => {
    const cancel = () => clearLongPress();
    window.addEventListener('pointerup', cancel);
    window.addEventListener('pointercancel', cancel);
    return () => {
      window.removeEventListener('pointerup', cancel);
      window.removeEventListener('pointercancel', cancel);
      clearUnplayableErrTimer();
    };
  }, [clearLongPress, clearUnplayableErrTimer]);

  // Gameplay interactions
  const myTurn = !!(
    view &&
    side &&
    !view.winner &&
    !view.pending &&
    (view.phase === 'play' || view.phase === 'react') &&
    view.turn === side &&
    !view.passed[side]
  );

  const pendingMine = !animating && view && view.pending && view.pending.mine ? view.pending : null;
  const pendingHas = (key: string) => !!(pendingMine && pendingMine.options.some((o) => o.key === key));

  // Dock a played Trick over the player's Nest/Castle pane whenever it is waiting on target/deck/discard/spend choices
  const dockedTrickKey = useMemo(() => {
    if (!pendingMine || !pendingMine.ui) return null;
    const { sourceType, sourceCardKey, kind } = pendingMine.ui;
    if (sourceType !== 'trick' || !sourceCardKey) return null;
    if (
      kind === 'boardTarget' ||
      kind === 'deckReorder' ||
      kind === 'deckPeekView' ||
      kind === 'deckPeekKeep' ||
      kind === 'discardPick' ||
      kind === 'spendX' ||
      kind === 'handPick'
    ) {
      return sourceCardKey;
    }
    return null;
  }, [pendingMine]);

  const anchoredTrickVisual: AnchoredTrickVisual | null = dockedTrickKey
    ? { cardKey: dockedTrickKey, phase: shrinkingTrick?.cardKey === dockedTrickKey ? 'shrinking' : 'active' }
    : shrinkingTrick;

  const dispatchChoice = useCallback(
    (key: string) => {
      const isBoardSideTrick =
        pendingMine?.ui?.kind === 'boardTarget' || pendingMine?.ui?.kind === 'handPick';
      if (dockedTrickKey && isBoardSideTrick) {
        const cardKey = dockedTrickKey;
        setShrinkingTrick({ cardKey, phase: 'shrinking' });
        if (shrinkTrickTimerRef.current) clearTimeout(shrinkTrickTimerRef.current);
        const dur = spMs(155);
        shrinkTrickTimerRef.current = setTimeout(() => {
          setShrinkingTrick(null);
          sendMsg({ type: 'choose', key });
        }, dur);
        return;
      }
      sendMsg({ type: 'choose', key });
    },
    [dockedTrickKey, pendingMine?.ui?.kind, sendMsg, spMs]
  );

  const handleCancelPlay = useCallback(() => {
    if (shrinkTrickTimerRef.current) clearTimeout(shrinkTrickTimerRef.current);
    setShrinkingTrick(null);
    setSelectedUid(null);
    sendMsg({ type: 'cancelPlay' });
  }, [sendMsg]);

  const handleHandClick = (uid: number) => {
    if (lpFiredRef.current) {
      lpFiredRef.current = false;
      return;
    }
    if (!view || !side || animating) return;
    if (pendingMine) {
      if (pendingHas('c:' + uid)) {
        clearUnplayableErrTimer();
        dispatchChoice('c:' + uid);
      } else {
        triggerUnplayableCardFeedback();
      }
      return;
    }
    const entry = view.phase === 'reactEntry' && view.turn === side;
    if (view.phase !== 'play' && view.phase !== 'react' && !entry) return;
    const h = view.me.hand.find((item) => item.uid === uid);
    if (!h) return;
    if (!entry && !myTurn) {
      triggerUnplayableCardFeedback(view.passed[side] ? 'You already passed.' : "It's not your turn.");
      return;
    }
    if (entry && !h.ok) {
      triggerUnplayableCardFeedback(
        h.recalledThisRound
          ? "Recalled cards can't be played again this round."
          : cards[h.key]?.type === 'unit'
            ? 'Only Tricks and Sigils can be played in React.'
            : view.reactOk
              ? "You can't afford that card."
              : 'You have nothing to play in React.'
      );
      return;
    }
    if (!h.ok) {
      triggerUnplayableCardFeedback(
        h.recalledThisRound
          ? "Recalled cards can't be played again this round."
          : h.cost > view.eggs
            ? `Not enough ${side === 'B' ? 'eggs' : 'snouts'} (cost ${h.cost}, you have ${view.eggs}).`
            : "You can't play that right now."
      );
      return;
    }
    clearUnplayableErrTimer();
    if (selectedUid === uid) {
      setSelectedUid(null);
      return;
    }
    playCardSelectSound();
    setSelectedUid(uid);
  };

  const entryMine = !!(view && side && view.phase === 'reactEntry' && view.turn === side);
  const canPlaySelected = (h: { ok: boolean } | null | undefined) => !!(h && h.ok && (myTurn || entryMine));

  const handleSlotClick = (owner: 'me' | 'opp', lane: number) => {
    if (lpFiredRef.current) {
      lpFiredRef.current = false;
      return;
    }
    if (!view || !side || animating) return;
    const realSide = owner === 'me' ? side : other(side);
    if (pendingMine) {
      const targetKey = `u:${realSide}:${lane}`;
      const matchOpt = pendingMine.options.find((o) => o.key === targetKey);
      if (matchOpt) {
        if (matchOpt.wardLethal && matchOpt.wardSpec?.kind === 'baseDmg') {
          const baseName = side === 'B' ? 'Nest' : 'Castle';
          setLethalWardConfirm({
            amount: matchOpt.wardSpec.amount,
            label: `This Ward cost deals -${matchOpt.wardSpec.amount} Hp to your ${baseName} and may reduce it to 0 Hp.`,
            onConfirm: () => dispatchChoice(targetKey),
          });
          return;
        }
        dispatchChoice(targetKey);
        return;
      }
      if (pendingMine.ui?.disabledWardTargets?.some((dw) => dw.key === targetKey)) {
        playUiError();
        return;
      }
      const laneOpt = pendingMine.options.find(
        (o) =>
          o.key === `l:${realSide}:${lane}` ||
          (o.kind === 'lane' && o.side === realSide && o.lane === lane) ||
          (owner === 'me' && o.key === `l:${lane}` && (!o.side || o.side === realSide))
      );
      if (laneOpt) {
        dispatchChoice(laneOpt.key);
        return;
      }
      playUiError();
      return;
    }
    const h = selectedUid != null ? view.me.hand.find((item) => item.uid === selectedUid) : null;
    if (h && canPlaySelected(h)) {
      if (h.castAnywhere) {
        sendMsg({ type: 'play', uid: h.uid });
        setSelectedUid(null);
        return;
      }
      const targetKey = `u:${realSide}:${lane}`;
      if (h.disabledWardTargets?.[targetKey]) {
        playUiError();
        return;
      }
      if (h.targets && h.targets.includes(targetKey)) {
        const wMeta = h.targetWardMeta?.[targetKey];
        if (wMeta?.lethal && wMeta.spec.kind === 'baseDmg') {
          const baseName = side === 'B' ? 'Nest' : 'Castle';
          const uidToPlay = h.uid;
          setLethalWardConfirm({
            amount: wMeta.spec.amount,
            label: `This Ward cost deals -${wMeta.spec.amount} Hp to your ${baseName} and may reduce it to 0 Hp.`,
            onConfirm: () => {
              sendMsg({ type: 'play', uid: uidToPlay, target: targetKey });
              setSelectedUid(null);
            },
          });
          return;
        }
        sendMsg({ type: 'play', uid: h.uid, target: targetKey });
        setSelectedUid(null);
        return;
      }
      if (h.lanes && owner === 'me' && h.lanes.includes(lane)) {
        sendMsg({ type: 'play', uid: h.uid, lane });
        setSelectedUid(null);
        return;
      }
    }
    const u = (owner === 'me' ? view.me : view.opp).lanes[lane - 1];
    if (u) {
      openBoardZoom({ kind: 'unit', owner, lane });
    } else if (h && canPlaySelected(h)) {
      playUiError();
    }
  };

  const handleBaseClick = (owner: 'me' | 'opp') => {
    if (!view || !side || animating) return;
    const realSide = owner === 'me' ? side : other(side);
    const targetKey = `b:${realSide}`;
    if (pendingMine) {
      if (pendingHas(targetKey)) {
        dispatchChoice(targetKey);
      } else {
        playUiError();
      }
      return;
    }
    const h = selectedUid != null ? view.me.hand.find((item) => item.uid === selectedUid) : null;
    if (h && canPlaySelected(h)) {
      if (h.targets && h.targets.includes(targetKey)) {
        sendMsg({ type: 'play', uid: h.uid, target: targetKey });
        setSelectedUid(null);
      } else if (!h.castAnywhere) {
        playUiError();
      }
    }
  };

  const handleSigilSlotClick = (owner: 'me' | 'opp', index: number) => {
    if (lpFiredRef.current) {
      lpFiredRef.current = false;
      return;
    }
    if (!view || !side || animating) return;
    const realSide = owner === 'me' ? side : other(side);
    if (pendingMine) {
      if (pendingHas(`s:${realSide}:${index}`)) {
        dispatchChoice(`s:${realSide}:${index}`);
      } else {
        playUiError();
      }
      return;
    }
    const h = selectedUid != null ? view.me.hand.find((item) => item.uid === selectedUid) : null;
    if (h && canPlaySelected(h)) {
      const targetKey = `s:${realSide}:${index}`;
      if (h.targets && h.targets.includes(targetKey)) {
        sendMsg({ type: 'play', uid: h.uid, target: targetKey });
        setSelectedUid(null);
        return;
      }
      if (owner === 'me' && h.sigilSlots && h.sigilSlots.includes(index)) {
        sendMsg({ type: 'play', uid: h.uid, slot: index });
        setSelectedUid(null);
        return;
      }
    }
    const s = (owner === 'me' ? view.me : view.opp).sigils[index];
    if (owner === 'me' && s && s.canUseNow) {
      sendMsg({ type: 'useSigil', slot: index });
      setSelectedUid(null);
      return;
    }
    if (s) openBoardZoom({ kind: 'sigil', owner, index });
    else if (h && canPlaySelected(h)) playUiError();
  };

  const handleBattlefieldCast = () => {
    if (!view || !side || animating) return;
    const h = selectedUid != null ? view.me.hand.find((item) => item.uid === selectedUid) : null;
    if (h && canPlaySelected(h) && h.castAnywhere) {
      sendMsg({ type: 'play', uid: h.uid });
      setSelectedUid(null);
    }
  };

  // Timer visual calculation
  const timerVisual: TimerVisual = useMemo(() => {
    const T = view && !view.winner ? view.timer : null;
    if (!view || !T || !T.side || T.kind === 'mull' || !side || roomNoTimer || inCombatNoPrompt) {
      return { active: false, pct: 0, color: 'transparent', countText: '', urgent: false };
    }
    const remMs = Math.max(0, T.deadline - (nowTick + clockOffsetRef.current));
    const pct = T.total > 0 ? Math.max(0, Math.min(1, remMs / T.total)) * 100 : 0;
    const mine = T.side === side;
    const color = !mine
      ? '#9e9e9e'
      : T.kind === 'entry'
        ? '#b39ddb'
        : pct > 50
          ? '#8bc34a'
          : pct > 20
            ? '#fbc02d'
            : '#ef5350';
    const secs = Math.ceil(remMs / 1000);
    const countdownFrom = T.kind === 'prompt' ? 10 : view.round === 1 ? 5 : 9;
    const show = remMs > 0 && secs <= countdownFrom;
    return {
      active: true,
      pct,
      color,
      countText: show ? String(secs) : '',
      urgent: show && secs <= 3,
    };
  }, [inCombatNoPrompt, nowTick, roomNoTimer, side, view]);

  const mullSecsLeft = useMemo(() => {
    if (!view || view.phase !== 'mulligan' || !view.timer || roomNoTimer) return null;
    return Math.max(0, Math.ceil((view.timer.deadline - (nowTick + clockOffsetRef.current)) / 1000));
  }, [nowTick, roomNoTimer, view]);

  const sortedHand = useMemo(() => {
    if (!view) return [];
    return [...view.me.hand].sort(
      (a, b) => a.cost - b.cost || (cards[a.key]?.name || '').localeCompare(cards[b.key]?.name || '')
    );
  }, [cards, view]);

  const playerHandRef = useRef<HTMLDivElement | null>(null);
  const playerHandSkipKeys = useMemo(() => {
    const s = new Set<string>();
    for (const uid of hiddenDrawUids) s.add(String(uid));
    return s;
  }, [hiddenDrawUids]);
  const playerHandDepsKey = sortedHand.map((h) => h.uid).join(',');
  useFlipChildren(playerHandRef, {
    depsKey: playerHandDepsKey,
    durationMs: spMs(480),
    skipKeys: playerHandSkipKeys,
    disabled: !view || view.phase === 'mulligan',
    resetKey: view ? `${view.gameId}:${view.phase === 'mulligan' ? 'm' : 'p'}` : '',
  });

  const displayBoard: DisplayBoardState | null = useMemo(() => {
    if (displayBoardOverride) return displayBoardOverride;
    if (!view) return null;
    return snapshotBoardFromView(view);
  }, [displayBoardOverride, view]);

  const postGameSecsLeft =
    !roomNoTimer && draftView?.stage === 'post_game' && !draftView.noTimer && draftView.postGameDeadlineAt != null
      ? Math.max(0, Math.ceil((draftView.postGameDeadlineAt - (nowTick + clockOffsetRef.current)) / 1000))
      : null;

  // Slim floating target/status hint (only shown transiently when needed — no permanent cyan box!)
  const floatingHint: string | null = (() => {
    if (!view || !side || view.phase === 'mulligan' || view.winner) return null;
    if (!animating && view.pending) {
      if (!view.pending.mine) return `${view.opp.name} is choosing…`;
      const ui = view.pending.ui;
      if (!ui || ui.kind === 'boardTarget' || ui.kind === 'handPick') {
        return ui?.title || view.pending.prompt;
      }
      return null;
    }
    if (!meta.opponentOnline) return `${view.opp.name} is offline — they can rejoin`;
    return null;
  })();

  const discardPickMode: DiscardPickMode | null = useMemo(() => {
    if (!pendingMine || pendingMine.ui?.kind !== 'discardPick') return null;
    const eligibleUids = new Set<number>();
    for (const o of pendingMine.options) {
      if (o.kind === 'card' && o.uid != null) eligibleUids.add(o.uid);
    }
    return {
      title: pendingMine.ui.title || pendingMine.prompt,
      eligibleUids,
      canCancel: Boolean(pendingMine.ui.canCancel),
      onSelect: (uid: number) => dispatchChoice(`c:${uid}`),
      onCancel: pendingMine.ui.canCancel ? handleCancelPlay : undefined,
    };
  }, [pendingMine, dispatchChoice, handleCancelPlay]);

  const spotlightAnchor =
    pendingMine && pendingMine.ui?.kind === 'anchoredChoice' && pendingMine.ui.anchor
      ? pendingMine.ui.anchor
      : null;

  const elevateControlRow = false;

  if (screen === 'tutorial') {
    return (
      <TutorialView
        initialLevel={tutorialLevel || 1}
        onExit={() => {
          setTutorialLevel(null);
          setScreen('menu');
        }}
      />
    );
  }

  if (screen === 'replay' && activeReplaySession) {
    const canReturnToGame = !!(activeReplaySession.canReturnToGame && (view || draftView));
    return (
      <>
        <ReplayView
          key={`${activeReplaySession.replay.gameId}:${activeReplaySession.musicSeed ?? 0}`}
          replay={activeReplaySession.replay}
          perspectiveSide={activeReplaySession.perspectiveSide}
          cards={cards}
          musicSeed={activeReplaySession.musicSeed}
          onShowToast={showToast}
          onBackToGame={
            canReturnToGame
              ? () => {
                  musicEngine.resetMatchSession();
                  setActiveReplaySession(null);
                  setScreen('game');
                }
              : undefined
          }
          onExitReplay={() => {
            forgetRoom();
            showMenu();
          }}
        />
        {toastMsg && <div id="toast">{toastMsg}</div>}
      </>
    );
  }

  if (screen === 'menu') {
    return (
      <div className="menu-stage">
        <MainMenu
          view={menuView}
          onViewChange={setMenuView}
          name={playerName}
          onNameChange={(v) => {
            setPlayerName(v);
            store.set('abbp_name', v.trim().slice(0, 16));
          }}
          playMode={playMode}
          onSelectPlayMode={(m) => {
            setPlayMode(m);
            store.set('abbp_play_mode', m);
          }}
          botDifficulty={botDifficulty}
          onSelectBotDifficulty={setBotDifficulty}
          draftTargetWins={draftTargetWins}
          onSelectDraftTargetWins={(tw) => {
            setDraftTargetWins(tw);
            store.set('abbp_draft_target_wins', String(tw));
          }}
          sideChoice={sideChoice}
          equippedDeckIds={equippedDeckIds}
          equippedSingletonDeckIds={equippedSingletonDeckIds}
          userDecks={userDecks}
          onSelectSideChoice={handleSelectSideChoice}
          roomCodeInput={roomCodeInput}
          onRoomCodeChange={setRoomCodeInput}
          searching={searching}
          status={menuStatus}
          rejoinInfo={rejoinInfo}
          shrunk={collectionOpen || hpTrackerOpen || cardDesignerOpen || packSimulatorOpen}
          onOpenCollection={() => {
            playUiScreenIn();
            setHpTrackerOpen(false);
            setCardDesignerOpen(false);
            setPackSimulatorOpen(false);
            setCollectionOpen(true);
          }}
          onOpenHpTracker={() => {
            playUiScreenIn();
            setCollectionOpen(false);
            setCardDesignerOpen(false);
            setPackSimulatorOpen(false);
            setHpTrackerOpen(true);
          }}
          onOpenCardDesigner={() => {
            playUiScreenIn();
            setCollectionOpen(false);
            setHpTrackerOpen(false);
            setPackSimulatorOpen(false);
            setCardDesignerOpen(true);
          }}
          onOpenPackSimulator={() => {
            playUiScreenIn();
            setCollectionOpen(false);
            setHpTrackerOpen(false);
            setCardDesignerOpen(false);
            setPackSimulatorOpen(true);
          }}
          onOpenLoadReplay={() => {
            setCollectionOpen(false);
            setHpTrackerOpen(false);
            setCardDesignerOpen(false);
            setPackSimulatorOpen(false);
            setLoadReplayOpen(true);
          }}
          onOpenTutorial={(lvl) => {
            setTutorialLevel(lvl ?? null);
            setScreen('tutorial');
          }}
          onQuickMatch={handleQuickMatch}
          onPlayBot={() => void handlePlayBot()}
          onCreatePrivate={(noTimer) => void handleCreatePrivate(noTimer)}
          onJoinPrivate={handleJoinPrivate}
          onRejoin={handleRejoin}
          onCancelSearch={handleCancelSearch}
          onOpenAudio={() => setAudioModalOpen(true)}
          onNotify={showToast}
        />
        {collectionSlide.mounted && (
          <CollectionPage
            visible={collectionSlide.visible}
            backLabel={menuView === 'home' ? '‹ Menu' : '‹ Back'}
            backAriaLabel={
              menuView === 'pve'
                ? 'Back to Player vs. Bot'
                : menuView === 'pvp'
                  ? 'Back to Player vs. Player'
                  : 'Back to Menu'
            }
            initialSide={sideChoice === 'P' ? 'P' : 'B'}
            userDecks={userDecks}
            equippedDeckIds={equippedDeckIds}
            equippedSingletonDeckIds={equippedSingletonDeckIds}
            initialImportCode={initialImportCode}
            onClearInitialImport={() => setInitialImportCode(null)}
            onSaveUserDeck={handleSaveUserDeck}
            onDeleteUserDeck={handleDeleteUserDeck}
            onEquipDeck={handleEquipDeck}
            onNotify={showToast}
            onClose={() => {
              playUiScreenOut();
              setCollectionOpen(false);
              setEditingDeckSide(null);
            }}
            onEditingSideChange={setEditingDeckSide}
            onOpenAudio={() => setAudioModalOpen(true)}
          />
        )}
        {hpTrackerSlide.mounted && (
          <HpTrackerPage
            visible={hpTrackerSlide.visible}
            onClose={() => {
              playUiScreenOut();
              setHpTrackerOpen(false);
            }}
            onNotify={showToast}
          />
        )}
        {cardDesignerSlide.mounted && (
          <CardDesignerPage
            visible={cardDesignerSlide.visible}
            onClose={() => {
              playUiScreenOut();
              setCardDesignerOpen(false);
            }}
            onNotify={showToast}
          />
        )}
        {packSimulatorSlide.mounted && (
          <PackSimulatorPage
            visible={packSimulatorSlide.visible}
            onOpenAudio={() => setAudioModalOpen(true)}
            onClose={() => {
              playUiScreenOut();
              setPackSimulatorOpen(false);
            }}
          />
        )}
        {audioModalOpen && <AudioSettingsModal onClose={() => setAudioModalOpen(false)} />}
        {loadReplayOpen && (
          <LoadReplayModal
            onLoaded={(replay) => openReplayViewer(replay)}
            onClose={() => setLoadReplayOpen(false)}
          />
        )}
        {toastMsg && <div id="toast">{toastMsg}</div>}
      </div>
    );
  }

  const currentDraftDeckSig = draftView ? [...draftView.me.deck].sort().join(',') : null;
  const isDraftDeckSaved = !!(currentDraftDeckSig && draftSavedSig === currentDraftDeckSig);

  const showDraftScreen = !!(
    draftView &&
    side &&
    (draftView.stage === 'initial_draft' ||
      draftView.stage === 'upgrade' ||
      (draftView.stage === 'series_over' && !view))
  );

  if (showDraftScreen && draftView) {
    return (
      <>
        <DraftView
          draftView={draftView}
          cards={cards}
          vsBot={vsBot}
          opponentOnline={meta.opponentOnline}
          nowTick={nowTick}
          clockOffset={clockOffsetRef.current}
          draftSaved={isDraftDeckSaved}
          rematch={meta.rematch}
          onPickPackage={(packageId) => sendMsg({ type: 'draft_pick_package', packageId })}
          onPickCard={(cardKey) => sendMsg({ type: 'draft_pick_card', cardKey })}
          onConfirmCuts={(cuts) => sendMsg({ type: 'draft_confirm_cuts', cutKeys: cuts, cuts })}
          onForfeit={() => sendMsg({ type: 'draft_forfeit' })}
          onBackToMenu={() => showMenu()}
          onLeaveAndForget={() => {
            forgetRoom();
            showMenu();
          }}
          onRematch={() => sendMsg({ type: 'rematch' })}
          onSaveDraftDeck={handleSaveDraftDeck}
          onInspectCards={(items, index) => setZoomSession({ items, index })}
          onOpenAudio={() => setAudioModalOpen(true)}
        />

        {audioModalOpen && <AudioSettingsModal onClose={() => setAudioModalOpen(false)} />}

        {zoomSession && zoomSession.items[zoomSession.index] && (() => {
          const cur = zoomSession.items[zoomSession.index];
          return (
            <ZoomModal
              cardKey={cur.key}
              cards={cards}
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
              zIndex={460}
              onPrev={() =>
                setZoomSession((prev) =>
                  prev && prev.index > 0 ? { ...prev, index: prev.index - 1 } : prev
                )
              }
              onNext={() =>
                setZoomSession((prev) =>
                  prev && prev.index < prev.items.length - 1
                    ? { ...prev, index: prev.index + 1 }
                    : prev
                )
              }
              onClose={() => {
                lpFiredRef.current = false;
                setZoomSession(null);
              }}
            />
          );
        })()}

        {toastMsg && <div id="toast">{toastMsg}</div>}
      </>
    );
  }

  const isMulligan = view?.phase === 'mulligan';

  return (
    <div
      id="game-shell"
      style={vsBot ? ({ ['--anim-speed' as string]: String(animSpeed) } as CSSProperties) : undefined}
    >
      <div id="game-container">
        <div id="top-bar">
          <div className="top-left-group">
            <span className="level-badge round-pill" id="round-badge">
              {!view || !side
                ? roomCode
                  ? 'Lobby'
                  : '…'
                : isMulligan
                  ? 'Mulligan'
                  : `Round ${view.round}`}
            </span>
            <span className="opponent-pill" id="opponent-badge" title={view?.opp.name || meta.opponentName || ''}>
              {view?.opp.name || meta.opponentName || (roomCode ? `Room ${roomCode}` : 'Connecting…')}
            </span>
          </div>
          <div className="top-actions">
            <button
              type="button"
              id="menu-btn"
              data-testid="btn-match-menu"
              aria-haspopup="dialog"
              aria-expanded={matchMenuOpen}
              onClick={() => setMatchMenuOpen(true)}
            >
              Settings
            </button>
          </div>
        </div>

        {view && side && isMulligan && (
          <MulliganView
            view={view}
            cards={cards}
            side={side}
            secsLeft={mullSecsLeft}
            openingPhase={openingPhase}
            speed={vsBot ? animSpeed : 1}
            onSwap={(uid) => sendMsg({ type: 'mulligan', swap: uid })}
            onDone={() => sendMsg({ type: 'mulligan', done: true })}
            onZoom={(_k, uid) => openHandZoom(uid)}
          />
        )}

        {view && side && !isMulligan && displayBoard && (
          <>
            <BoardView
              view={view}
              displayBoard={displayBoard}
              cards={cards}
              side={side}
              selectedUid={selectedUid}
              myTurn={myTurn}
              animating={animating}
              inCombat={inCombat}
              enteringUnits={enteringUnits}
              enteringSigils={enteringSigils}
              bouncedSigils={bouncedSigils}
              questFlashes={questFlashes}
              wardFlashes={wardFlashes}
              lungingUnits={lungingUnits}
              boostedStats={boostedStats}
              timerVisual={timerVisual}
              hiddenOppDrawCount={hiddenOppDrawCount}
              handFlipDurationMs={spMs(480)}
              spotlightAnchor={spotlightAnchor}
              elevateControlRow={elevateControlRow}
              onSlotClick={handleSlotClick}
              onBaseClick={handleBaseClick}
              onOpenPile={(owner, pile) => setPileModal({ owner, pile })}
              onSigilSlotClick={handleSigilSlotClick}
              onBattlefieldCast={handleBattlefieldCast}
              onPass={() => {
                if (animating) return;
                setSelectedUid(null);
                sendMsg({ type: 'pass' });
              }}
              onReactEnter={() => {
                if (animating) return;
                setSelectedUid(null);
                sendMsg({ type: 'react', enter: true });
              }}
              onReactSkip={() => {
                if (animating) return;
                setSelectedUid(null);
                sendMsg({ type: 'react', enter: false });
              }}
              onCancelPlay={handleCancelPlay}
              onBoardPointerDown={handleBoardPointerDown}
            />

            <div
              ref={playerHandRef}
              id="player-hand"
              aria-label="Your hand"
              style={{ ['--hand-cols' as string]: sortedHand.length > 8 ? 5 : 4 }}
            >
              {sortedHand.length > 0 ? (
                sortedHand.map((h) => {
                  const card = cards[h.key];
                  if (!card) return null;
                  const liveCost = handCostOverrides?.[h.uid] ?? h.cost;
                  const isPend = pendingHas('c:' + h.uid);
                  const isHidden = hiddenDrawUids.has(h.uid);
                  const isPlayable = h.ok && !h.recalledThisRound && !h.locked;
                  const isCondPlayActive = isPlayable && isHandCondPlayActive(view, h.key, liveCost);
                  const cls = [
                    'hand-card-wrapper',
                    isPlayable ? 'playable' : '',
                    isCondPlayActive ? 'cond-play-fire' : '',
                    h.locked ? 'is-locked' : '',
                    (!h.ok || h.recalledThisRound) && !isPend ? 'dim' : '',
                    selectedUid === h.uid ? 'sel' : '',
                    isPend ? 'target-glow-white' : '',
                    isHidden ? 'drawing-hidden' : '',
                  ]
                    .filter(Boolean)
                    .join(' ');
                  return (
                    <button
                      key={h.uid}
                      id={`hand-card-${h.uid}`}
                      data-flip-key={String(h.uid)}
                      type="button"
                      className={cls}
                      aria-label={`${card.name}, cost ${liveCost}${h.ok ? ', playable' : h.locked ? ', locked' : h.recalledThisRound ? ', recalled this round' : ''}`}
                      onClick={() => handleHandClick(h.uid)}
                      onPointerDown={() => handleHandPointerDown(h.uid)}
                    >
                      <MiniCard card={card} cost={liveCost} />
                      {h.locked && (
                        <span className="hand-card-lock-overlay" aria-hidden="true" data-testid={`hand-lock-${h.uid}`}>
                          <span className="hand-card-lock-badge">🔒</span>
                        </span>
                      )}
                    </button>
                  );
                })
              ) : (
                <div className="empty-hand">No cards in hand</div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Waiting for private room opponent */}
      {!view && !draftView && roomCode && side && (
        <WaitScreen
          roomCode={roomCode}
          modeLabel={
            roomMode === 'draft'
              ? `Draft - First to ${roomTargetWins}`
              : roomMode === 'singleton'
                ? 'Singleton Match'
                : 'Standard Match'
          }
          noTimer={roomNoTimer}
          onCopyInvite={async () => {
            const link = `${location.origin}/?room=${roomCode}`;
            try {
              await navigator.clipboard.writeText(link);
              showToast('Invite link copied!');
            } catch {
              showToast(`Room code: ${roomCode}`);
            }
          }}
          onLeave={() => {
            forgetRoom();
            showMenu();
          }}
        />
      )}

      {/* Beginning-of-game 3D coin flip overlay */}
      {coinOverlay && side && (
        <CoinFlipOverlay
          first={coinOverlay.first}
          mySide={side}
          speed={vsBot ? animSpeed : 1}
          onDone={handleCoinDone}
        />
      )}

      {/* Slim floating status / target prompt (only when actively choosing a board/hand target or waiting) */}
      {floatingHint && !isMulligan && (() => {
        const inlineChoiceOpts =
          pendingMine &&
          (!pendingMine.ui || pendingMine.ui.kind === 'boardTarget' || pendingMine.ui.kind === 'handPick')
            ? pendingMine.options.filter((o) => o.kind === 'choice')
            : [];
        const hintUi =
          pendingMine?.ui && (pendingMine.ui.kind === 'boardTarget' || pendingMine.ui.kind === 'handPick')
            ? pendingMine.ui
            : null;
        const hasStep = hintUi?.stepIndex != null && hintUi?.stepTotal != null;
        const subtitle = hintUi?.subtitle;
        return (
          <div
            className={`live-floating-hint${inlineChoiceOpts.length > 0 ? ' has-actions' : ''}${hasStep ? ' is-chain-step' : ''}`}
            data-testid="live-floating-hint"
            role="status"
            aria-live="polite"
          >
            {hasStep && (
              <div className="floating-hint-step" data-testid="floating-hint-step">
                Target {hintUi.stepIndex} of {hintUi.stepTotal}
              </div>
            )}
            <div className="floating-hint-title">
              <FormattedDesc text={floatingHint} />
            </div>
            {subtitle && (
              <div className="floating-hint-subtitle" data-testid="floating-hint-subtitle">
                <FormattedDesc text={subtitle} />
              </div>
            )}
            {inlineChoiceOpts.length > 0 && (
              <div className="floating-hint-actions">
                {inlineChoiceOpts.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    className={`floating-hint-action-btn ${opt.key === 'skip:ability' || opt.key === 'skip:chain' ? 'is-skip-ward' : ''}`.trim()}
                    data-testid={`floating-choice-${opt.key}`}
                    onClick={() => dispatchChoice(opt.key)}
                  >
                    {opt.label || opt.key}
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {/* Post-game floating action bar when user dismissed EndModal to view the board */}
      {view && side && view.winner && endDismissed && (
        <SpriteActionButton
          src="/btn-inspect-clean.png"
          label="Show Results"
          testId="btn-end-show-results"
          className="classic-end-return-btn"
          tooltipPlacement="left"
          onClick={() => {
            playUiTabSelect();
            setEndDismissed(false);
          }}
        />
      )}

      {/* Anchored Trick card covering Nest/Castle during targeting/deck/discard, shrinking out before effect */}
      {!isMulligan && <AnchoredTrickOverlay trick={anchoredTrickVisual} cards={cards} />}

      {/* Dedicated Tactile Card Choice Overlays (replacing cyan box options) */}
      {pendingMine && !isMulligan && side && (
        <>
          <SplitCardChoiceOverlay
            pending={pendingMine}
            cards={cards}
            onChoose={dispatchChoice}
            onCancel={handleCancelPlay}
          />
          <DeckPeekReorderOverlay
            pending={pendingMine}
            cards={cards}
            onChoose={dispatchChoice}
            onZoomCard={(k) => setZoomSession({ items: [{ id: `peek:${k}`, key: k }], index: 0 })}
          />
          <FocusedCardPopup
            pending={pendingMine}
            cards={cards}
            onChoose={dispatchChoice}
            onCancel={handleCancelPlay}
            onZoomCard={(k) => setZoomSession({ items: [{ id: `reveal:${k}`, key: k }], index: 0 })}
          />
          <AnchoredBoardPopup
            pending={pendingMine}
            side={side}
            onChoose={dispatchChoice}
            onCancel={handleCancelPlay}
          />
          <WardDiscardOverlay
            pending={pendingMine}
            cards={cards}
            onChoose={dispatchChoice}
            onCancel={handleCancelPlay}
          />
        </>
      )}

      {lethalWardConfirm && (
        <div
          className="choice-overlay-scrim"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm lethal Ward cost"
          data-testid="ward-lethal-confirm"
        >
          <div className="focused-popup-box ward-lethal-box">
            <div className="choice-header-box is-ward-header">
              <div className="ward-discard-title">Pay lethal Ward cost?</div>
              <div className="ward-discard-subtitle">{lethalWardConfirm.label}</div>
            </div>
            <div className="focused-popup-actions">
              <button
                type="button"
                className="choice-action-btn is-primary"
                data-testid="ward-lethal-confirm-btn"
                onClick={() => {
                  const fn = lethalWardConfirm.onConfirm;
                  setLethalWardConfirm(null);
                  fn();
                }}
              >
                Confirm
              </button>
              <button
                type="button"
                className="choice-action-btn is-cancel"
                data-testid="ward-lethal-cancel-btn"
                onClick={() => setLethalWardConfirm(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Deck & Discard pile info modal (or Discard-Picker modal for Necromancer, Revive, etc.) */}
      {(pileModal || discardPickMode) && view && (() => {
        const activeOwner = discardPickMode ? 'me' : pileModal!.owner;
        const activePile = discardPickMode ? 'discard' : pileModal!.pile;
        return (
          <PileInfoModal
            owner={activeOwner}
            pile={activePile}
            view={view}
            cards={cards}
            pickMode={discardPickMode}
            onSwitchPile={(p) => {
              if (!discardPickMode && pileModal) setPileModal({ ...pileModal, pile: p });
            }}
            onZoomCard={(k, idx) => {
              const keys = activeOwner === 'me' ? view.me.discard : view.opp.discard;
              const items: InspectCardItem[] = keys
                .map((dk, i) => ({
                  id: `discard:${activeOwner}:${i}`,
                  key: dk,
                  contextLabel: `${activeOwner === 'me' ? 'Your' : `${view.opp.name}'s`} Discard · ${i + 1}/${keys.length}`,
                }))
                .filter((it) => !!cards[it.key]);
              if (items.length > 0) {
                const startIdx = idx != null && idx >= 0 && idx < items.length ? idx : Math.max(0, items.findIndex((it) => it.key === k));
                setZoomSession({ items, index: startIdx });
              } else {
                setZoomSession({ items: [{ id: `single:${k}`, key: k }], index: 0 });
              }
            }}
            onClose={() => setPileModal(null)}
          />
        );
      })()}

      {/* Full card zoom modal */}
      {zoomSession && zoomSession.items[zoomSession.index] && (() => {
        const cur = resolveLiveInspectItem(
          zoomSession.items[zoomSession.index],
          view,
          displayBoard,
          cards,
          handCostOverrides
        );
        return (
          <ZoomModal
            cardKey={cur.key}
            cards={cards}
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

      {/* End of game modal */}
      {view && side && view.winner && !endDismissed && (() => {
        const storedReplay = getLastCompletedReplay();
        const availableReplay =
          completedReplay && completedReplay.gameId === view.gameId
            ? completedReplay
            : storedReplay && storedReplay.gameId === view.gameId
              ? storedReplay
              : null;
        return (
          <EndModal
            view={view}
            side={side}
            rematch={meta.rematch}
            vsBot={vsBot}
            opponentOnline={meta.opponentOnline}
            postGameSecsLeft={postGameSecsLeft}
            draftView={draftView}
            draftSaved={isDraftDeckSaved}
            onNextUpgrade={() => sendMsg({ type: 'draft_next_phase' })}
            onSaveDraftDeck={handleSaveDraftDeck}
            onReplay={
              availableReplay
                ? () => {
                    const seed = !vsBot ? view.musicSeed : undefined;
                    setActiveReplaySession({
                      replay: availableReplay,
                      perspectiveSide: side,
                      musicSeed: seed,
                      canReturnToGame: true,
                    });
                    setScreen('replay');
                  }
                : undefined
            }
            onRematch={() => sendMsg({ type: 'rematch' })}
            onMenu={() => {
              forgetRoom();
              showMenu();
            }}
            onViewBoard={() => setEndDismissed(true)}
          />
        );
      })()}

      {/* Consolidated in-match Settings popup (Game paused in singleplayer + Now Playing + Volume + Background Play + Concede + Leave to Menu) */}
      {matchMenuOpen && (
        <MatchMenuModal
          canConcede={!!(view && !view.winner)}
          matchActive={!!(view && !view.winner)}
          isSingleplayer={vsBot}
          isSingleplayerPaused={isSingleplayerPaused}
          onConcede={() => sendMsg({ type: 'concede' })}
          onLeaveToMenu={() => {
            if (!view || view.winner) forgetRoom();
            showMenu();
          }}
          onClose={() => setMatchMenuOpen(false)}
        />
      )}

      {/* Trick bounce/pop overlay (above target or center of board) */}
      {trickOverlays.map((t) => {
        const card = cards[t.cardKey];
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

      {/* Drawn card slide + smooth flip overlay */}
      {drawFlies.map((d) => {
        const card = d.cardKey ? cards[d.cardKey] : null;
        return (
          <div
            key={d.id}
            className={`draw-fly-wrapper ${d.isCompactHand ? 'is-compact-hand' : ''}`.trim()}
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
            <div className={`draw-flip-inner ${(d.isMe || d.reveal) && card ? 'flip-reveal' : ''}`}>
              <div className="draw-face draw-face-back">
                <CardBack side={d.side} />
              </div>
              {(d.isMe || d.reveal) && card && (
                <div className="draw-face draw-face-front">
                  <MiniCard card={card} />
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* Discarded card animation overlay (straight from your hand; flip-reveal from either deck) */}
      {discardFlies.map((d) => {
        const card = cards[d.cardKey];
        if (!card) return null;
        return (
          <div
            key={d.id}
            className={`discard-fly-wrapper ${d.fromDeck ? 'from-deck' : 'from-hand'}`}
            data-testid={d.fromDeck ? 'discard-fly-deck' : 'discard-fly-hand'}
            style={{
              left: d.fromX,
              top: d.fromY,
              width: d.width,
              height: d.height,
              ['--dx' as string]: `${d.dx}px`,
              ['--dy' as string]: `${d.dy}px`,
              ['--discard-dur' as string]: `${d.durationMs}ms`,
              ['--draw-dur' as string]: `${d.durationMs}ms`,
            }}
          >
            {d.fromDeck ? (
              <div className="draw-flip-inner flip-reveal">
                <div className="draw-face draw-face-back">
                  <CardBack side={d.side} />
                </div>
                <div className="draw-face draw-face-front">
                  <MiniCard card={card} noCost />
                </div>
              </div>
            ) : (
              <div className="discard-face-direct">
                <MiniCard card={card} noCost />
              </div>
            )}
          </div>
        );
      })}

      {/* Opponent revealed drawn card spotlight (e.g. Trash collector pig) */}
      {revealedDraw && cards[revealedDraw.cardKey] && (
        <div
          key={revealedDraw.id}
          className="revealed-draw-overlay"
          data-testid="revealed-draw-overlay"
          role="status"
          aria-live="polite"
          onClick={() => {
            if (revealedDrawTimerRef.current) clearTimeout(revealedDrawTimerRef.current);
            setRevealedDraw(null);
          }}
        >
          <div className="revealed-draw-badge">
            {revealedDraw.side === 'P' ? 'Pigs' : 'Birds'} drew &amp; revealed
          </div>
          <div className="revealed-draw-card">
            <FullCard card={cards[revealedDraw.cardKey]} />
          </div>
        </div>
      )}

      {/* Recalled card return-to-hand flight overlay (no SFX per spec) */}
      {recallFlies.map((rc) => {
        const card = cards[rc.cardKey];
        if (!card) return null;
        return (
          <div
            key={rc.id}
            className={`recall-fly-card ${rc.vanished ? 'is-vanished' : !rc.toMe ? 'is-compact-opp' : ''}`.trim()}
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
              {rc.toMe ? <MiniCard card={card} /> : <CardBack side={rc.side} />}
            </div>
          </div>
        );
      })}

      {/* Floating combat/trick damage & base heal numbers */}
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

      {roundPopup != null && (
        <div id="round-popup" data-testid="round-popup" role="status" aria-live="polite">
          <div className="round-popup-box">Round {roundPopup}</div>
        </div>
      )}

      {reactSplash && (
        <div id="react-splash">
          {REACT_SPARKLES.map((sp, idx) => (
            <span
              key={idx}
              className="react-sparkle"
              style={{
                ['--tx' as string]: sp.tx,
                ['--ty' as string]: sp.ty,
                ['--sz' as string]: sp.sz,
                ['--col' as string]: sp.col,
                ['--rot' as string]: sp.rot,
                ['--delay' as string]: sp.delay,
              }}
            >
              {sp.glyph}
            </span>
          ))}
          <span className="react-word">REACT!</span>
        </div>
      )}
      {toastMsg && <div id="toast">{toastMsg}</div>}
    </div>
  );
}
