import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import type { Side } from '../game/cards';
import {
  BirdSilhouetteSvg,
  CardBack,
  FullCard,
  MiniCard,
  PigSilhouetteSvg,
  SigilSymbolBadge,
  SnoutIcon,
} from './CardVisuals';
import { MatchMenuModal, useAnimSpeed } from './AudioControlsModal';
import { CoinFlipOverlay } from './CoinFlipOverlay';
import { ZoomModal } from './Modals';
import { SpriteActionButton } from './SpriteActionButton';
import {
  buildCyanNotchPath,
  computeNotifCutoutMetrics,
  NOTIF_CUTOUT_HEIGHT,
} from '../utils/notifGeometry';
import { scaleAnimMs } from '../utils/animSpeed';
import {
  musicEngine,
  playBaseHitSound,
  playCardDrawSound,
  playImpactSound,
  playPiercingBaseImpact,
  playPiercingUnitImpact,
  playReactThunderSound,
  playRoundStartMelody,
  playShieldedHitSounds,
  playSigilPopSound,
  playStatBoostSound,
  playTrickSound,
  playUiDismiss,
  playUiError,
  playUiGenSelect,
  playUiPopupEnter,
  playUiPopupLeave,
  playUiTabSelect,
  playUnitDestroyedSound,
  playUnitPopSound,
} from '../utils/audio';
import { TutorialSpotlight } from './tutorial/TutorialSpotlight';
import { L1_SAY, L2_SAY, L3_SAY, L4_SAY, TUT_WIN_COPY } from './tutorial/tutorialCopy';
import {
  BASE_ANIM,
  LEVEL_3_OPENING_HAND,
  LEVEL_4_OPENING_HAND,
  REACT_SPARKLES,
  SMOKE_PUFFS,
  splitPromptLines,
  TUT_CARDS,
  type DrawFlyFx,
  type FloatDmgFx,
  type PassButtonState,
  type PromptState,
  type ReactButtonState,
  type RecallFlyFx,
  type SmokeFx,
  type SpotlightState,
  type TrickPopFx,
  type TutorialEngineState,
  type TutHandCard,
  type TutSigil,
  type TutUnit,
} from './tutorial/tutorialTypes';
import {
  advanceLevel1,
  advanceLevel2,
  handleL1HandClick,
  handleL1PassClick,
  handleL1SlotClick,
  handleL2HandClick,
  handleL2PassClick,
  handleL2SlotClick,
  handleL2ZoomClosed,
  type TutorialEngineApi,
} from './tutorial/levelRunners';
import {
  advanceLevel3,
  advanceLevel4,
  handleL3HandClick,
  handleL3PassClick,
  handleL3SigilClick,
  handleL3SlotClick,
  handleL3SwapCard,
  handleL3SwapDone,
  handleL3ZoomClosed,
  handleL4HandClick,
  handleL4PassClick,
  handleL4ReactClick,
  handleL4SigilClick,
  handleL4SlotClick,
  handleL4SwapCard,
  handleL4SwapDone,
  handleL4ZoomClosed,
} from './tutorial/levelRunnersAdvanced';

interface TutorialViewProps {
  initialLevel: number;
  onExit: () => void;
}

function createInitialEngineState(lvl: number): TutorialEngineState {
  return {
    level: lvl,
    round: 1,
    step: '',
    processing: false,
    nestHp: lvl === 1 ? 8 : 20,
    castleHp: lvl === 1 ? 8 : 20,
    currentEggs: 1,
    maxEggs: 1,
    botSnouts: 1,
    botHasPassed: false,
    botHandCount: lvl >= 3 ? 4 : 3,
    playerBoard: [null, null, null, null],
    botBoard: [null, null, null, null],
    playerSigils: [null, null],
    botSigils: [null, null],
    hand: [],
    playerDiscard: [],
    botDiscard: [],
    selectedCardKey: null,
    trickContext: { active: false, type: '', step: 0, target1: null },
    awaitingZoomKey: null,
    awaitingZoomHint: null,
    zoomOpenedForKey: null,
    pendingSigilKey: null,
    swapHand: [],
    swapsLeft: 3,
    swapIntroDone: false,
    l3SwapCount: 0,
    l4SwappedKeys: new Set<string>(),
    l1BombLane: 1,
    l1SkateLane: 2,
    l2W: 3,
    l2C: 4,
    l2T: 1,
    l2B: 2,
    l2SpeedChuckLane: 3,
    l3R1Lane: 1,
    l3R2PigLane: 2,
    l3L1: 1,
    l3L2: 2,
    l3L3: 3,
    l3L4: 4,
    l4R2Lane: 1,
    l4R3Lane: 1,
  };
}

