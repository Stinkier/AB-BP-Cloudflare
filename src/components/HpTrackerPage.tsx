import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Coins,
  Hourglass,
  Music,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Timer,
  X,
} from 'lucide-react';
import type { Side } from '../game/cards';
import {
  musicEngine,
  playBaseHitSound,
  playCoinFlipSound,
  playRoundStartMelody,
  playStatBoostSound,
  playUiPopupEnter,
  playUiPopupLeave,
  playUiTabSelect,
  playUnitPopSound,
} from '../utils/audio';
import { ALL_SERIES_IDS, SERIES_DISPLAY_NAMES, isLowHpState } from '../utils/audioManifest';
import {
  BirdEggSvg,
  InlineHpIcon,
  PigSnoutSvg,
} from './CardVisuals';
import {
  createInitialSession,
  flipFairSide,
  formatClockMs,
  formatStopwatchMs,
  loadHpTrackerSession,
  loadHpTrackerSettings,
  saveHpTrackerSession,
  saveHpTrackerSettings,
  type ClockMode,
  type HpTrackerMusicChoice,
  type HpTrackerSession,
  type HpTrackerSettings,
  type TrackerOrientation,
} from '../utils/hpTrackerUtils';

interface HpTrackerPageProps {
  visible: boolean;
  onClose: () => void;
  onNotify?: (msg: string) => void;
}

interface DeltaState {
  nest: number;
  castle: number;
}

const NEST_BG_SRC = '/assets/aistudio/image_d19918ac.png';
const CASTLE_BG_SRC = '/assets/aistudio/image_e4f57524.png';

const HP_PRESETS = [15, 20, 25, 30];
const COUNTDOWN_PRESETS = [
  { label: '30s', sec: 30 },
  { label: '1m', sec: 60 },
  { label: '3m', sec: 180 },
  { label: '5m', sec: 300 },
];