export function TutorialView({ initialLevel, onExit }: TutorialViewProps) {
  const animSpeed = useAnimSpeed();
  const animSpeedRef = useRef(animSpeed);
  animSpeedRef.current = animSpeed;

  const [level, setLevel] = useState<number>(() => Math.max(1, Math.min(4, initialLevel || 1)));
  const [roundLabel, setRoundLabel] = useState<string>('Round 1');
  const [isSwapPhase, setIsSwapPhase] = useState<boolean>(false);
  const [prompt, setPrompt] = useState<PromptState>({ lines: [], tapToContinue: false, clickable: false });
  const [hintText, setHintText] = useState<string | null>(null);

  const [nestHp, setNestHp] = useState(8);
  const [castleHp, setCastleHp] = useState(8);
  const [currentEggs, setCurrentEggs] = useState(1);
  const [maxEggs, setMaxEggs] = useState(1);
  const [botSnouts, setBotSnouts] = useState(1);
  const [botHasPassed, setBotHasPassed] = useState(false);
  const [playerDeckCount, setPlayerDeckCount] = useState(40);
  const [botDeckCount, setBotDeckCount] = useState(40);
  const [botHandCount, setBotHandCount] = useState(3);

  const [playerBoard, setPlayerBoard] = useState<(TutUnit | null)[]>([null, null, null, null]);
  const [botBoard, setBotBoard] = useState<(TutUnit | null)[]>([null, null, null, null]);
  const [playerSigils, setPlayerSigils] = useState<(TutSigil | null)[]>([null, null]);
  const [botSigils, setBotSigils] = useState<(TutSigil | null)[]>([null, null]);
  const [hand, setHand] = useState<TutHandCard[]>([]);
  const [playerDiscard, setPlayerDiscard] = useState<string[]>([]);
  const [botDiscard, setBotDiscard] = useState<string[]>([]);

  const [swapHand, setSwapHand] = useState<string[]>([]);
  const [swapsLeft, setSwapsLeft] = useState(3);
  const [swapIntroDone, setSwapIntroDone] = useState(false);

  const [glowLanes, setGlowLanes] = useState<number[]>([]);
  const [targetSlots, setTargetSlots] = useState<string[]>([]);
  const [glowSigilSlots, setGlowSigilSlots] = useState<number[]>([]);
  const [spotlight, setSpotlight] = useState<SpotlightState | null>(null);
  const [passBtn, setPassBtn] = useState<PassButtonState>({ mode: 'inactive', label: 'Pass' });
  const [reactBtn, setReactBtn] = useState<ReactButtonState>({ visible: false, enabled: false });

  const [enteringUnits, setEnteringUnits] = useState<Set<string>>(new Set());
  const [enteringSigils, setEnteringSigils] = useState<Set<string>>(new Set());
  const [bouncedSigils, setBouncedSigils] = useState<Record<string, number>>({});
  const sigilBounceSeqRef = useRef(0);
  const [lungingUnits, setLungingUnits] = useState<Record<string, string>>({});
  const [boostedStats, setBoostedStats] = useState<Record<string, { atk?: boolean; hp?: boolean }>>({});
  const [floatDamages, setFloatDamages] = useState<FloatDmgFx[]>([]);
  const [smokes, setSmokes] = useState<SmokeFx[]>([]);
  const [trickOverlays, setTrickOverlays] = useState<TrickPopFx[]>([]);
  const [drawFlies, setDrawFlies] = useState<DrawFlyFx[]>([]);
  const [recallFlies, setRecallFlies] = useState<RecallFlyFx[]>([]);
  const [hiddenDrawUids, setHiddenDrawUids] = useState<Set<number>>(() => new Set());
  const [roundPopup, setRoundPopup] = useState<number | null>(null);
  const [reactSplash, setReactSplash] = useState(false);
  const [coinOverlay, setCoinOverlay] = useState<{ gameId: string; first: Side } | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [zoomCardKey, setZoomCardKey] = useState<string | null>(null);
  const [pileModal, setPileModal] = useState<{ owner: 'me' | 'opp'; pile: 'discard' | 'deck' } | null>(null);
  const [endResult, setEndResult] = useState<'win' | 'loss' | null>(null);
  const [endDismissed, setEndDismissed] = useState(false);

  // Cyan notification box bottom-left cutout metrics
  const notifShellRef = useRef<HTMLDivElement | null>(null);
  const [notifBoxWidth, setNotifBoxWidth] = useState(360);

  // Mutable engine refs
  const uidRef = useRef(1);
  const fxIdRef = useRef(1);
  const runTokenRef = useRef(0);
  const pausedRef = useRef(false);
  const pauseResolversRef = useRef<(() => void)[]>([]);
  const lpTimerRef = useRef<number | null>(null);
  const lpFiredRef = useRef(false);
  const lpDownAtRef = useRef(0);
  const hintSeqRef = useRef(0);
  const suppressClickUntilRef = useRef(0);
  const roundPopupTimerRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);

  const S = useRef<TutorialEngineState>(createInitialEngineState(1));

  // Sync Settings pause state
  useEffect(() => {
    pausedRef.current = settingsOpen;
    if (!settingsOpen && pauseResolversRef.current.length > 0) {
      const list = pauseResolversRef.current.splice(0, pauseResolversRef.current.length);
      for (const resolve of list) resolve();
    }
  }, [settingsOpen]);

  // Measure cyan box width for exact bottom-left cutout notch
  useEffect(() => {
    const el = notifShellRef.current;
    if (!el) return;
    const update = () => {
      const w = Math.round(el.getBoundingClientRect().width);
      if (w > 0) setNotifBoxWidth(w);
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [isSwapPhase, level]);

  const showOppHandNotch = !isSwapPhase;
  const notifCutoutMetrics = useMemo(() => computeNotifCutoutMetrics(notifBoxWidth), [notifBoxWidth]);
  const notifCutoutPath = useMemo(
    () =>
      showOppHandNotch
        ? buildCyanNotchPath(notifBoxWidth, NOTIF_CUTOUT_HEIGHT, notifCutoutMetrics.cutW, notifCutoutMetrics.cutH)
        : '',
    [showOppHandNotch, notifBoxWidth, notifCutoutMetrics.cutW, notifCutoutMetrics.cutH]
  );

  // Prompt & auto-restoring hint helpers
  const clearHintTimer = useCallback(() => {
    if (hintTimerRef.current) {
      clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    setHintText(null);
  }, []);

  const say = useCallback(
    (text: string, tap = false) => {
      clearHintTimer();
      setPrompt({
        lines: splitPromptLines(text),
        tapToContinue: tap,
        clickable: tap,
      });
    },
    [clearHintTimer]
  );

  const clearPrompt = useCallback(() => {
    clearHintTimer();
    setPrompt({ lines: [], tapToContinue: false, clickable: false });
  }, [clearHintTimer]);

  const flashHint = useCallback((text: string) => {
    hintSeqRef.current += 1;
    playUiError();
    if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    setHintText(text);
    hintTimerRef.current = window.setTimeout(() => {
      setHintText(null);
      hintTimerRef.current = null;
    }, 2400);
  }, []);

  // Pause-aware, animation-speed-scaled sleep
  const waitMs = useCallback(async (baseMs: number, token = runTokenRef.current) => {
    const targetMs = scaleAnimMs(baseMs, animSpeedRef.current);
    let remaining = Math.max(0, targetMs);
    while (remaining > 0) {
      if (token !== runTokenRef.current) return false;
      if (pausedRef.current) {
        await new Promise<void>((resolve) => {
          pauseResolversRef.current.push(resolve);
        });
        continue;
      }
      const chunk = Math.min(remaining, 50);
      const start = performance.now();
      await new Promise((r) => setTimeout(r, chunk));
      if (!pausedRef.current) {
        remaining -= Math.max(chunk, performance.now() - start);
      }
    }
    return token === runTokenRef.current;
  }, []);

  const makeUnit = useCallback((key: string, overrides?: Partial<Pick<TutUnit, 'atk' | 'hp' | 'baseAtk'>>): TutUnit => {
    const c = TUT_CARDS[key];
    const baseAtk = overrides?.baseAtk ?? c?.atk ?? 0;
    return {
      uid: uidRef.current++,
      key,
      atk: overrides?.atk ?? c?.atk ?? 0,
      hp: overrides?.hp ?? c?.hp ?? 1,
      baseAtk,
    };
  }, []);

  const hasEnergize = useCallback(() => {
    return S.current.playerSigils.some((s) => s && s.key === 'energize');
  }, []);

  const hasVengefulCrest = useCallback(() => {
    return S.current.playerSigils.some((s) => s && s.key === 'vengeful_crest');
  }, []);

  const syncBoards = useCallback(() => {
    const st = S.current;
    setPlayerBoard([...st.playerBoard]);
    setBotBoard([...st.botBoard]);
    setPlayerSigils([...st.playerSigils]);
    setBotSigils([...st.botSigils]);
    setHand([...st.hand]);
    setPlayerDiscard([...st.playerDiscard]);
    setBotDiscard([...st.botDiscard]);
    setNestHp(st.nestHp);
    setCastleHp(st.castleHp);
    setCurrentEggs(st.currentEggs);
    setMaxEggs(st.maxEggs);
    setBotSnouts(st.botSnouts);
    setBotHasPassed(st.botHasPassed);
    setBotHandCount(st.botHandCount);
  }, []);

  const clearBoardGuides = useCallback(() => {
    setGlowLanes([]);
    setTargetSlots([]);
    setGlowSigilSlots([]);
    setSpotlight(null);
  }, []);

  const refreshActionButtons = useCallback(
    (mode: 'inactive' | 'active' | 'reactChoice', forceLabel?: 'Pass' | 'Fight!') => {
      if (mode === 'inactive') {
        setPassBtn({
          mode: 'inactive',
          label: S.current.botHasPassed ? 'Fight!' : 'Pass',
        });
        setReactBtn({ visible: false, enabled: false });
        return;
      }
      if (mode === 'reactChoice') {
        // Real-game React entry layout: Fight! (yellow) alongside purple React!
        setPassBtn({ mode: 'yellow', label: 'Fight!' });
        setReactBtn({ visible: true, enabled: true });
        return;
      }
      const canPlayAny = S.current.hand.some((h) => {
        const c = TUT_CARDS[h.key];
        return c && c.cost <= S.current.currentEggs;
      });
      const label: 'Pass' | 'Fight!' = forceLabel || (S.current.botHasPassed ? 'Fight!' : 'Pass');
      const colorMode: 'green' | 'yellow' = !canPlayAny ? 'green' : 'yellow';
      setPassBtn({ mode: colorMode, label });
      setReactBtn({ visible: false, enabled: false });
    },
    []
  );

  const flashEnterUnit = useCallback((slotKey: string) => {
    playUnitPopSound();
    setEnteringUnits((prev) => new Set(prev).add(slotKey));
    const dur = scaleAnimMs(420, animSpeedRef.current);
    setTimeout(() => {
      setEnteringUnits((prev) => {
        const next = new Set(prev);
        next.delete(slotKey);
        return next;
      });
    }, dur);
  }, []);

  const flashEnterSigil = useCallback((sigKey: string) => {
    playSigilPopSound();
    setEnteringSigils((prev) => new Set(prev).add(sigKey));
    const dur = scaleAnimMs(420, animSpeedRef.current);
    setTimeout(() => {
      setEnteringSigils((prev) => {
        const next = new Set(prev);
        next.delete(sigKey);
        return next;
      });
    }, dur);
  }, []);

  const flashStatBoost = useCallback((slotKey: string, opts: { atk?: boolean; hp?: boolean }) => {
    playStatBoostSound();
    setBoostedStats((prev) => ({ ...prev, [slotKey]: opts }));
    const dur = scaleAnimMs(600, animSpeedRef.current);
    setTimeout(() => {
      setBoostedStats((prev) => {
        const next = { ...prev };
        delete next[slotKey];
        return next;
      });
    }, dur);
  }, []);

  const flashHpHit = useCallback((slotKeys: string[]) => {
    if (slotKeys.length === 0) return;
    setBoostedStats((prev) => {
      const next = { ...prev };
      for (const k of slotKeys) next[k] = { ...next[k], hp: true };
      return next;
    });
    const dur = scaleAnimMs(600, animSpeedRef.current);
    setTimeout(() => {
      setBoostedStats((prev) => {
        const next = { ...prev };
        for (const k of slotKeys) delete next[k];
        return next;
      });
    }, dur);
  }, []);

  const spawnFloatDmg = useCallback((elId: string, amount: number, isBase = false, isZero = false, silent = false) => {
    const el = document.getElementById(elId);
    if (!el) return;
    if (!silent && !isZero && amount > 0) {
      if (isBase) playBaseHitSound({ lethal: false, count: 1 });
      else playImpactSound(1);
    }
    const r = el.getBoundingClientRect();
    const id = fxIdRef.current++;
    setFloatDamages((prev) => [
      ...prev,
      { id, x: r.left + r.width / 2, y: r.top + r.height / 2, amount, isBase, isZero },
    ]);
    const dur = scaleAnimMs(1550, animSpeedRef.current);
    setTimeout(() => {
      setFloatDamages((prev) => prev.filter((item) => item.id !== id));
    }, dur);
  }, []);

  const spawnSmoke = useCallback((elId: string, silent = false) => {
    const el = document.getElementById(elId);
    if (!el) return;
    if (!silent) playUnitDestroyedSound([elId.includes('opp') ? 'P' : 'B']);
    const r = el.getBoundingClientRect();
    const id = fxIdRef.current++;
    setSmokes((prev) => [...prev, { id, x: r.left + r.width / 2, y: r.top + r.height / 2 }]);
    const dur = scaleAnimMs(1050, animSpeedRef.current);
    setTimeout(() => {
      setSmokes((prev) => prev.filter((item) => item.id !== id));
    }, dur);
  }, []);

  const spawnTrickPopup = useCallback((cardKey: string, targetElId: string | null) => {
    playTrickSound();
    let x = window.innerWidth / 2;
    let y = window.innerHeight * 0.42;
    const targetEl = targetElId ? document.getElementById(targetElId) : document.getElementById('lanes-grid');
    if (targetEl) {
      const r = targetEl.getBoundingClientRect();
      x = r.left + r.width / 2;
      y = targetElId ? Math.max(82, r.top - 8) : r.top + r.height / 2;
    }
    const id = fxIdRef.current++;
    setTrickOverlays((prev) => [...prev, { id, cardKey, x, y }]);
    const dur = scaleAnimMs(700, animSpeedRef.current);
    setTimeout(() => {
      setTrickOverlays((prev) => prev.filter((t) => t.id !== id));
    }, dur);
  }, []);

  const spawnRecallAnimation = useCallback((entries: { lane: number; key: string }[]) => {
    const oppHandEl =
      document.getElementById('opp-hand-card-0') ||
      document.getElementById('opp-hand-tab') ||
      document.getElementById('opp-deck-slot');
    const dur = scaleAnimMs(BASE_ANIM.RECALL, animSpeedRef.current);
    for (const entry of entries) {
      const fromEl = document.getElementById(`slot-opp-${entry.lane}`);
      if (!fromEl) continue;
      const fr = fromEl.getBoundingClientRect();
      const fromX = fr.left + fr.width / 2;
      const fromY = fr.top + fr.height / 2;
      const fromCardW = Math.max(66, fr.width * 0.94);
      let toX = fromX;
      let toY = 48;
      let cardW = fromCardW;
      let cardH = Math.max(48, cardW * (2.5 / 3.5));
      if (oppHandEl) {
        const or = oppHandEl.getBoundingClientRect();
        toX = or.left + or.width / 2;
        toY = or.top + or.height / 2;
        if (oppHandEl.id === 'opp-hand-card-0' && or.width > 0 && or.height > 0) {
          cardW = or.width;
          cardH = or.height;
        }
      }
      const startScale = cardW > 0 && fromCardW > 0 ? Math.max(0.65, Math.min(2.4, fromCardW / cardW)) : 1;
      const id = fxIdRef.current++;
      setRecallFlies((prev) => [
        ...prev,
        {
          id,
          side: 'P',
          toMe: false,
          cardKey: entry.key,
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
      window.setTimeout(() => {
        setRecallFlies((prev) => prev.filter((r) => r.id !== id));
      }, dur + 12);
    }
  }, []);

  const spawnDrawAnimation = useCallback(
    (items: { uid: number; key: string | null; isMe: boolean; side: Side }[], isSor = false) => {
      if (items.length === 0) return;
      const dur = scaleAnimMs(isSor ? BASE_ANIM.DRAW_SOR : BASE_ANIM.DRAW, animSpeedRef.current);
      const staggerStep = isSor ? 0 : scaleAnimMs(250, animSpeedRef.current);

      const myUids = items.filter((it) => it.isMe).map((it) => it.uid);
      if (myUids.length > 0) {
        setHiddenDrawUids((prev) => {
          const next = new Set(prev);
          for (const uid of myUids) next.add(uid);
          return next;
        });
      }

      const launch = () => {
        const myDeckEl = document.getElementById('me-deck-slot');
        const oppDeckEl = document.getElementById('opp-deck-slot');
        const handEl = document.getElementById('player-hand');
        const totalHand = S.current.hand.length;

        items.forEach((ev, idx) => {
          const deckEl = ev.isMe ? myDeckEl : oppDeckEl;
          if (!deckEl) {
            if (ev.isMe) {
              setHiddenDrawUids((prev) => {
                const next = new Set(prev);
                next.delete(ev.uid);
                return next;
              });
            }
            return;
          }
          const dr = deckEl.getBoundingClientRect();
          const fromX = dr.left + dr.width / 2;
          const fromY = dr.top + dr.height / 2;

          let toX = fromX;
          let toY = ev.isMe ? fromY + 110 : fromY - 65;
          let cardW = Math.max(76, dr.width * 1.15);
          let cardH = cardW * (2.5 / 3.5);

          if (ev.isMe && handEl) {
            const domSlot = document.getElementById(`tut-hand-${ev.uid}`);
            if (domSlot) {
              const cr = domSlot.getBoundingClientRect();
              cardW = cr.width;
              cardH = cr.height;
              toX = cr.left + cr.width / 2;
              toY = cr.top + cr.height / 2;
            } else {
              const hr = handEl.getBoundingClientRect();
              const cols = totalHand > 8 ? 5 : 4;
              cardW = (hr.width - (cols - 1) * 6) / cols;
              cardH = cardW * (2.5 / 3.5);
              const slotIdx = Math.max(0, S.current.hand.findIndex((c) => c.uid === ev.uid));
              const col = slotIdx % cols;
              const row = Math.floor(slotIdx / cols);
              toX = hr.left + col * (cardW + 6) + cardW / 2;
              toY = hr.top + 8 + row * (cardH + 6) + cardH / 2;
            }
          }

          const id = fxIdRef.current++;
          const stagger = idx * staggerStep;
          window.setTimeout(() => {
            playCardDrawSound();
            setDrawFlies((prev) => [
              ...prev,
              {
                id,
                uid: ev.uid,
                side: ev.side,
                isMe: ev.isMe,
                cardKey: ev.key,
                fromX,
                fromY,
                dx: toX - fromX,
                dy: toY - fromY,
                width: cardW,
                height: cardH,
                durationMs: dur,
              },
            ]);
            window.setTimeout(() => {
              setDrawFlies((prev) => prev.filter((d) => d.id !== id));
              if (ev.isMe) {
                setHiddenDrawUids((prev) => {
                  const next = new Set(prev);
                  next.delete(ev.uid);
                  return next;
                });
              }
            }, dur + 30);
          }, stagger);
        });
      };

      requestAnimationFrame(() => requestAnimationFrame(launch));
    },
    []
  );

  const triggerRoundPopup = useCallback((roundNum: number) => {
    setRoundLabel(`Round ${roundNum}`);
    playRoundStartMelody();
    setRoundPopup(roundNum);
    if (roundPopupTimerRef.current) clearTimeout(roundPopupTimerRef.current);
    const dur = scaleAnimMs(1250, animSpeedRef.current);
    roundPopupTimerRef.current = window.setTimeout(() => setRoundPopup(null), dur);
    musicEngine.enterRoundMusic(
      `tutorial-${S.current.level}`,
      roundNum,
      S.current.nestHp <= 5 || S.current.castleHp <= 5,
      'combat'
    );
  }, []);

  const triggerReactSplash = useCallback(async () => {
    const token = runTokenRef.current;
    playReactThunderSound();
    setReactSplash(true);
    musicEngine.enterReactMusicDelayed(`tutorial-${S.current.level}`, 980, S.current.maxEggs);
    const ok = await waitMs(1020, token);
    setReactSplash(false);
    return ok;
  }, [waitMs]);

  const triggerCoinFlip = useCallback((first: Side) => {
    setCoinOverlay({ gameId: `tut-${S.current.level}-${runTokenRef.current}-${Date.now()}`, first });
  }, []);

  const setHandKeys = useCallback(
    (keys: string[], playDraw = true, sor = true) => {
      const prevHand = [...S.current.hand];
      const usedPrev = new Set<number>();
      const newlyDrawn: TutHandCard[] = [];
      const nextHand: TutHandCard[] = keys.map((key) => {
        const existingIdx = prevHand.findIndex((h, idx) => h.key === key && !usedPrev.has(idx));
        if (existingIdx >= 0) {
          usedPrev.add(existingIdx);
          return prevHand[existingIdx];
        }
        const created: TutHandCard = { uid: uidRef.current++, key };
        newlyDrawn.push(created);
        return created;
      });
      S.current.hand = nextHand;
      syncBoards();
      if (playDraw && newlyDrawn.length > 0) {
        setPlayerDeckCount((c) => Math.max(0, c - newlyDrawn.length));
        const drawEvents: { uid: number; key: string | null; isMe: boolean; side: Side }[] = newlyDrawn.map((c) => ({
          uid: c.uid,
          key: c.key,
          isMe: true,
          side: 'B',
        }));
        if (sor && S.current.level >= 2) {
          setBotDeckCount((c) => Math.max(0, c - 1));
          S.current.botHandCount += 1;
          setBotHandCount(S.current.botHandCount);
          drawEvents.push({ uid: 0, key: null, isMe: false, side: 'P' });
        }
        spawnDrawAnimation(drawEvents, sor);
      }
    },
    [spawnDrawAnimation, syncBoards]
  );

  const pushHandKey = useCallback(
    (key: string, sor = false) => {
      const created: TutHandCard = { uid: uidRef.current++, key };
      S.current.hand = [...S.current.hand, created];
      setPlayerDeckCount((c) => Math.max(0, c - 1));
      const drawEvents: { uid: number; key: string | null; isMe: boolean; side: Side }[] = [
        { uid: created.uid, key: created.key, isMe: true, side: 'B' },
      ];
      if (sor && S.current.level >= 2) {
        setBotDeckCount((c) => Math.max(0, c - 1));
        S.current.botHandCount += 1;
        drawEvents.push({ uid: 0, key: null, isMe: false, side: 'P' });
      }
      syncBoards();
      spawnDrawAnimation(drawEvents, sor);
    },
    [spawnDrawAnimation, syncBoards]
  );

  const removeHandKey = useCallback(
    (key: string) => {
      const idx = S.current.hand.findIndex((h) => h.key === key);
      if (idx >= 0) {
        S.current.hand = [...S.current.hand.slice(0, idx), ...S.current.hand.slice(idx + 1)];
        syncBoards();
      }
    },
    [syncBoards]
  );

  const spotlightHandKeys = useCallback((keys: string | string[]) => {
    const list = Array.isArray(keys) ? keys : [keys];
    const selectors: string[] = [];
    for (const key of list) {
      const idx = S.current.hand.findIndex((h) => h.key === key);
      if (idx >= 0) selectors.push(`#tut-hand-${S.current.hand[idx].uid}`);
    }
    if (selectors.length > 0) {
      setSpotlight({ selectors, interactive: true });
    }
  }, []);

  const setAwaitingZoom = useCallback((cardKey: string, hint: string, selector: string | string[]) => {
    S.current.awaitingZoomKey = cardKey;
    S.current.awaitingZoomHint = hint;
    const selectors = Array.isArray(selector) ? selector : [selector];
    if (selectors.length > 0) {
      setSpotlight({ selectors, interactive: true });
    }
  }, []);

  const discardUnit = useCallback(
    (owner: 'me' | 'opp', lane: number, silent = false) => {
      const arr = owner === 'me' ? S.current.playerBoard : S.current.botBoard;
      const u = arr[lane - 1];
      if (!u) return;
      if (owner === 'me') S.current.playerDiscard = [...S.current.playerDiscard, u.key];
      else S.current.botDiscard = [...S.current.botDiscard, u.key];
      arr[lane - 1] = null;
      spawnSmoke(`slot-${owner}-${lane}`, silent);
    },
    [spawnSmoke]
  );

  const destroyBatch = useCallback(
    async (targets: { owner: 'me' | 'opp'; lane: number }[], token: number) => {
      if (targets.length === 0) return true;
      const sides: Side[] = [];
      for (const t of targets) {
        const arr = t.owner === 'me' ? S.current.playerBoard : S.current.botBoard;
        if (!arr[t.lane - 1]) continue;
        sides.push(t.owner === 'me' ? 'B' : 'P');
        discardUnit(t.owner, t.lane, true);
      }
      const destroyDur = sides.length > 0 ? playUnitDestroyedSound(sides) : 0;
      syncBoards();
      return waitMs(Math.max(BASE_ANIM.DESTROY, destroyDur), token);
    },
    [discardUnit, syncBoards, waitMs]
  );

  // Strictly NO Bird/Pig cheer SFX in Tutorial
  const damageBase = useCallback(
    (owner: 'me' | 'opp', amount: number, silent = false) => {
      if (amount <= 0) return 0;
      const prev = owner === 'me' ? S.current.nestHp : S.current.castleHp;
      const next = Math.max(0, prev - amount);
      if (owner === 'me') S.current.nestHp = next;
      else S.current.castleHp = next;
      spawnFloatDmg(owner === 'me' ? 'me-struct' : 'opp-struct', amount, true, false, true);
      let dur = 0;
      if (!silent) {
        dur = playBaseHitSound({ lethal: next === 0, count: 1 });
      }
      if (prev > 0 && next === 0) spawnSmoke(owner === 'me' ? 'me-struct' : 'opp-struct', true);
      syncBoards();
      return dur;
    },
    [spawnFloatDmg, spawnSmoke, syncBoards]
  );

  const showEnd = useCallback(
    (isWin: boolean) => {
      clearBoardGuides();
      clearHintTimer();
      setEndResult(isWin ? 'win' : 'loss');
      musicEngine.playGameOverMusic(`tutorial-${S.current.level}`, isWin ? 'B' : 'P');
    },
    [clearBoardGuides, clearHintTimer]
  );

  const getEmptyBotLane = useCallback((excluded: number[] = []) => {
    return [1, 2, 3, 4].find((l) => !S.current.botBoard[l - 1] && !excluded.includes(l)) ?? null;
  }, []);

  const getOpenPlayerLanes = useCallback(() => {
    return [1, 2, 3, 4].filter((l) => !S.current.playerBoard[l - 1]);
  }, []);

  const setupRoundResources = useCallback(
    (round: number) => {
      const st = S.current;
      st.round = round;
      st.maxEggs = round;
      st.currentEggs = round;
      st.botSnouts = round;
      st.selectedCardKey = null;
      st.pendingSigilKey = null;
      st.trickContext = { active: false, type: '', step: 0, target1: null };
      st.botHasPassed = false;
      clearBoardGuides();
      clearPrompt();
      syncBoards();
      refreshActionButtons('inactive');
      triggerRoundPopup(round);
    },
    [clearBoardGuides, clearPrompt, refreshActionButtons, syncBoards, triggerRoundPopup]
  );

  const playBotAction = useCallback(
    async (
      action: 'play' | 'pass',
      lane?: number | null,
      cardKey?: string,
      overrides?: Partial<Pick<TutUnit, 'atk' | 'hp' | 'baseAtk'>>
    ) => {
      const token = runTokenRef.current;
      const st = S.current;
      st.processing = true;
      clearBoardGuides();
      refreshActionButtons('inactive');

      if (!(await waitMs(580, token))) return false;

      if (action === 'play' && lane && cardKey) {
        const card = TUT_CARDS[cardKey];
        if (st.level >= 2 && card) {
          st.botSnouts = Math.max(0, st.botSnouts - card.cost);
        }
        st.botBoard[lane - 1] = makeUnit(cardKey, overrides);
        st.botHasPassed = false;
        st.botHandCount = Math.max(0, st.botHandCount - 1);
        syncBoards();
        flashEnterUnit(`opp:${lane}`);
        if (overrides?.atk && card?.atk != null && overrides.atk > card.atk) {
          flashStatBoost(`opp:${lane}`, { atk: true });
        }
        if (!(await waitMs(Math.max(BASE_ANIM.UNIT_ENTER, 500), token))) return false;
      } else if (action === 'pass') {
        st.botHasPassed = true;
        syncBoards();
      }

      st.processing = false;
      return true;
    },
    [clearBoardGuides, flashEnterUnit, flashStatBoost, makeUnit, refreshActionButtons, syncBoards, waitMs]
  );

  const animateLaneAttack = useCallback(
    async (
      lane: number,
      dmgToMe: number,
      dmgToOpp: number,
      options?: {
        piercingToCastle?: number;
        shieldedMe?: boolean;
        shieldedOpp?: boolean;
      }
    ) => {
      const token = runTokenRef.current;
      const pU = S.current.playerBoard[lane - 1];
      const bU = S.current.botBoard[lane - 1];
      const pCanAtk = !!(pU && pU.atk + (hasEnergize() ? 3 : 0) > 0);
      const bCanAtk = !!(bU && bU.atk > 0);
      if (!pCanAtk && !bCanAtk) return true;

      const lunges: Record<string, string> = {};
      if (pU && bU) {
        if (pCanAtk) lunges[`me:${lane}`] = 'headbutt-up';
        if (bCanAtk) lunges[`opp:${lane}`] = 'headbutt-down';
      } else if (pU && pCanAtk) {
        lunges[`me:${lane}`] = 'headbutt-castle';
      } else if (bU && bCanAtk) {
        lunges[`opp:${lane}`] = 'headbutt-nest';
      }
      setLungingUnits(lunges);

      if (!(await waitMs(150, token))) return false;

      let immediateSfxMs = 0;
      let elapsedAfterImpactMs = 0;
      const pierceCarry = options?.piercingToCastle ?? 0;

      if (pU && bU) {
        const oppHitsMe = bCanAtk && dmgToMe > 0;
        const meHitsOpp = pCanAtk && dmgToOpp > 0;
        if (oppHitsMe) spawnFloatDmg(`slot-me-${lane}`, dmgToMe, false, false, true);
        if (meHitsOpp) spawnFloatDmg(`slot-opp-${lane}`, dmgToOpp, false, false, true);

        const shieldedCount = (options?.shieldedOpp && pCanAtk ? 1 : 0) + (options?.shieldedMe && bCanAtk ? 1 : 0);
        if (pierceCarry > 0 && meHitsOpp) {
          immediateSfxMs = Math.max(
            immediateSfxMs,
            playPiercingUnitImpact({ unitCount: 1, shieldedUnitCount: options?.shieldedOpp ? 1 : 0 })
          );
          if (oppHitsMe) immediateSfxMs = Math.max(immediateSfxMs, playImpactSound(1));
        } else if (shieldedCount > 0) {
          immediateSfxMs = Math.max(immediateSfxMs, playShieldedHitSounds(shieldedCount));
          const unshieldedHits = (oppHitsMe && !options?.shieldedMe ? 1 : 0) + (meHitsOpp && !options?.shieldedOpp ? 1 : 0);
          if (unshieldedHits > 0) immediateSfxMs = Math.max(immediateSfxMs, playImpactSound(unshieldedHits));
        } else {
          const hitCount = (oppHitsMe ? 1 : 0) + (meHitsOpp ? 1 : 0);
          if (hitCount > 0) immediateSfxMs = Math.max(immediateSfxMs, playImpactSound(hitCount));
        }
      } else if (pU && pCanAtk) {
        if (dmgToOpp > 0) {
          immediateSfxMs = Math.max(immediateSfxMs, damageBase('opp', dmgToOpp));
        }
      } else if (bU && bCanAtk) {
        if (dmgToMe > 0) {
          immediateSfxMs = Math.max(immediateSfxMs, damageBase('me', dmgToMe));
        }
      }

      let trailingSfxRemainingMs = immediateSfxMs;
      if (pierceCarry > 0 && pU && bU && S.current.castleHp > 0) {
        if (!(await waitMs(120, token))) return false;
        elapsedAfterImpactMs += 120;
        trailingSfxRemainingMs = Math.max(0, trailingSfxRemainingMs - 120);
        const willBeLethal = S.current.castleHp - pierceCarry <= 0;
        damageBase('opp', pierceCarry, true);
        const { auraDurationMs, baseHitDurationMs } = playPiercingBaseImpact({
          lethal: willBeLethal,
          shielded: false,
          baseCount: 1,
        });
        trailingSfxRemainingMs = Math.max(trailingSfxRemainingMs, auraDurationMs, baseHitDurationMs);
      }

      const baseAttackWait = Math.max(0, BASE_ANIM.ATTACK - 150 - elapsedAfterImpactMs);
      const fullAttackWait = Math.max(baseAttackWait, trailingSfxRemainingMs);
      const lungeResetDelay = Math.min(baseAttackWait, fullAttackWait);
      if (lungeResetDelay > 0 && !(await waitMs(lungeResetDelay, token))) return false;
      setLungingUnits({});
      if (fullAttackWait > lungeResetDelay && !(await waitMs(fullAttackWait - lungeResetDelay, token))) return false;
      return true;
    },
    [damageBase, hasEnergize, spawnFloatDmg, waitMs]
  );

  // One-way Bonus Attack for Flood of Hatchlings
  const runBonusAttack = useCallback(
    async (lane: number, token: number) => {
      const st = S.current;
      const pU = st.playerBoard[lane - 1];
      if (!pU) return true;
      const bU = st.botBoard[lane - 1];
      const dmg = Math.max(0, pU.atk + (hasEnergize() ? 3 : 0));
      setLungingUnits({ [`me:${lane}`]: bU ? 'headbutt-up' : 'headbutt-castle' });
      if (!(await waitMs(150, token))) return false;

      if (bU) {
        const isShielded = TUT_CARDS[bU.key]?.traits.includes('shielded');
        const dealt = Math.max(0, dmg - (isShielded ? 1 : 0));
        spawnFloatDmg(`slot-opp-${lane}`, dealt, false, dealt === 0, true);
        if (isShielded) playShieldedHitSounds(1);
        else playImpactSound(1);
        bU.hp = Math.max(0, bU.hp - dealt);
        if (bU.hp > 0) flashHpHit([`opp:${lane}`]);
      } else {
        damageBase('opp', dmg);
      }
      syncBoards();
      if (!(await waitMs(Math.max(120, BASE_ANIM.ATTACK - 150), token))) return false;
      setLungingUnits({});

      if (bU && bU.hp <= 0) {
        if (!(await destroyBatch([{ owner: 'opp', lane }], token))) return false;
      }
      return waitMs(BASE_ANIM.LANE, token);
    },
    [damageBase, destroyBatch, flashHpHit, hasEnergize, spawnFloatDmg, syncBoards, waitMs]
  );

  // Unified, engine-verified combat resolver for all 4 levels
  const runCombat = useCallback(
    async (token: number) => {
      const st = S.current;
      st.processing = true;
      clearBoardGuides();
      clearPrompt();
      refreshActionButtons('inactive');
      musicEngine.enterCombatMusic(
        `tutorial-${st.level}`,
        st.round,
        st.nestHp <= 5 || st.castleHp <= 5
      );

      const energizeOn = hasEnergize();
      const crestOn = hasVengefulCrest();

      for (let lane = 1; lane <= 4; lane++) {
        const pU = st.playerBoard[lane - 1];
        const bU = st.botBoard[lane - 1];
        if (!pU && !bU) continue;

        const rawPDmg = pU ? Math.max(0, pU.atk + (energizeOn ? 3 : 0)) : 0;
        const rawBDmg = bU ? Math.max(0, bU.atk) : 0;
        if (rawPDmg <= 0 && rawBDmg <= 0) continue;

        const pCard = pU ? TUT_CARDS[pU.key] : null;
        const bCard = bU ? TUT_CARDS[bU.key] : null;
        const pShielded = !!pCard?.traits.includes('shielded');
        const bShielded = !!bCard?.traits.includes('shielded');
        const pPiercing = !!pCard?.traits.includes('piercing');

        const dmgToOpp = pU && bU ? Math.max(0, rawPDmg - (bShielded ? 1 : 0)) : rawPDmg;
        const dmgToMe = pU && bU ? Math.max(0, rawBDmg - (pShielded ? 1 : 0)) : rawBDmg;
        const pierceToCastle = pU && bU && pPiercing ? rawPDmg : 0;

        if (
          !(await animateLaneAttack(lane, dmgToMe, dmgToOpp, {
            piercingToCastle: pierceToCastle,
            shieldedMe: pShielded,
            shieldedOpp: bShielded,
          }))
        ) {
          return false;
        }

        const dying: { owner: 'me' | 'opp'; lane: number }[] = [];
        const survivedHit: string[] = [];
        let silverDied = false;
        let boomDied = false;
        let birdDied = false;

        if (pU && bU) {
          pU.hp = Math.max(0, pU.hp - dmgToMe);
          bU.hp = Math.max(0, bU.hp - dmgToOpp);
          if (pU.hp <= 0) {
            dying.push({ owner: 'me', lane });
            birdDied = true;
            if (pU.key === 'hatchling_silver') silverDied = true;
          } else if (dmgToMe > 0) {
            survivedHit.push(`me:${lane}`);
          }
          if (bU.hp <= 0) {
            dying.push({ owner: 'opp', lane });
            if (bU.key === 'boom_pig') boomDied = true;
          } else if (dmgToOpp > 0) {
            survivedHit.push(`opp:${lane}`);
          }
        }

        if (survivedHit.length > 0) flashHpHit(survivedHit);
        syncBoards();

        if (dying.length > 0) {
          if (!(await destroyBatch(dying, token))) return false;

          // Hatchling Silver Finale: make a 7|5 bird here
          if (silverDied && !st.playerBoard[lane - 1]) {
            st.playerBoard[lane - 1] = makeUnit('bird_7_5');
            syncBoards();
            flashEnterUnit(`me:${lane}`);
            if (!(await waitMs(BASE_ANIM.UNIT_ENTER, token))) return false;
          }

          // Boom pig Finale: deal -1 Hp to everything (units + Nest + Castle)
          if (boomDied) {
            const d1 = damageBase('me', 1);
            const d2 = damageBase('opp', 1);
            if (!(await waitMs(Math.max(BASE_ANIM.HIT, d1, d2), token))) return false;
          }

          // Vengeful Crest: after a bird is destroyed, deal -2 Hp to the Castle
          if (birdDied && crestOn && st.castleHp > 0) {
            const bDur = damageBase('opp', 2);
            if (!(await waitMs(Math.max(BASE_ANIM.HIT, bDur), token))) return false;
          }
        }

        if (st.castleHp <= 0 || st.nestHp <= 0) {
          st.processing = false;
          showEnd(st.castleHp <= 0);
          return false;
        }
        if (!(await waitMs(BASE_ANIM.LANE, token))) return false;
      }

      // End-of-round temporary Atk reversion (e.g. Stick pig +2 Atk this round)
      let revertedAny = false;
      for (let i = 0; i < 4; i++) {
        const bu = st.botBoard[i];
        if (bu && bu.key === 'stick_pig' && bu.baseAtk != null && bu.atk !== bu.baseAtk) {
          bu.atk = bu.baseAtk;
          revertedAny = true;
        }
      }
      if (revertedAny) syncBoards();

      // End-of-round Sigil countdowns & expiry
      const bounced: Record<string, number> = {};
      let anyExpiring = false;
      for (let i = 0; i < 2; i++) {
        const ps = st.playerSigils[i];
        if (ps) {
          ps.cd = Math.max(0, ps.cd - 1);
          bounced[`me:${i}`] = ++sigilBounceSeqRef.current;
          if (ps.cd <= 0) anyExpiring = true;
        }
        const bs = st.botSigils[i];
        if (bs) {
          bs.cd = Math.max(0, bs.cd - 1);
          bounced[`opp:${i}`] = ++sigilBounceSeqRef.current;
          if (bs.cd <= 0) anyExpiring = true;
        }
      }
      if (Object.keys(bounced).length > 0) {
        syncBoards();
        setBouncedSigils((prev) => ({ ...prev, ...bounced }));
        if (!(await waitMs(anyExpiring ? 600 : 500, token))) return false;
        setBouncedSigils({});
        if (anyExpiring) {
          for (let i = 0; i < 2; i++) {
            const ps = st.playerSigils[i];
            if (ps && ps.cd <= 0) {
              st.playerDiscard = [...st.playerDiscard, ps.key];
              st.playerSigils[i] = null;
            }
            const bs = st.botSigils[i];
            if (bs && bs.cd <= 0) {
              st.botDiscard = [...st.botDiscard, bs.key];
              st.botSigils[i] = null;
            }
          }
          syncBoards();
        }
      }

      st.botHasPassed = false;
      st.processing = false;
      syncBoards();
      refreshActionButtons('inactive');
      return true;
    },
    [
      animateLaneAttack,
      clearBoardGuides,
      clearPrompt,
      damageBase,
      destroyBatch,
      flashEnterUnit,
      flashHpHit,
      hasEnergize,
      hasVengefulCrest,
      makeUnit,
      refreshActionButtons,
      showEnd,
      syncBoards,
      waitMs,
    ]
  );

  // Build stable API facade for level runners
  const getApi = useCallback((): TutorialEngineApi => {
    return {
      st: S.current,
      getToken: () => runTokenRef.current,
      say,
      clearPrompt,
      flashHint,
      syncBoards,
      clearBoardGuides,
      setGlowLanes,
      setTargetSlots,
      setGlowSigilSlots,
      setSpotlight,
      spotlightHandKeys,
      refreshActionButtons,
      waitMs,
      triggerRoundPopup,
      triggerReactSplash,
      triggerCoinFlip,
      makeUnit,
      setHandKeys,
      pushHandKey,
      removeHandKey,
      playBotAction,
      flashEnterUnit,
      flashEnterSigil,
      flashStatBoost,
      flashHpHit,
      spawnFloatDmg,
      spawnTrickPopup,
      spawnRecallAnimation,
      damageBase,
      discardUnit,
      destroyBatch,
      runCombat,
      runBonusAttack,
      showEnd,
      setSwapMode: setIsSwapPhase,
      setRoundLabel,
      setSwapUi: (h, left, introDone) => {
        setSwapHand(h);
        setSwapsLeft(left);
        setSwapIntroDone(introDone);
      },
      setBotHandCount,
      getEmptyBotLane,
      getOpenPlayerLanes,
      setAwaitingZoom,
      setupRoundResources,
    };
  }, [
    clearBoardGuides,
    clearPrompt,
    damageBase,
    destroyBatch,
    discardUnit,
    flashEnterSigil,
    flashEnterUnit,
    flashHint,
    flashHpHit,
    flashStatBoost,
    getEmptyBotLane,
    getOpenPlayerLanes,
    makeUnit,
    playBotAction,
    pushHandKey,
    refreshActionButtons,
    removeHandKey,
    runBonusAttack,
    runCombat,
    say,
    setAwaitingZoom,
    setHandKeys,
    setupRoundResources,
    showEnd,
    spawnFloatDmg,
    spawnRecallAnimation,
    spawnTrickPopup,
    spotlightHandKeys,
    syncBoards,
    triggerCoinFlip,
    triggerReactSplash,
    triggerRoundPopup,
    waitMs,
  ]);

  // =========================================================================
  // LEVEL INITIALIZATION
  // =========================================================================
  const initLevel = useCallback(
    (lvl: number) => {
      runTokenRef.current += 1;
      const clamped = Math.max(1, Math.min(4, lvl));
      setLevel(clamped);
      setEndResult(null);
      setEndDismissed(false);
      setSettingsOpen(false);
      setZoomCardKey(null);
      setPileModal(null);
      clearBoardGuides();
      clearHintTimer();
      setEnteringUnits(new Set());
      setDrawFlies([]);
      setRecallFlies([]);
      setHiddenDrawUids(new Set());
      setEnteringSigils(new Set());
      setBouncedSigils({});
      setLungingUnits({});
      setBoostedStats({});
      setFloatDamages([]);
      setSmokes([]);
      setTrickOverlays([]);
      setRoundPopup(null);
      setReactSplash(false);
      setCoinOverlay(null);

      const st = createInitialEngineState(clamped);
      S.current = st;

      setPlayerDeckCount(clamped >= 3 ? 36 : 40);
      setBotDeckCount(clamped >= 3 ? 36 : 40);
      setBotHandCount(st.botHandCount);
      refreshActionButtons('inactive');

      if (clamped >= 3) {
        musicEngine.enterMulliganMusic(`tutorial-${clamped}`, 'B');
      } else {
        musicEngine.enterRoundMusic(`tutorial-${clamped}`, 1, false, 'direct');
      }

      if (clamped === 1) {
        setIsSwapPhase(false);
        setRoundLabel('Round 1');
        st.step = 'L1_START';
        say(L1_SAY.START, true);
      } else if (clamped === 2) {
        setIsSwapPhase(false);
        setRoundLabel('Round 1');
        st.step = 'L2_START';
        say(L2_SAY.START, true);
      } else if (clamped === 3) {
        setIsSwapPhase(true);
        setRoundLabel('Starting Hand');
        const opening = [...LEVEL_3_OPENING_HAND];
        st.swapHand = opening;
        st.swapsLeft = 3;
        st.swapIntroDone = false;
        st.step = 'L3_OH_INTRO';
        setSwapHand(opening);
        setSwapsLeft(3);
        setSwapIntroDone(false);
        say(L3_SAY.OH_INTRO, true);
      } else {
        setIsSwapPhase(true);
        setRoundLabel('Starting Hand');
        const opening = [...LEVEL_4_OPENING_HAND];
        st.swapHand = opening;
        st.swapsLeft = 3;
        st.swapIntroDone = true;
        st.step = 'L4_OH_SWAP';
        setSwapHand(opening);
        setSwapsLeft(3);
        setSwapIntroDone(true);
        setCoinOverlay({ gameId: `tut-4-${runTokenRef.current}`, first: 'P' });
        say(L4_SAY.OH_SWAP, false);
      }

      syncBoards();
    },
    [clearBoardGuides, clearHintTimer, refreshActionButtons, say, syncBoards]
  );

  useEffect(() => {
    initLevel(initialLevel);
    return () => {
      runTokenRef.current += 1;
      if (roundPopupTimerRef.current) clearTimeout(roundPopupTimerRef.current);
      if (lpTimerRef.current) clearTimeout(lpTimerRef.current);
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
      musicEngine.resetMatchSession();
      musicEngine.enterMainMenuMusic();
    };
  }, [initialLevel, initLevel]);

  // =========================================================================
  // USER INTERACTION ROUTERS
  // =========================================================================
  const advanceTutorial = useCallback(async () => {
    const st = S.current;
    if (st.processing || !prompt.clickable) return;
    playUiTabSelect();
    const api = getApi();
    if (st.level === 1) await advanceLevel1(api);
    else if (st.level === 2) await advanceLevel2(api);
    else if (st.level === 3) await advanceLevel3(api);
    else if (st.level === 4) await advanceLevel4(api);
  }, [getApi, prompt.clickable]);

  const openZoom = useCallback((cardKey: string) => {
    const st = S.current;
    setZoomCardKey(cardKey);
    if (st.awaitingZoomKey === cardKey) {
      setSpotlight(null);
      st.awaitingZoomKey = null;
      st.awaitingZoomHint = null;
      st.zoomOpenedForKey = cardKey;
    }
  }, []);

  const closeZoom = useCallback(() => {
    const st = S.current;
    const closedFor = st.zoomOpenedForKey;
    setZoomCardKey(null);
    if (!closedFor) return;
    st.zoomOpenedForKey = null;
    const api = getApi();
    if (st.level === 2) handleL2ZoomClosed(api, closedFor);
    else if (st.level === 3) handleL3ZoomClosed(api, closedFor);
    else if (st.level === 4) handleL4ZoomClosed(api, closedFor);
  }, [getApi]);

  const handleSwapClick = (idx: number) => {
    const st = S.current;
    if (st.processing) return;
    const api = getApi();
    const swapped = st.level === 3 ? handleL3SwapCard(api, idx) : handleL4SwapCard(api, idx);
    if (swapped) playUiGenSelect();
  };

  const handleSwapDoneClick = async () => {
    const st = S.current;
    if (st.processing) return;
    const api = getApi();
    if (st.level === 3) {
      if (st.step === 'L3_OH_DONE') playUiDismiss();
      handleL3SwapDone(api);
    } else if (st.level === 4) {
      if (st.step === 'L4_OH_DONE') playUiDismiss();
      await handleL4SwapDone(api);
    }
  };

  const handleHandClick = async (cardKey: string) => {
    const st = S.current;
    if (st.processing) return;
    if (lpDownAtRef.current > 0 && Date.now() - lpDownAtRef.current >= 240) return;
    if (prompt.clickable) {
      flashHint('Tap the prompt box above to continue!');
      return;
    }
    if (st.awaitingZoomKey) {
      flashHint(st.awaitingZoomHint || 'Press and hold the card to read it first!');
      return;
    }
    if (st.trickContext.active) {
      flashHint('Finish choosing your target on the board!');
      return;
    }
    const hintBefore = hintSeqRef.current;
    const api = getApi();
    if (st.level === 1) handleL1HandClick(api, cardKey);
    else if (st.level === 2) handleL2HandClick(api, cardKey);
    else if (st.level === 3) handleL3HandClick(api, cardKey);
    else if (st.level === 4) await handleL4HandClick(api, cardKey);
    if (hintSeqRef.current === hintBefore) {
      playUiTabSelect();
    }
  };

  const handleSlotClick = async (owner: 'me' | 'opp', lane: number) => {
    const st = S.current;
    if (st.processing || Date.now() < suppressClickUntilRef.current) return;
    if (prompt.clickable) {
      flashHint('Tap the prompt box above to continue!');
      return;
    }
    if (st.awaitingZoomKey) {
      flashHint(st.awaitingZoomHint || 'Press and hold the card to read it first!');
      return;
    }
    const api = getApi();
    if (st.level === 1) await handleL1SlotClick(api, owner, lane);
    else if (st.level === 2) await handleL2SlotClick(api, owner, lane);
    else if (st.level === 3) await handleL3SlotClick(api, owner, lane);
    else if (st.level === 4) await handleL4SlotClick(api, owner, lane);
  };

  const handleSigilSlotClick = async (owner: 'me' | 'opp', index: number) => {
    const st = S.current;
    if (st.processing || Date.now() < suppressClickUntilRef.current) return;
    if (st.awaitingZoomKey) {
      flashHint(st.awaitingZoomHint || 'Press and hold the card to read it first!');
      return;
    }
    const api = getApi();
    if (st.level === 3) await handleL3SigilClick(api, owner, index);
    else if (st.level === 4) await handleL4SigilClick(api, owner, index);
  };

  const handlePassClick = async () => {
    const st = S.current;
    if (st.processing || passBtn.mode === 'inactive') return;
    const api = getApi();
    // In React choice steps, Fight! triggers a hint rather than disabling the button
    if (
      st.level === 4 &&
      (st.step === 'L4_R4_REACT' || st.step === 'L4_R5_REACT' || st.step === 'L4_R7_REACT' || st.step === 'L4_R8_REACT')
    ) {
      await handleL4PassClick(api);
      return;
    }
    playUiDismiss();
    refreshActionButtons('inactive');
    if (st.level === 1) await handleL1PassClick(api);
    else if (st.level === 2) await handleL2PassClick(api);
    else if (st.level === 3) await handleL3PassClick(api);
    else if (st.level === 4) await handleL4PassClick(api);
  };

  const handleReactClick = async () => {
    const st = S.current;
    if (st.processing || !reactBtn.visible || !reactBtn.enabled) return;
    playUiDismiss();
    const api = getApi();
    await handleL4ReactClick(api);
  };

  // Long-press pointer helpers for inspecting any card
  const startLongPress = (cardKey: string) => {
    if (S.current.processing) return;
    if (lpTimerRef.current) clearTimeout(lpTimerRef.current);
    lpDownAtRef.current = Date.now();
    lpFiredRef.current = false;
    lpTimerRef.current = window.setTimeout(() => {
      lpFiredRef.current = true;
      suppressClickUntilRef.current = Date.now() + 450;
      openZoom(cardKey);
    }, 360);
  };

  const cancelLongPress = () => {
    if (lpTimerRef.current) clearTimeout(lpTimerRef.current);
    lpTimerRef.current = null;
  };

  const energizeActive = playerSigils.some((s) => s && s.key === 'energize');

  const renderBoardSlot = (owner: 'me' | 'opp', lane: number) => {
    const u = (owner === 'me' ? playerBoard : botBoard)[lane - 1];
    const card = u ? TUT_CARDS[u.key] : null;
    const slotKey = `${owner}:${lane}`;
    const isTarget = targetSlots.includes(`${owner === 'me' ? 'player' : 'bot'}-${lane}`);
    const canPlace = !isTarget && owner === 'me' && glowLanes.includes(lane);
    const enterClass = enteringUnits.has(slotKey) ? 'card-enter-pop' : '';
    const lungeClass = lungingUnits[slotKey] || '';
    const displayAtk = u ? u.atk + (owner === 'me' && energizeActive ? 3 : 0) : 0;
    const displayTraits = card ? card.traits : [];

    return (
      <button
        key={slotKey}
        type="button"
        id={`slot-${owner}-${lane}`}
        className={`card-slot ${u || isTarget || canPlace ? 'interactive' : ''} ${isTarget ? 'target-glow-white' : ''} ${canPlace ? 'highlight-glow' : ''} ${lungeClass ? 'slot-lunging' : ''}`.trim()}
        onClick={() => void handleSlotClick(owner, lane)}
        onPointerDown={() => {
          if (u) startLongPress(u.key);
        }}
        onPointerUp={cancelLongPress}
        onPointerCancel={cancelLongPress}
        onPointerLeave={cancelLongPress}
        onContextMenu={(e) => {
          if (u) {
            e.preventDefault();
            openZoom(u.key);
          }
        }}
      >
        {u && card ? (
          <MiniCard
            card={card}
            atk={displayAtk}
            hp={u.hp}
            noCost
            traits={displayTraits}
            extraClass={`${enterClass} ${lungeClass}`.trim()}
            bounceAtk={!!boostedStats[slotKey]?.atk}
            bounceHp={!!boostedStats[slotKey]?.hp}
            onBoard
          />
        ) : (
          <span className="slot-silhouette" aria-hidden="true">
            {owner === 'me' ? (
              <BirdSilhouetteSvg className="slot-silhouette-svg" />
            ) : (
              <PigSilhouetteSvg className="slot-silhouette-svg" />
            )}
          </span>
        )}
      </button>
    );
  };

  const renderSigilSlot = (owner: 'me' | 'opp', index: number) => {
    const s = (owner === 'me' ? playerSigils : botSigils)[index];
    const card = s ? TUT_CARDS[s.key] : null;
    const sigKey = `${owner}:${index}`;
    const canPlace = owner === 'me' && !s && glowSigilSlots.includes(index);
    const enterClass = enteringSigils.has(sigKey) ? 'sigil-enter-pop' : '';
    return (
      <button
        key={sigKey}
        type="button"
        id={`sigil-${owner}-${index}`}
        className={`sigil-slot sigil-slot-${index} ${canPlace ? 'highlight-glow' : ''}`.trim()}
        onClick={() => void handleSigilSlotClick(owner, index)}
        onPointerDown={() => {
          if (s) startLongPress(s.key);
        }}
        onPointerUp={cancelLongPress}
        onPointerCancel={cancelLongPress}
        onPointerLeave={cancelLongPress}
        onContextMenu={(e) => {
          if (s) {
            e.preventDefault();
            openZoom(s.key);
          }
        }}
      >
        {s && card ? (
          <div className={`sigil-icon ${enterClass}`}>
            <span aria-hidden="true">{card.emoji}</span>
            <div
              key={bouncedSigils[sigKey] ? `sig-sym-${bouncedSigils[sigKey]}` : 'sig-sym'}
              className={`sigil-board-sym ${bouncedSigils[sigKey] ? 'sigil-cd-bounce' : ''}`.trim()}
            >
              <SigilSymbolBadge sigilType={card.sigilType || 'countdown'} value={s.cd} variant="board" />
            </div>
          </div>
        ) : (
          <span style={{ fontSize: 18, opacity: 0.45 }} aria-hidden="true">
            ⏳
          </span>
        )}
      </button>
    );
  };

  const winCopy = TUT_WIN_COPY[level] ?? TUT_WIN_COPY[4];
  const isDoneUnlocked =
    (level === 3 && S.current.step === 'L3_OH_DONE') || (level === 4 && S.current.step === 'L4_OH_DONE');

  return (
    <div
      id="game-shell"
      data-testid="tutorial-view"
      style={{ ['--anim-speed' as string]: String(animSpeed) } as CSSProperties}
    >
      <div
        id="game-container"
        style={
          showOppHandNotch
            ? ({
                '--opp-hand-tab-w': `${notifCutoutMetrics.tabW}px`,
                '--notif-cut-w': `${notifCutoutMetrics.cutW}px`,
                '--notif-cut-h': `${notifCutoutMetrics.cutH}px`,
              } as CSSProperties)
            : undefined
        }
      >
        {/* Top Bar */}
        <div id="top-bar">
          <div className="top-left-group">
            <span className="level-badge round-pill" id="round-badge">
              {roundLabel}
            </span>
            <span className="opponent-pill" id="opponent-badge">
              Tutorial · Level {level}
            </span>
          </div>
          <div className="top-actions">
            <button
              type="button"
              id="menu-btn"
              data-testid="btn-match-menu"
              aria-haspopup="dialog"
              aria-expanded={settingsOpen}
              onClick={() => setSettingsOpen(true)}
            >
              Settings
            </button>
          </div>
        </div>

        {/* Cyan Notification Box with preserved bottom-left cutout & dedicated bottom row for "Tap to continue" */}
        <div
          ref={notifShellRef}
          className={`notif-shell ${showOppHandNotch ? 'has-opp-hand-cutout' : ''} ${prompt.clickable || spotlight ? 'is-tut-clickable' : ''}`.trim()}
        >
          <div
            id="notification-area"
            data-testid="notification-bar"
            className={`tut-notif-box ${showOppHandNotch ? 'has-opp-hand-cutout' : ''} ${prompt.clickable ? 'tut-banner-clickable' : ''}`.trim()}
            aria-live="polite"
            role={prompt.clickable ? 'button' : undefined}
            tabIndex={prompt.clickable ? 0 : undefined}
            style={
              showOppHandNotch && notifCutoutPath
                ? ({ clipPath: `path('${notifCutoutPath}')` } as CSSProperties)
                : undefined
            }
            onClick={() => {
              if (prompt.clickable) void advanceTutorial();
            }}
            onKeyDown={(e) => {
              if (prompt.clickable && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                void advanceTutorial();
              }
            }}
          >
            {showOppHandNotch && notifCutoutPath && (
              <svg
                className="notif-bg-svg"
                width={notifBoxWidth}
                height={NOTIF_CUTOUT_HEIGHT}
                viewBox={`0 0 ${notifBoxWidth} ${NOTIF_CUTOUT_HEIGHT}`}
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path d={notifCutoutPath} fill="#4dd9e8" />
              </svg>
            )}
            <div className="tut-notif-layout">
              <div className="tut-notif-main">
                {hintText ? (
                  <span className="tut-notif-line is-hint">{hintText}</span>
                ) : (
                  prompt.lines.map((line, idx) => (
                    <span key={idx} className="tut-notif-line">
                      {line}
                    </span>
                  ))
                )}
              </div>
              <div className="tut-notif-cutout-row">
                {!hintText && prompt.tapToContinue && (
                  <small className="tut-tap-hint">Tap to continue</small>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Plain-language Opening-Hand Swap Phase (Levels 3 & 4 — zero "mulligan" wording) */}
        {isSwapPhase ? (
          <section id="mulligan-container" aria-label="Starting hand">
            <div className="mulligan-header-banner" data-testid="mulligan-header">
              <h2 className="mulligan-header-title">Starting Hand</h2>
              <p className="mulligan-header-sub">Keep or Swap Cards</p>
            </div>
            <div className="mulligan-status-strip">
              <div className={`turn-order-indicator ${level === 3 ? 'first' : 'second'}`}>
                {level === 3 ? '🪙 You go FIRST' : '🪙 You go SECOND'}
              </div>
              <div id="swaps-counter" className="egg-box">
                Swaps left: {swapsLeft}
              </div>
            </div>
            <div id="mulligan-hand">
              {swapHand.map((cardKey, idx) => {
                const card = TUT_CARDS[cardKey];
                if (!card) return null;
                const canShowSwap = swapsLeft > 0 && !isDoneUnlocked;
                return (
                  <div className="mulligan-card-slot" key={`${idx}-${cardKey}`}>
                    <div
                      className="mulligan-card-wrapper"
                      onPointerDown={() => startLongPress(cardKey)}
                      onPointerUp={cancelLongPress}
                      onPointerCancel={cancelLongPress}
                      onPointerLeave={cancelLongPress}
                      onClick={() => {
                        if (Date.now() < suppressClickUntilRef.current) return;
                        openZoom(cardKey);
                      }}
                    >
                      <FullCard card={card} />
                    </div>
                    <SpriteActionButton
                      src="/btn-swap-ab2.png"
                      label="Swap card"
                      testId={`btn-tut-swap-${idx}`}
                      className="mulligan-swap-sprite-btn"
                      tooltipPlacement="bottom"
                      disabled={!canShowSwap}
                      onClick={() => handleSwapClick(idx)}
                    />
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              id="mulligan-done-btn"
              className={!swapIntroDone ? 'done-complete' : ''}
              onClick={() => void handleSwapDoneClick()}
            >
              Done
            </button>
          </section>
        ) : (
          <>
            {/* Main Board (matches BoardView structure & classes) */}
            <div id="board-container">
              <section className="player-zone opp-zone zone-green" aria-label="Opponent board area">
                <button
                  type="button"
                  id="opp-hand-tab"
                  className="opp-hand-folder-tab is-green"
                  onClick={() => {
                    playUiPopupEnter();
                    setPileModal({ owner: 'opp', pile: 'deck' });
                  }}
                >
                  <svg className="opp-hand-cards-ico" viewBox="0 0 24 20" aria-hidden="true">
                    <rect x="2.2" y="3.6" width="10.5" height="14.2" rx="2.2" transform="rotate(-11 7.45 10.7)" fill="#33691e" stroke="#c5e1a5" strokeWidth="1.4" />
                    <rect x="8.6" y="2.4" width="10.8" height="14.6" rx="2.2" transform="rotate(7 14 9.7)" fill="#689f38" stroke="#c5e1a5" strokeWidth="1.5" />
                  </svg>
                  <span className="opp-hand-tab-label">Hand:</span>
                  <span className="opp-hand-tab-count">{botHandCount}</span>
                  <svg className="opp-hand-tab-fillet" viewBox="0 0 8 8" aria-hidden="true">
                    <path d="M 0 0 L 0.75 0 A 6.5 6.5 0 0 0 7.25 6.5 L 8 6.5 L 8 8 L 0 8 Z" fill="#d7e7bd" />
                    <path d="M 0.75 0 A 6.5 6.5 0 0 0 7.25 6.5" fill="none" stroke="rgba(67, 91, 32, 0.28)" strokeWidth="1.5" />
                  </svg>
                </button>

                <div className="zone-grid">
                  <button
                    type="button"
                    id="opp-deck-slot"
                    className="deck-slot"
                    onClick={() => {
                      playUiPopupEnter();
                      setPileModal({ owner: 'opp', pile: 'deck' });
                    }}
                  >
                    <CardBack side="P" label="Deck" />
                    <span className="pile-count-badge">{botDeckCount}</span>
                  </button>

                  <button
                    type="button"
                    id="opp-discard-slot"
                    className="discard-slot"
                    onClick={() => {
                      playUiPopupEnter();
                      setPileModal({ owner: 'opp', pile: 'discard' });
                    }}
                  >
                    <span className="discard-slot-inner">
                      <span className="ico-trash" aria-hidden="true">🗑️</span>
                      <span className="pile-mini-label">Discard</span>
                    </span>
                    <span className="pile-count-badge">{botDiscard.length}</span>
                  </button>

                  <div id="opp-struct" className="structure-card" aria-label={`Pig Castle: ${castleHp} HP`}>
                    <div className="structure-icon" aria-hidden="true">🏰</div>
                    <div className="structure-text">
                      <span className="hp-box">{castleHp}</span>
                    </div>
                  </div>

                  <div className="sigil-stack">
                    {renderSigilSlot('opp', 0)}
                    {renderSigilSlot('opp', 1)}
                  </div>
                </div>
              </section>

              <div id="lanes-grid" aria-label="Battle lanes">
                {[1, 2, 3, 4].map((l) => renderBoardSlot('opp', l))}
                {[1, 2, 3, 4].map((l) => renderBoardSlot('me', l))}
              </div>

              {/* Dedicated Control Row — supports Pass / Fight! AND side-by-side purple React */}
              <div id="control-row" aria-label="Turn controls and resource counters">
                <div
                  className="resource-counter egg"
                  style={{ visibility: level === 1 ? 'hidden' : 'visible' }}
                  aria-label={`Your eggs: ${currentEggs} of ${maxEggs}`}
                >
                  <span aria-hidden="true">🥚</span>
                  <span>{currentEggs}</span>
                </div>

                <div className="control-pass-group">
                  <button
                    type="button"
                    id="pass-btn"
                    className={passBtn.mode === 'inactive' ? '' : passBtn.mode}
                    disabled={passBtn.mode === 'inactive'}
                    onClick={() => void handlePassClick()}
                  >
                    <span className="pb-label">{passBtn.label}</span>
                  </button>

                  {reactBtn.visible && (
                    <button
                      type="button"
                      id="skip-btn"
                      className="react"
                      disabled={!reactBtn.enabled}
                      onClick={() => void handleReactClick()}
                    >
                      React
                    </button>
                  )}
                </div>

                <div className="opp-passed-space" aria-live="polite">
                  <span className={`opp-passed-indicator ${botHasPassed ? 'is-visible' : ''}`.trim()} aria-hidden={!botHasPassed}>
                    ✋ Passed
                  </span>
                </div>

                <div
                  className="resource-counter snout"
                  style={{ visibility: level === 1 ? 'hidden' : 'visible' }}
                  aria-label={`Opponent snouts: ${botSnouts}`}
                >
                  <SnoutIcon className="hud-snout-svg" />
                  <span>{botSnouts}</span>
                </div>
              </div>

              <section className="player-zone me-zone zone-tan" aria-label="Your board area">
                <div className="zone-grid">
                  <div className="sigil-stack">
                    {renderSigilSlot('me', 0)}
                    {renderSigilSlot('me', 1)}
                  </div>

                  <div id="me-struct" className="structure-card" aria-label={`Bird Nest: ${nestHp} HP`}>
                    <div className="structure-icon" aria-hidden="true">🪹</div>
                    <div className="structure-text">
                      <span className="hp-box">{nestHp}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    id="me-discard-slot"
                    className="discard-slot"
                    onClick={() => {
                      playUiPopupEnter();
                      setPileModal({ owner: 'me', pile: 'discard' });
                    }}
                  >
                    <span className="discard-slot-inner">
                      <span className="ico-trash" aria-hidden="true">🗑️</span>
                      <span className="pile-mini-label">Discard</span>
                    </span>
                    <span className="pile-count-badge">{playerDiscard.length}</span>
                  </button>

                  <button
                    type="button"
                    id="me-deck-slot"
                    className="deck-slot"
                    onClick={() => {
                      playUiPopupEnter();
                      setPileModal({ owner: 'me', pile: 'deck' });
                    }}
                  >
                    <CardBack side="B" label="Deck" />
                    <span className="pile-count-badge">{playerDeckCount}</span>
                  </button>
                </div>
              </section>
            </div>

            {/* Player Hand */}
            <div id="player-hand" style={{ ['--hand-cols' as string]: hand.length > 8 ? 5 : 4 } as CSSProperties}>
              {hand.map((item) => {
                const card = TUT_CARDS[item.key];
                if (!card) return null;
                const isSelected = S.current.selectedCardKey === item.key;
                const isHidden = hiddenDrawUids.has(item.uid);
                return (
                  <button
                    key={item.uid}
                    type="button"
                    id={`tut-hand-${item.uid}`}
                    className={`hand-card-wrapper ${isSelected ? 'sel' : ''} ${isHidden ? 'drawing-hidden' : ''}`.trim()}
                    onClick={() => {
                      if (Date.now() < suppressClickUntilRef.current) return;
                      void handleHandClick(item.key);
                    }}
                    onPointerDown={() => startLongPress(item.key)}
                    onPointerUp={cancelLongPress}
                    onPointerCancel={cancelLongPress}
                    onPointerLeave={cancelLongPress}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      openZoom(item.key);
                    }}
                  >
                    <MiniCard card={card} />
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Multi-rect crisp Spotlight overlay */}
      <TutorialSpotlight spotlight={spotlight} onBackdropClick={() => void advanceTutorial()} />

      {/* Card Zoom Inspection Modal (uses TUT_CARDS so Postman pig shows 3 Snouts, 2|5 in Level 3) */}
      {zoomCardKey && TUT_CARDS[zoomCardKey] && (
        <ZoomModal cardKey={zoomCardKey} cards={TUT_CARDS} onClose={closeZoom} />
      )}

      {/* Discard / Deck Pile Modal */}
      {pileModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            playUiPopupLeave();
            setPileModal(null);
          }}
        >
          <div className="discard-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="discard-modal-head">
              <h3>
                {pileModal.owner === 'me' ? '🐦 Your' : '🐷 Opponent'}{' '}
                {pileModal.pile === 'deck' ? 'Deck & Piles' : 'Discard Pile'}
              </h3>
            </div>
            <div className="pile-stats-row">
              <div className="pile-stat-box">
                <div className="pile-stat-val">{pileModal.owner === 'me' ? hand.length : botHandCount}</div>
                <div className="pile-stat-lbl">In Hand</div>
              </div>
              <div className="pile-stat-box">
                <div className="pile-stat-val">{pileModal.owner === 'me' ? playerDeckCount : botDeckCount}</div>
                <div className="pile-stat-lbl">In Deck</div>
              </div>
              <div className="pile-stat-box">
                <div className="pile-stat-val">
                  {pileModal.owner === 'me' ? playerDiscard.length : botDiscard.length}
                </div>
                <div className="pile-stat-lbl">Discard</div>
              </div>
            </div>
            <div className="discard-grid">
              {(pileModal.owner === 'me' ? playerDiscard : botDiscard).length === 0 ? (
                <p className="discard-empty">Discard pile is empty</p>
              ) : (
                (pileModal.owner === 'me' ? playerDiscard : botDiscard).map((k, idx) => {
                  const card = TUT_CARDS[k];
                  if (!card) return null;
                  return (
                    <button
                      key={`${k}-${idx}`}
                      type="button"
                      className="discard-card-btn"
                      onClick={() => openZoom(k)}
                    >
                      <MiniCard card={card} />
                    </button>
                  );
                })
              )}
            </div>
            <button
              type="button"
              className="pile-modal-close-btn"
              onClick={() => {
                playUiPopupLeave();
                setPileModal(null);
              }}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Tutorial Complete Overlay — Angry Birds Classic black vertical bar */}
      {endResult && endDismissed && (
        <SpriteActionButton
          src="/btn-inspect-clean.png"
          label="Show Results"
          testId="btn-tut-show-results"
          className="classic-end-return-btn"
          tooltipPlacement="left"
          onClick={() => {
            playUiTabSelect();
            setEndDismissed(false);
          }}
        />
      )}
      {endResult && !endDismissed && (
        <div
          className="classic-end-backdrop"
          role="dialog"
          aria-modal="true"
          data-testid="tutorial-end-modal"
        >
          <div className="classic-end-bar">
            <SpriteActionButton
              src="/btn-inspect-clean.png"
              label="View Board"
              testId="btn-tut-inspect-board"
              className="classic-end-inspect-btn"
              tooltipPlacement="bottom"
              onClick={() => {
                playUiTabSelect();
                setEndDismissed(true);
              }}
            />

            <div className="classic-end-header">
              <h2 className="classic-end-title">
                {endResult === 'win' ? 'BIRDS WIN!' : 'PIGS WIN!'}
              </h2>
              {endResult === 'win' && winCopy.title && (
                <p className="classic-end-sub">{winCopy.title}</p>
              )}
            </div>

            <div className="classic-end-hero">
              <img
                src={endResult === 'win' ? '/Red%20Cheering.webp' : '/Pig%20cheering.webp'}
                alt={endResult === 'win' ? 'Red cheering' : 'Pig cheering'}
                className="classic-end-sprite"
                draggable={false}
              />
            </div>

            <div className="classic-end-footer">
              <div className="classic-end-actions">
                <SpriteActionButton
                  src="/btn-menu.png"
                  label="Menu"
                  testId="btn-tut-menu"
                  className="classic-end-action-btn"
                  tooltipPlacement="top"
                  onClick={() => {
                    playUiPopupLeave();
                    onExit();
                  }}
                />
                <SpriteActionButton
                  src="/btn-restart.png"
                  label="Restart"
                  testId="btn-tut-restart"
                  className="classic-end-action-btn"
                  tooltipPlacement="top"
                  onClick={() => {
                    playUiTabSelect();
                    initLevel(level);
                  }}
                />
                {endResult === 'win' && winCopy.showNext && (
                  <SpriteActionButton
                    src="/assets/aistudio/btn-next_235e5253.png"
                    label="Next level"
                    testId="btn-tut-next-level"
                    className="classic-end-action-btn"
                    tooltipPlacement="top"
                    onClick={() => {
                      playUiTabSelect();
                      initLevel(level + 1);
                    }}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Shared In-Match Settings Modal */}
      {settingsOpen && (
        <MatchMenuModal
          canConcede={false}
          showConcede={false}
          matchActive={!endResult}
          isSingleplayer={true}
          isSingleplayerPaused={!endResult}
          leaveConfirmCopy="Leave this tutorial level and return to the Main Menu?"
          onConcede={() => {}}
          onLeaveToMenu={onExit}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* Coin Flip Overlay */}
      {coinOverlay && (
        <CoinFlipOverlay
          key={coinOverlay.gameId}
          first={coinOverlay.first}
          mySide="B"
          onDone={() => setCoinOverlay(null)}
        />
      )}

      {/* Trick Popups */}
      {trickOverlays.map((t) => {
        const card = TUT_CARDS[t.cardKey];
        if (!card) return null;
        return (
          <div key={t.id} className="trick-pop-overlay" style={{ left: t.x, top: t.y }}>
            <div className="trick-pop-inner">
              <MiniCard card={card} />
            </div>
          </div>
        );
      })}

      {/* Drawn card slide + flip overlay */}
      {drawFlies.map((d) => {
        const card = d.cardKey ? TUT_CARDS[d.cardKey] : null;
        return (
          <div
            key={d.id}
            className="draw-fly-wrapper"
            data-testid="draw-fly-card"
            style={{
              left: d.fromX,
              top: d.fromY,
              width: d.width,
              height: d.height,
              ['--dx' as string]: `${d.dx}px`,
              ['--dy' as string]: `${d.dy}px`,
              ['--draw-dur' as string]: `${d.durationMs}ms`,
            }}
          >
            <div className={`draw-flip-inner ${d.isMe && card ? 'flip-reveal' : ''}`}>
              <div className="draw-face draw-face-back">
                <CardBack side={d.side} />
              </div>
              {d.isMe && card && (
                <div className="draw-face draw-face-front">
                  <MiniCard card={card} />
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* Recalled card return-to-hand flight overlay (Pink potion in Level 4 Round 8) */}
      {recallFlies.map((rc) => {
        const card = TUT_CARDS[rc.cardKey];
        if (!card) return null;
        return (
          <div
            key={rc.id}
            className={`recall-fly-card ${!rc.toMe ? 'is-compact-opp' : ''}`.trim()}
            data-testid="recall-fly-card"
            style={{
              left: rc.fromX,
              top: rc.fromY,
              width: rc.width,
              height: rc.height,
              ['--rc-dx' as string]: `${rc.dx}px`,
              ['--rc-dy' as string]: `${rc.dy}px`,
              ['--rc-start-scale' as string]: (rc.startScale ?? 1).toFixed(3),
              ['--rc-dur' as string]: `${rc.durationMs}ms`,
            }}
          >
            <div className="recall-fly-inner">
              {rc.toMe ? <MiniCard card={card} /> : <CardBack side={rc.side} />}
            </div>
          </div>
        );
      })}

      {/* Floating Damage */}
      {floatDamages.map((f) => (
        <div
          key={f.id}
          className={`floating-damage ${f.isBase ? 'base-damage' : ''} ${f.isZero ? 'zero-damage' : ''}`.trim()}
          style={{ left: f.x, top: f.y }}
        >
          {f.isZero ? '0' : `-${f.amount}`}
        </div>
      ))}

      {/* Destruction Smoke */}
      {smokes.map((s) => (
        <div key={s.id} className="destruction-smoke" style={{ left: s.x, top: s.y }}>
          {SMOKE_PUFFS.map(([dx, dy, size, delay], i) => (
            <span
              key={i}
              style={{
                ['--dx' as string]: dx,
                ['--dy' as string]: dy,
                ['--size' as string]: size,
                ['--delay' as string]: delay,
              }}
            />
          ))}
        </div>
      ))}

      {/* Round Popup */}
      {roundPopup != null && (
        <div id="round-popup" aria-hidden="true">
          <div className="round-popup-box">Round {roundPopup}</div>
        </div>
      )}

      {/* React Splash */}
      {reactSplash && (
        <div id="react-splash" aria-hidden="true">
          {REACT_SPARKLES.map((sp, i) => (
            <span
              key={i}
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
          <div className="react-word">REACT!</div>
        </div>
      )}
    </div>
  );
}