export function HpTrackerPage({ visible, onClose, onNotify }: HpTrackerPageProps) {
  const [settings, setSettings] = useState<HpTrackerSettings>(() => loadHpTrackerSettings());
  const [session, setSession] = useState<HpTrackerSession>(() =>
    loadHpTrackerSession(loadHpTrackerSettings())
  );
  const [deltas, setDeltas] = useState<DeltaState>({ nest: 0, castle: 0 });
  const deltaTimersRef = useRef<{ nest: ReturnType<typeof setTimeout> | null; castle: ReturnType<typeof setTimeout> | null }>({
    nest: null,
    castle: null,
  });
  const [pulseSide, setPulseSide] = useState<{ nest: number; castle: number }>({ nest: 0, castle: 0 });
  const [roundPulse, setRoundPulse] = useState(0);

  // Overlays & modals
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [coinModalOpen, setCoinModalOpen] = useState(false);
  const [coinResult, setCoinResult] = useState<Side>('B');
  const [coinFlipSeq, setCoinFlipSeq] = useState(0);
  const [coinRevealed, setCoinRevealed] = useState(false);
  const coinTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Stopwatch & Timer state
  const [clockMode, setClockMode] = useState<ClockMode>('stopwatch');
  const [clockOpen, setClockOpen] = useState(false);
  const [clockRunning, setClockRunning] = useState(false);
  const [stopwatchMs, setStopwatchMs] = useState(0);
  const [countdownMs, setCountdownMs] = useState(() => settings.countdownPresetSec * 1000);
  const [clockExpired, setClockExpired] = useState(false);
  const lastTickRef = useRef<number | null>(null);

  // Persist settings & session
  useEffect(() => {
    saveHpTrackerSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveHpTrackerSession(session);
  }, [session]);

  // Adaptive music progression (follows in-game Round 1–9+ & Low HP <= 5 rules)
  const lowHpActive = isLowHpState(session.nestHp, session.castleHp);
  useEffect(() => {
    if (!visible) return;
    musicEngine.syncHpTrackerMusic({
      seriesChoice: settings.musicSeries,
      round: session.round,
      lowHp: lowHpActive,
    });
  }, [visible, settings.musicSeries, session.round, lowHpActive]);

  useEffect(() => {
    return () => {
      musicEngine.resetHpTrackerSeries();
    };
  }, []);

  // Wake Lock API (optional keep screen awake for tabletop play)
  useEffect(() => {
    if (!visible || !settings.keepScreenAwake) return;
    let sentinel: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (nav.wakeLock?.request) {
      nav.wakeLock
        .request('screen')
        .then((s) => {
          sentinel = s;
        })
        .catch(() => {
          /* unsupported or denied */
        });
    }
    return () => {
      sentinel?.release().catch(() => {});
    };
  }, [visible, settings.keepScreenAwake]);

  // Accurate clock tick loop
  useEffect(() => {
    if (!clockRunning || !visible) {
      lastTickRef.current = null;
      return;
    }
    lastTickRef.current = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.max(0, now - (lastTickRef.current ?? now));
      lastTickRef.current = now;

      if (clockMode === 'stopwatch') {
        setStopwatchMs((prev) => prev + dt);
      } else if (clockMode === 'countdown') {
        setCountdownMs((prev) => {
          const next = Math.max(0, prev - dt);
          if (next === 0 && prev > 0) {
            setClockRunning(false);
            setClockExpired(true);
            if (settings.soundEnabled) playBaseHitSound({ lethal: false });
          }
          return next;
        });
      }
    }, 80);

    return () => window.clearInterval(id);
  }, [clockRunning, clockMode, visible, settings.soundEnabled]);

  // Cleanup timers on unmount
  useEffect(() => {
    const timers = deltaTimersRef.current;
    return () => {
      if (timers.nest) clearTimeout(timers.nest);
      if (timers.castle) clearTimeout(timers.castle);
      if (coinTimerRef.current) clearTimeout(coinTimerRef.current);
    };
  }, []);

  const adjustHp = useCallback(
    (side: Side, delta: number) => {
      setSession((prev) => {
        const key = side === 'B' ? 'nestHp' : 'castleHp';
        const nextVal = Math.max(0, prev[key] + delta);
        const applied = nextVal - prev[key];
        if (applied === 0) return prev;

        const dKey = side === 'B' ? 'nest' : 'castle';
        setDeltas((d) => ({ ...d, [dKey]: d[dKey] + applied }));
        setPulseSide((p) => ({ ...p, [dKey]: p[dKey] + 1 }));
        if (deltaTimersRef.current[dKey]) clearTimeout(deltaTimersRef.current[dKey]!);
        deltaTimersRef.current[dKey] = setTimeout(() => {
          setDeltas((d) => ({ ...d, [dKey]: 0 }));
        }, 1600);

        if (settings.soundEnabled) {
          if (applied < 0) playBaseHitSound({ lethal: nextVal <= 0 });
          else playStatBoostSound();
        }
        return { ...prev, [key]: nextVal };
      });
    },
    [settings.soundEnabled]
  );

  const adjustResource = useCallback(
    (side: Side, delta: number) => {
      setSession((prev) => {
        const key = side === 'B' ? 'eggs' : 'snouts';
        const nextVal = Math.max(0, Math.min(99, prev[key] + delta));
        if (nextVal === prev[key]) return prev;
        if (settings.soundEnabled) playUnitPopSound();
        return { ...prev, [key]: nextVal };
      });
    },
    [settings.soundEnabled]
  );

  const refillResource = useCallback(
    (side: Side) => {
      setSession((prev) => {
        const key = side === 'B' ? 'eggs' : 'snouts';
        const target = prev.round;
        if (prev[key] === target) return prev;
        if (settings.soundEnabled) playStatBoostSound();
        return { ...prev, [key]: target };
      });
    },
    [settings.soundEnabled]
  );

  const stepRound = useCallback(
    (delta: number) => {
      setSession((prev) => {
        const nextRound = Math.max(1, Math.min(99, prev.round + delta));
        if (nextRound === prev.round) return prev;
        setRoundPulse((n) => n + 1);
        if (settings.soundEnabled) {
          if (delta > 0) playRoundStartMelody();
          else playUnitPopSound();
        }
        // Per game rules, eggs & snouts are set to the current round number at the start of a round
        return { ...prev, round: nextRound, eggs: nextRound, snouts: nextRound };
      });
    },
    [settings.soundEnabled]
  );

  const openClockModal = useCallback(() => {
    playUiPopupEnter();
    setClockOpen(true);
  }, []);

  const closeClockModal = useCallback(() => {
    playUiPopupLeave();
    setClockOpen(false);
  }, []);

  const openSettingsModal = useCallback(() => {
    playUiPopupEnter();
    setSettingsOpen(true);
  }, []);

  const closeSettingsModal = useCallback(() => {
    playUiPopupLeave();
    setSettingsOpen(false);
  }, []);

  const openResetModal = useCallback(() => {
    playUiPopupEnter();
    setResetConfirmOpen(true);
  }, []);

  const closeResetModal = useCallback(() => {
    playUiPopupLeave();
    setResetConfirmOpen(false);
  }, []);

  const closeCoinModal = useCallback(() => {
    playUiPopupLeave();
    setCoinModalOpen(false);
  }, []);

  const handleResetMatch = useCallback(
    (customSettings?: HpTrackerSettings) => {
      const cfg = customSettings ?? settings;
      setSession(createInitialSession(cfg));
      setDeltas({ nest: 0, castle: 0 });
      setClockRunning(false);
      setStopwatchMs(0);
      setCountdownMs(cfg.countdownPresetSec * 1000);
      setClockExpired(false);
      setResetConfirmOpen(false);
      if (visible) {
        musicEngine.syncHpTrackerMusic({
          seriesChoice: cfg.musicSeries,
          round: 1,
          lowHp: isLowHpState(cfg.startingHp, cfg.startingHp),
          rerollRandom: true,
        });
      }
      if (cfg.soundEnabled) playRoundStartMelody();
      onNotify?.('Match tracker reset');
    },
    [onNotify, settings, visible]
  );

  const triggerCoinFlip = useCallback(
    (isOpeningModal = false) => {
      const outcome = flipFairSide();
      setCoinResult(outcome);
      setCoinRevealed(false);
      setCoinFlipSeq((s) => s + 1);
      if (isOpeningModal) {
        playUiPopupEnter();
        setCoinModalOpen(true);
      } else {
        playUiTabSelect();
      }
      if (settings.soundEnabled) playCoinFlipSound();
      if (coinTimerRef.current) clearTimeout(coinTimerRef.current);
      coinTimerRef.current = setTimeout(() => setCoinRevealed(true), 920);
    },
    [settings.soundEnabled]
  );

  const selectClockMode = useCallback(
    (nextMode: ClockMode) => {
      playUiTabSelect();
      setClockMode(nextMode);
      setClockRunning(false);
      setClockExpired(false);
      if (nextMode === 'countdown' && countdownMs <= 0) {
        setCountdownMs(settings.countdownPresetSec * 1000);
      }
    },
    [countdownMs, settings.countdownPresetSec]
  );

  const resetActiveClock = useCallback(() => {
    playUiTabSelect();
    setClockRunning(false);
    setClockExpired(false);
    if (clockMode === 'stopwatch') setStopwatchMs(0);
    else setCountdownMs(settings.countdownPresetSec * 1000);
  }, [clockMode, settings.countdownPresetSec]);

  const updateSetting = <K extends keyof HpTrackerSettings>(
    key: K,
    value: HpTrackerSettings[K],
    playSound = true
  ) => {
    if (playSound) playUiTabSelect();
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  // Determine which faction sits in slot A (top/left) vs slot B (bottom/right)
  const firstSide: Side = settings.swapSides ? 'B' : 'P';
  const secondSide: Side = settings.swapSides ? 'P' : 'B';
  const isSideBySide = settings.orientation === 'side-by-side';
  const invertFirst = settings.orientation === 'face-to-face';

  const clockReadout =
    clockMode === 'stopwatch' ? formatStopwatchMs(stopwatchMs) : formatClockMs(countdownMs);
  const timerExpanded = settings.showClockBar && clockRunning;

  const renderPlayerHalf = (side: Side, inverted: boolean, slotId: 'first' | 'second') => {
    const isNest = side === 'B';
    const hp = isNest ? session.nestHp : session.castleHp;
    const label = (isNest ? settings.nestLabel : settings.castleLabel).trim() || (isNest ? 'Nest' : 'Castle');
    const delta = isNest ? deltas.nest : deltas.castle;
    const pulseKey = isNest ? pulseSide.nest : pulseSide.castle;
    const resourceVal = isNest ? session.eggs : session.snouts;
    const resourceName = isNest ? 'Eggs' : 'Snouts';
    const isDefeated = hp <= 0;

    // Position the centered horizontal resource bar right beside the middle divider
    const resourceNearBottom = !inverted && !isSideBySide && slotId === 'first';

    return (
      <section
        className={`hpt-half ${isNest ? 'hpt-nest' : 'hpt-castle'} ${inverted ? 'is-inverted' : ''} ${isDefeated ? 'is-defeated' : ''}`.trim()}
        data-testid={`hpt-half-${isNest ? 'nest' : 'castle'}`}
        aria-label={`${label} counter: ${hp} HP`}
      >
        {/* Full-bleed Nest / Castle backdrop artwork */}
        <img
          src={isNest ? NEST_BG_SRC : CASTLE_BG_SRC}
          alt=""
          aria-hidden="true"
          className={`hpt-half-bg-img ${isNest ? 'is-nest' : 'is-castle'}`}
        />
        <div className="hpt-half-scrim" aria-hidden="true" />

        {/* Full-surface tactile left (-1) and right (+1) tap zones */}
        <div className="hpt-tap-surface">
          <button
            type="button"
            className="hpt-tap-zone hpt-tap-minus"
            data-testid={`hpt-${isNest ? 'nest' : 'castle'}-minus-1`}
            aria-label={`Subtract 1 HP from ${label}`}
            onClick={() => adjustHp(side, -1)}
          >
            <span className="hpt-tap-hint" aria-hidden="true">−1</span>
          </button>
          <button
            type="button"
            className="hpt-tap-zone hpt-tap-plus"
            data-testid={`hpt-${isNest ? 'nest' : 'castle'}-plus-1`}
            aria-label={`Add 1 HP to ${label}`}
            onClick={() => adjustHp(side, 1)}
          >
            <span className="hpt-tap-hint" aria-hidden="true">+1</span>
          </button>
        </div>

        {/* Centered Horizontal Egg / Snout Resource Bar near the middle divider */}
        {settings.showResourceTrackers && (
          <div
            className={`hpt-center-resource ${isNest ? 'is-eggs' : 'is-snouts'} ${resourceNearBottom ? 'is-bottom-dock' : 'is-top-dock'}`}
            data-testid={`hpt-${isNest ? 'eggs' : 'snouts'}-dock`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="hpt-res-step"
              aria-label={`Spend 1 ${isNest ? 'Egg' : 'Snout'}`}
              data-testid={`hpt-${isNest ? 'eggs' : 'snouts'}-minus`}
              onClick={() => adjustResource(side, -1)}
            >
              −
            </button>
            <button
              type="button"
              className="hpt-res-badge"
              title={`Tap to set ${resourceName} to Round ${session.round}`}
              aria-label={`${resourceName}: ${resourceVal}. Tap to sync to Round ${session.round}`}
              data-testid={`hpt-${isNest ? 'eggs' : 'snouts'}-value`}
              onClick={() => refillResource(side)}
            >
              {isNest ? <BirdEggSvg className="hpt-res-svg" /> : <PigSnoutSvg className="hpt-res-svg snout" />}
              <span className="hpt-res-num">{resourceVal}</span>
            </button>
            <button
              type="button"
              className="hpt-res-step"
              aria-label={`Add 1 ${isNest ? 'Egg' : 'Snout'}`}
              data-testid={`hpt-${isNest ? 'eggs' : 'snouts'}-plus`}
              onClick={() => adjustResource(side, 1)}
            >
              +
            </button>
          </div>
        )}

        {/* Center HP Readout (player name only — no silhouettes or Low HP/Defeated pills) */}
        <div className="hpt-readout" aria-live="polite">
          <div className="hpt-faction-header">
            <span className="hpt-faction-name">{label}</span>
          </div>

          <div className="hpt-hp-row">
            <InlineHpIcon className="hpt-hp-heart" />
            <span
              key={pulseKey}
              className="hpt-hp-value"
              data-testid={`hpt-${isNest ? 'nest' : 'castle'}-hp`}
            >
              {hp}
            </span>
          </div>

          <div className={`hpt-delta-slot ${delta !== 0 ? 'is-visible' : ''} ${delta > 0 ? 'is-gain' : 'is-loss'}`}>
            {delta > 0 ? `+${delta}` : delta < 0 ? `${delta}` : '\u00A0'}
          </div>
        </div>

        {/* Optional Quick ±4 Buttons */}
        {settings.showFiveButtons && (
          <div className={`hpt-quick-fives ${resourceNearBottom ? 'is-upper-corners' : ''}`}>
            <button
              type="button"
              className="hpt-five-btn"
              data-testid={`hpt-${isNest ? 'nest' : 'castle'}-minus-4`}
              aria-label={`Subtract 4 HP from ${label}`}
              onClick={(e) => {
                e.stopPropagation();
                adjustHp(side, -4);
              }}
            >
              −4
            </button>
            <button
              type="button"
              className="hpt-five-btn"
              data-testid={`hpt-${isNest ? 'nest' : 'castle'}-plus-4`}
              aria-label={`Add 4 HP to ${label}`}
              onClick={(e) => {
                e.stopPropagation();
                adjustHp(side, 4);
              }}
            >
              +4
            </button>
          </div>
        )}
      </section>
    );
  };

  return (
    <section
      className={`hpt-page ${visible ? 'is-visible' : ''} ${settings.highContrastDark ? 'is-dark-table' : ''} ${isSideBySide ? 'is-side-by-side' : ''}`.trim()}
      data-testid="hp-tracker-page"
      aria-label="Nest and Castle HP Tracker"
      aria-hidden={!visible}
    >
      <div className="hpt-layout">
        {renderPlayerHalf(firstSide, invertFirst, 'first')}

        {/* Symmetric Taller Middle Bar: Left (3 widths) | Center Round Rect | Right (3 widths) */}
        <div className="hpt-divider-shell" role="toolbar" aria-label="HP Tracker Tools">
          <div className="hpt-bar-side hpt-bar-left">
            <button
              type="button"
              className={`hpt-tool-btn hpt-back-btn ${timerExpanded ? 'is-unit' : 'is-double'}`}
              data-testid="hpt-btn-back"
              aria-label="Back to Menu"
              title="Back to Menu"
              onClick={onClose}
            >
              <ArrowLeft size={20} />
              {!timerExpanded && <span className="hpt-btn-label">Back</span>}
            </button>

            {settings.showClockBar ? (
              <button
                type="button"
                className={`hpt-tool-btn hpt-clock-btn ${timerExpanded ? 'is-double is-running' : 'is-unit'} ${clockExpired ? 'is-expired' : ''}`.trim()}
                data-testid="hpt-btn-clock"
                aria-label="Stopwatch and Timer"
                title="Stopwatch or Timer"
                onClick={openClockModal}
              >
                {clockMode === 'countdown' ? <Hourglass size={19} /> : <Timer size={19} />}
                {timerExpanded && (
                  <span className="hpt-clock-mini-readout">{clockReadout}</span>
                )}
              </button>
            ) : (
              <span className="hpt-tool-spacer" aria-hidden="true" />
            )}
          </div>

          <div className="hpt-bar-center">
            {settings.showRoundCutin && (
              <div className="hpt-round-rect" data-testid="hpt-round-cutin" aria-label={`Round ${session.round}`}>
                <button
                  type="button"
                  className="hpt-round-btn"
                  data-testid="hpt-round-minus"
                  aria-label="Previous round"
                  disabled={session.round <= 1}
                  onClick={() => stepRound(-1)}
                >
                  −
                </button>
                <div className="hpt-round-center" key={roundPulse}>
                  <span className="hpt-round-kicker">RND</span>
                  <span className="hpt-round-num" data-testid="hpt-round-value">
                    {session.round}
                  </span>
                </div>
                <button
                  type="button"
                  className="hpt-round-btn"
                  data-testid="hpt-round-plus"
                  aria-label="Next round"
                  onClick={() => stepRound(1)}
                >
                  +
                </button>
              </div>
            )}
          </div>

          <div className="hpt-bar-side hpt-bar-right">
            <button
              type="button"
              className="hpt-tool-btn is-unit"
              data-testid="hpt-btn-coin"
              aria-label="Flip coin"
              title="Flip Coin"
              onClick={() => triggerCoinFlip(true)}
            >
              <Coins size={20} />
            </button>

            <button
              type="button"
              className="hpt-tool-btn is-unit"
              data-testid="hpt-btn-reset"
              aria-label="Reset match"
              title="Reset Match"
              onClick={openResetModal}
            >
              <RotateCcw size={20} />
            </button>

            <button
              type="button"
              className="hpt-tool-btn is-unit is-accent"
              data-testid="hpt-btn-settings"
              aria-label="Tracker settings"
              title="Customize Tracker"
              onClick={openSettingsModal}
            >
              <Settings size={20} />
            </button>
          </div>
        </div>

        {renderPlayerHalf(secondSide, false, 'second')}
      </div>

      {/* Stopwatch & Timer Popover */}
      {settings.showClockBar && clockOpen && (
        <div
          className="hpt-modal-backdrop"
          onClick={closeClockModal}
          role="dialog"
          aria-modal="true"
          aria-label="Clock controls"
        >
          <div
            className="hpt-modal-card hpt-clock-modal"
            data-testid="hpt-clock-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="hpt-modal-head">
              <h3>Match Clock</h3>
              <button
                type="button"
                className="hpt-icon-close"
                aria-label="Close clock controls"
                onClick={closeClockModal}
              >
                <X size={18} />
              </button>
            </div>

            <div className="hpt-mode-tabs" role="tablist" aria-label="Clock mode">
              <button
                type="button"
                role="tab"
                aria-selected={clockMode === 'stopwatch'}
                className={clockMode === 'stopwatch' ? 'is-on' : ''}
                data-testid="hpt-clock-mode-stopwatch"
                onClick={() => selectClockMode('stopwatch')}
              >
                Stopwatch
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={clockMode === 'countdown'}
                className={clockMode === 'countdown' ? 'is-on' : ''}
                data-testid="hpt-clock-mode-countdown"
                onClick={() => selectClockMode('countdown')}
              >
                Timer
              </button>
            </div>

            {clockMode === 'stopwatch' && (
              <div className="hpt-clock-body">
                <div className="hpt-clock-big" data-testid="hpt-stopwatch-readout">
                  {formatStopwatchMs(stopwatchMs)}
                </div>
                <div className="hpt-clock-actions">
                  <button
                    type="button"
                    className="hpt-btn-primary"
                    data-testid="hpt-clock-toggle"
                    onClick={() => {
                      playUiTabSelect();
                      setClockRunning((r) => !r);
                    }}
                  >
                    {clockRunning ? <Pause size={16} /> : <Play size={16} />}
                    {clockRunning ? 'Pause' : 'Start'}
                  </button>
                  <button type="button" className="hpt-btn-secondary" onClick={resetActiveClock}>
                    Reset
                  </button>
                </div>
              </div>
            )}

            {clockMode === 'countdown' && (
              <div className="hpt-clock-body">
                <div
                  className={`hpt-clock-big ${countdownMs <= 10000 ? 'is-urgent' : ''}`}
                  data-testid="hpt-countdown-readout"
                >
                  {formatClockMs(countdownMs)}
                </div>
                <div className="hpt-preset-row">
                  {COUNTDOWN_PRESETS.map((p) => (
                    <button
                      key={p.sec}
                      type="button"
                      className={`hpt-preset-btn ${settings.countdownPresetSec === p.sec ? 'is-on' : ''}`}
                      onClick={() => {
                        updateSetting('countdownPresetSec', p.sec);
                        setCountdownMs(p.sec * 1000);
                        setClockRunning(false);
                        setClockExpired(false);
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className="hpt-clock-actions">
                  <button
                    type="button"
                    className="hpt-btn-primary"
                    data-testid="hpt-clock-toggle"
                    onClick={() => {
                      playUiTabSelect();
                      if (countdownMs <= 0) setCountdownMs(settings.countdownPresetSec * 1000);
                      setClockExpired(false);
                      setClockRunning((r) => !r);
                    }}
                  >
                    {clockRunning ? <Pause size={16} /> : <Play size={16} />}
                    {clockRunning ? 'Pause' : 'Start'}
                  </button>
                  <button type="button" className="hpt-btn-secondary" onClick={resetActiveClock}>
                    Reset
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tabletop 3D Coin Flipper Modal */}
      {coinModalOpen && (
        <div
          className="hpt-modal-backdrop"
          data-testid="hpt-coin-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Tabletop coin flipper"
          onClick={closeCoinModal}
        >
          <div className="hpt-coin-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="coin-stage">
              <div
                key={coinFlipSeq}
                className={`coin-3d ${coinResult === 'B' ? 'land-birds' : 'land-pigs'}`}
              >
                <div className="coin-face coin-face-birds">
                  <span className="coin-emoji" aria-hidden="true">🐦</span>
                  <span className="coin-face-label">BIRDS</span>
                </div>
                <div className="coin-face coin-face-pigs">
                  <span className="coin-emoji" aria-hidden="true">🐷</span>
                  <span className="coin-face-label">PIGS</span>
                </div>
              </div>
            </div>

            <div className={`hpt-coin-result ${coinRevealed ? 'is-revealed' : ''}`}>
              <div className="hpt-coin-winner" data-testid="hpt-coin-winner">
                {coinResult === 'B' ? `${settings.nestLabel} (Birds)` : `${settings.castleLabel} (Pigs)`}
              </div>
              <div className="hpt-coin-actions">
                <button
                  type="button"
                  className="hpt-btn-primary"
                  data-testid="hpt-coin-reflip"
                  onClick={() => triggerCoinFlip(false)}
                >
                  Flip Again
                </button>
                <button
                  type="button"
                  className="hpt-btn-secondary"
                  onClick={closeCoinModal}
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reset Confirmation Modal */}
      {resetConfirmOpen && (
        <div
          className="hpt-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Reset match confirmation"
          onClick={closeResetModal}
        >
          <div className="hpt-modal-card hpt-confirm-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Reset Match?</h3>
            <p>
              Sets both bases back to <strong>{settings.startingHp} HP</strong>, Round 1, 1 Egg/Snout, and clears active timers.
            </p>
            <div className="hpt-clock-actions">
              <button
                type="button"
                className="hpt-btn-danger"
                data-testid="hpt-confirm-reset"
                onClick={() => handleResetMatch()}
              >
                Reset Match
              </button>
              <button
                type="button"
                className="hpt-btn-secondary"
                onClick={closeResetModal}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customization Settings Modal */}
      {settingsOpen && (
        <div
          className="hpt-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="HP Tracker Settings"
          onClick={closeSettingsModal}
        >
          <div
            className="hpt-modal-card hpt-settings-modal"
            data-testid="hpt-settings-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="hpt-modal-head">
              <h3>Tracker Settings</h3>
              <button
                type="button"
                className="hpt-icon-close"
                aria-label="Close settings"
                onClick={closeSettingsModal}
              >
                <X size={18} />
              </button>
            </div>

            <div className="hpt-settings-body">
              <div className="hpt-setting-group">
                <div className="hpt-setting-title">
                  <Music size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 6 }} />
                  Match Soundtrack
                </div>
                <select
                  className="hpt-select"
                  data-testid="hpt-music-series"
                  aria-label="HP Tracker Soundtrack"
                  value={settings.musicSeries}
                  onChange={(e) => updateSetting('musicSeries', e.target.value as HpTrackerMusicChoice)}
                >
                  <option value="random">Random (Default)</option>
                  <option value="off">Off</option>
                  {ALL_SERIES_IDS.map((seriesId) => (
                    <option key={seriesId} value={seriesId}>
                      {SERIES_DISPLAY_NAMES[seriesId]}
                    </option>
                  ))}
                </select>
                <p className="hpt-setting-note">
                  Tracks advance automatically with the Round counter and switch to the Low HP theme at 5 HP or less.
                </p>
              </div>

              <div className="hpt-setting-group">
                <div className="hpt-setting-title">Table Orientation</div>
                <div className="hpt-mode-tabs">
                  {(
                    [
                      { id: 'face-to-face', label: 'Face-to-Face' },
                      { id: 'upright-vertical', label: 'Top & Bottom' },
                      { id: 'side-by-side', label: 'Side-by-Side' },
                    ] as { id: TrackerOrientation; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={settings.orientation === opt.id ? 'is-on' : ''}
                      data-testid={`hpt-orient-${opt.id}`}
                      onClick={() => updateSetting('orientation', opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="hpt-btn-secondary hpt-swap-btn"
                  data-testid="hpt-btn-swap-sides"
                  onClick={() => updateSetting('swapSides', !settings.swapSides)}
                >
                  <ArrowUpDown size={15} />
                  Swap Sides ({settings.swapSides ? `${settings.nestLabel} Top` : `${settings.castleLabel} Top`})
                </button>
              </div>

              <div className="hpt-setting-group">
                <div className="hpt-setting-title">Starting Base HP</div>
                <div className="hpt-preset-row">
                  {HP_PRESETS.map((hp) => (
                    <button
                      key={hp}
                      type="button"
                      className={`hpt-preset-btn ${settings.startingHp === hp ? 'is-on' : ''}`}
                      onClick={() => updateSetting('startingHp', hp)}
                    >
                      {hp} HP
                    </button>
                  ))}
                </div>
                <div className="hpt-inline-num-row">
                  <label htmlFor="hpt-custom-hp">Custom Starting HP</label>
                  <input
                    id="hpt-custom-hp"
                    type="number"
                    min={1}
                    max={999}
                    value={settings.startingHp}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (Number.isFinite(val)) updateSetting('startingHp', Math.max(1, Math.min(999, val)), false);
                    }}
                  />
                  <button
                    type="button"
                    className="hpt-btn-primary hpt-apply-hp-btn"
                    onClick={() => {
                      handleResetMatch(settings);
                      closeSettingsModal();
                    }}
                  >
                    Apply Now
                  </button>
                </div>
              </div>

              <div className="hpt-setting-group">
                <div className="hpt-setting-title">Player Names</div>
                <div className="hpt-names-grid">
                  <label className="hpt-field">
                    <span>Birds Player</span>
                    <input
                      type="text"
                      maxLength={18}
                      value={settings.nestLabel}
                      onChange={(e) => updateSetting('nestLabel', e.target.value, false)}
                      placeholder="Nest"
                    />
                  </label>
                  <label className="hpt-field">
                    <span>Pigs Player</span>
                    <input
                      type="text"
                      maxLength={18}
                      value={settings.castleLabel}
                      onChange={(e) => updateSetting('castleLabel', e.target.value, false)}
                      placeholder="Castle"
                    />
                  </label>
                </div>
              </div>

              <div className="hpt-setting-group">
                <div className="hpt-setting-title">Modules &amp; Tabletop QOL</div>
                <div className="hpt-toggle-list">
                  <label className="hpt-toggle-row">
                    <span>Round Tracker</span>
                    <input
                      type="checkbox"
                      checked={settings.showRoundCutin}
                      onChange={(e) => updateSetting('showRoundCutin', e.target.checked)}
                    />
                  </label>
                  <label className="hpt-toggle-row">
                    <span>Egg &amp; Snout Trackers</span>
                    <input
                      type="checkbox"
                      checked={settings.showResourceTrackers}
                      onChange={(e) => updateSetting('showResourceTrackers', e.target.checked)}
                    />
                  </label>
                  <label className="hpt-toggle-row">
                    <span>Quick ±4 HP Buttons</span>
                    <input
                      type="checkbox"
                      checked={settings.showFiveButtons}
                      onChange={(e) => updateSetting('showFiveButtons', e.target.checked)}
                    />
                  </label>
                  <label className="hpt-toggle-row">
                    <span>Stopwatch / Timer</span>
                    <input
                      type="checkbox"
                      checked={settings.showClockBar}
                      onChange={(e) => updateSetting('showClockBar', e.target.checked)}
                    />
                  </label>
                  <label className="hpt-toggle-row">
                    <span>Darken Backdrop</span>
                    <input
                      type="checkbox"
                      checked={settings.highContrastDark}
                      onChange={(e) => updateSetting('highContrastDark', e.target.checked)}
                    />
                  </label>
                  <label className="hpt-toggle-row">
                    <span>Sound Effects</span>
                    <input
                      type="checkbox"
                      checked={settings.soundEnabled}
                      onChange={(e) => updateSetting('soundEnabled', e.target.checked)}
                    />
                  </label>
                  <label className="hpt-toggle-row">
                    <span>Keep Screen Awake</span>
                    <input
                      type="checkbox"
                      checked={settings.keepScreenAwake}
                      onChange={(e) => updateSetting('keepScreenAwake', e.target.checked)}
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="hpt-modal-foot">
              <button
                type="button"
                className="hpt-btn-primary"
                onClick={closeSettingsModal}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
