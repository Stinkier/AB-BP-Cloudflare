import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { type PublicCard, type Rarity } from '../game/cards';
import { getActivePublicCards } from '../data/v4PreviewOverrides';
import { getPreReleaseUpdates, subscribePreReleaseUpdates } from '../utils/preRelease';
import {
  DIGITAL_BATCH_SIZE,
  PHYSICAL_BATCH_SIZE,
  POOL_FILTER_LABELS,
  RARITY_LABELS,
  buildCollectiblePackPool,
  computePoolCollectionStats,
  formatPercent,
  formatRaritySummary,
  getBatchSize,
  getDigitalPityDisplay,
  getPackSize,
  isNextDigitalPackGuaranteed,
  loadPackSimStats,
  openSimulatedBatch,
  openSimulatedPack,
  resetModeSessionStats,
  savePackSimStats,
  type BatchOpenResult,
  type OpenedCard,
  type OpenedPackResult,
  type PackMode,
  type PackSimStats,
  type PoolFilter,
} from '../utils/packSimUtils';
import {
  playCrateExplosionSound,
  playCrateHitSound,
  playLegendaryRevealSound,
  playPackLandSound,
  playRareRevealSound,
  playRewardDropSound,
  playUiPopupEnter,
  playUiPopupLeave,
  playUiTabSelect,
  preloadPackSimAudio,
  type CrateMaterial,
} from '../utils/audio';
import { BoosterPackCover } from './BoosterPackCover';
import { PhysicalBoosterBox, ShowdownFivePackCluster } from './PackBundleVisuals';
import { CardBack, FullCard, MiniCard } from './CardVisuals';
import { ZoomModal } from './Modals';
import { IosTiltShinePill } from './IosTiltShinePill';
import { AudioIconButton } from './AudioControlsModal';
import { PackBatchSummary } from './PackBatchSummary';
import { PackSimInfoModal } from './PackSimInfoModal';

interface PackSimulatorPageProps {
  visible: boolean;
  onClose: () => void;
  onOpenAudio?: () => void;
}

type PackProduct = 'single' | 'batch';
type PackPhase =
  | 'idle'
  | 'charging'
  | 'vibrating'
  | 'bursting'
  | 'revealing'
  | 'summary'
  | 'batch-summary';
type TransitionState = 'none' | 'entering' | 'exiting';

// Timings calibrated to uploaded SFX waveforms
const CRATE_HIT3_VIBRATE_MS = 640; // Matches 0.64s hit+buildup inside wood/metal/gold explosion WAVs before the boom
const CRATE_BURST_MS: Record<CrateMaterial, number> = {
  wood: 760,
  metal: 860,
  gold: 980,
};
const PACK_FLY_OUT_MS = 260;
const PACK_FLY_IN_MS = 340;
const PACK_FLY_IN_LAND_SFX_MS = 160; // Drop WAV peak (~40–60ms) hits right as pack inches downward at landing
const FLIP_STING_DELAY_SEC = 0.42; // Plays Rare/Legendary sting right after flip animation & sound

const LIGHT_RAY_ANGLES = Array.from({ length: 16 }, (_, i) => i * 22.5);
const POOL_FILTERS: PoolFilter[] = ['all', 'B', 'P'];

function useIsMobilePortrait(): boolean {
  const getMatch = () => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(max-width: 767px) and (orientation: portrait)').matches;
  };
  const [matches, setMatches] = useState<boolean>(getMatch);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 767px) and (orientation: portrait)');
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  return matches;
}

function getRarityClass(rarity: Rarity): string {
  if (rarity === 'L') return 'rarity-l';
  if (rarity === 'R') return 'rarity-r';
  return 'rarity-c';
}

function getModeTitle(mode: PackMode, product: PackProduct): string {
  if (mode === 'digital') {
    return product === 'batch'
      ? '5× Showdown Packs'
      : 'Angry Birds & Bad Piggies Showdown';
  }
  return product === 'batch' ? '24-Pack Booster Box' : 'Angry Birds & Bad Piggies';
}

function getCrateMaterial(mode: PackMode, product: PackProduct): CrateMaterial {
  if (mode === 'digital') return 'wood';
  return product === 'batch' ? 'gold' : 'metal';
}

export function PackSimulatorPage({ visible, onClose, onOpenAudio }: PackSimulatorPageProps) {
  const [isV4Preview, setIsV4Preview] = useState<boolean>(() => getPreReleaseUpdates());
  useEffect(() => subscribePreReleaseUpdates(setIsV4Preview), []);
  const allCards = useMemo<Record<string, PublicCard>>(() => getActivePublicCards(isV4Preview), [isV4Preview]);
  const pools = useMemo(
    () => ({
      all: buildCollectiblePackPool(allCards, 'all'),
      B: buildCollectiblePackPool(allCards, 'B'),
      P: buildCollectiblePackPool(allCards, 'P'),
    }),
    [allCards]
  );
  const isMobilePortrait = useIsMobilePortrait();

  const [stats, setStats] = useState<PackSimStats>(() => loadPackSimStats());
  const [mode, setMode] = useState<PackMode>('digital');
  const [product, setProduct] = useState<PackProduct>('single');
  const [displayMode, setDisplayMode] = useState<PackMode>('digital');
  const [displayProduct, setDisplayProduct] = useState<PackProduct>('single');
  const [transitionState, setTransitionState] = useState<TransitionState>('none');

  const [poolFilter, setPoolFilter] = useState<PoolFilter>('all');
  const [phase, setPhase] = useState<PackPhase>('idle');
  const [hitCount, setHitCount] = useState<0 | 1 | 2 | 3>(0);

  const [currentPack, setCurrentPack] = useState<OpenedPackResult | null>(null);
  const [currentBatch, setCurrentBatch] = useState<BatchOpenResult | null>(null);
  const [revealedCount, setRevealedCount] = useState(0);
  const [flipSeq, setFlipSeq] = useState(0);
  const [zoomState, setZoomState] = useState<{ list: OpenedCard[]; index: number } | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const chargeTimerRef = useRef<number | null>(null);
  const burstTimerRef = useRef<number | null>(null);
  const enterTimerRef = useRef<number | null>(null);
  const landSfxTimerRef = useRef<number | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const wasVisibleRef = useRef(false);
  const statsRef = useRef(stats);
  statsRef.current = stats;
  const pendingStatsRef = useRef<PackSimStats | null>(null);

  const commitPendingStats = useCallback(() => {
    const pending = pendingStatsRef.current;
    if (!pending) return;
    pendingStatsRef.current = null;
    setStats(pending);
  }, []);

  const clearActionTimers = useCallback(() => {
    if (chargeTimerRef.current !== null) {
      window.clearTimeout(chargeTimerRef.current);
      chargeTimerRef.current = null;
    }
    if (burstTimerRef.current !== null) {
      window.clearTimeout(burstTimerRef.current);
      burstTimerRef.current = null;
    }
  }, []);

  const clearTransitionTimers = useCallback(() => {
    if (enterTimerRef.current !== null) {
      window.clearTimeout(enterTimerRef.current);
      enterTimerRef.current = null;
    }
    if (landSfxTimerRef.current !== null) {
      window.clearTimeout(landSfxTimerRef.current);
      landSfxTimerRef.current = null;
    }
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
  }, []);

  const playFlyIn = useCallback(
    (nextMode: PackMode, nextProduct: PackProduct, withSound = true) => {
      clearTransitionTimers();
      setDisplayMode(nextMode);
      setDisplayProduct(nextProduct);
      setHitCount(0);
      setTransitionState('entering');
      if (withSound) {
        landSfxTimerRef.current = window.setTimeout(() => {
          landSfxTimerRef.current = null;
          playPackLandSound();
        }, PACK_FLY_IN_LAND_SFX_MS);
      }
      enterTimerRef.current = window.setTimeout(() => {
        enterTimerRef.current = null;
        setTransitionState('none');
      }, PACK_FLY_IN_MS);
    },
    [clearTransitionTimers]
  );

  const transitionToPack = useCallback(
    (nextMode: PackMode, nextProduct: PackProduct, immediateFromSummary = false) => {
      clearActionTimers();
      clearTransitionTimers();
      pendingStatsRef.current = null;
      setMode(nextMode);
      setProduct(nextProduct);
      setHitCount(0);
      setCurrentPack(null);
      setCurrentBatch(null);
      setRevealedCount(0);
      setZoomState(null);

      if (immediateFromSummary) {
        setPhase('idle');
        playFlyIn(nextMode, nextProduct, true);
        return;
      }

      setPhase('idle');
      setTransitionState('exiting');
      exitTimerRef.current = window.setTimeout(() => {
        exitTimerRef.current = null;
        playFlyIn(nextMode, nextProduct, true);
      }, PACK_FLY_OUT_MS);
    },
    [clearActionTimers, clearTransitionTimers, playFlyIn]
  );

  // Save isolated stats
  useEffect(() => {
    savePackSimStats(stats);
  }, [stats]);

  // Cleanup all timers on unmount
  useEffect(() => {
    return () => {
      clearActionTimers();
      clearTransitionTimers();
    };
  }, [clearActionTimers, clearTransitionTimers]);

  // Preload crate/drop/flip SFX and fly the initial pack in when entering Pack Simulator
  useEffect(() => {
    if (visible && !wasVisibleRef.current) {
      preloadPackSimAudio();
      playFlyIn(mode, product, true);
    } else if (!visible && wasVisibleRef.current) {
      clearActionTimers();
      clearTransitionTimers();
      setZoomState(null);
      setInfoOpen(false);
      setConfirmResetOpen(false);
      setHitCount(0);
      setTransitionState('none');
      if (phase === 'charging' || phase === 'vibrating' || phase === 'bursting') {
        pendingStatsRef.current = null;
        setPhase('idle');
      }
    }
    wasVisibleRef.current = visible;
  }, [visible, mode, product, phase, playFlyIn, clearActionTimers, clearTransitionTimers]);

  const controlsLocked =
    phase === 'charging' ||
    phase === 'vibrating' ||
    phase === 'bursting' ||
    phase === 'revealing';

  const activePool = pools[poolFilter];
  const activeModeStats = stats[mode];
  const poolCollection = useMemo(
    () => computePoolCollectionStats(activeModeStats, activePool),
    [activeModeStats, activePool]
  );

  const totalInPack = currentPack?.cards.length ?? getPackSize(mode);
  const remainingCount = Math.max(0, totalInPack - revealedCount);
  const lastRevealedCard: OpenedCard | null =
    currentPack && revealedCount > 0 ? currentPack.cards[revealedCount - 1] : null;
  const nextCardToReveal: OpenedCard | null =
    currentPack && revealedCount < currentPack.cards.length
      ? currentPack.cards[revealedCount]
      : null;
  const isNextGuaranteedRare = Boolean(nextCardToReveal?.guaranteedRarePlus);

  // Stats (including Legendary Pity and C/R/L totals) are held in pendingStatsRef
  // and only committed when the Summary screen is reached.
  const nextPackGuaranteed = isNextDigitalPackGuaranteed(stats);

  const handleSelectMode = (nextMode: PackMode) => {
    if (controlsLocked || nextMode === mode) return;
    playUiTabSelect();
    const fromSummary = phase === 'summary' || phase === 'batch-summary';
    transitionToPack(nextMode, product, fromSummary);
  };

  const handleSelectProduct = (nextProduct: PackProduct) => {
    if (controlsLocked || nextProduct === product) return;
    playUiTabSelect();
    const fromSummary = phase === 'summary' || phase === 'batch-summary';
    transitionToPack(mode, nextProduct, fromSummary);
  };

  const handleSelectPoolFilter = (nextFilter: PoolFilter) => {
    if (controlsLocked || nextFilter === poolFilter) return;
    playUiTabSelect();
    setPoolFilter(nextFilter);
  };

  const executeSingleBurst = useCallback(
    (targetMode: PackMode, material: CrateMaterial, playExplosionSfx = true) => {
      const { result, nextStats } = openSimulatedPack(targetMode, statsRef.current, {
        cardsMap: allCards,
        pool: pools[poolFilter],
        poolFilter,
      });
      pendingStatsRef.current = nextStats;
      setCurrentPack(result);
      setCurrentBatch(null);
      setRevealedCount(0);
      setFlipSeq(0);
      setPhase('bursting');
      if (playExplosionSfx) {
        playCrateExplosionSound(material);
      }

      burstTimerRef.current = window.setTimeout(() => {
        burstTimerRef.current = null;
        setHitCount(0);
        setPhase('revealing');
      }, CRATE_BURST_MS[material]);
    },
    [allCards, poolFilter, pools]
  );

  const executeBatchBurst = useCallback(
    (targetMode: PackMode, material: CrateMaterial, playExplosionSfx = true) => {
      const batchCount = getBatchSize(targetMode);
      const { result, nextStats } = openSimulatedBatch(targetMode, batchCount, statsRef.current, {
        cardsMap: allCards,
        pool: pools[poolFilter],
        poolFilter,
      });
      pendingStatsRef.current = nextStats;
      setCurrentBatch(result);
      setCurrentPack(null);
      setPhase('bursting');

      if (playExplosionSfx) {
        playCrateExplosionSound(material);
      }

      burstTimerRef.current = window.setTimeout(() => {
        burstTimerRef.current = null;
        setHitCount(0);
        commitPendingStats();
        setPhase('batch-summary');
      }, CRATE_BURST_MS[material]);
    },
    [allCards, poolFilter, pools, commitPendingStats]
  );

  const handleInteractPack = useCallback(() => {
    if (
      phase === 'charging' ||
      phase === 'vibrating' ||
      phase === 'bursting' ||
      transitionState === 'exiting'
    ) {
      return;
    }

    const material = getCrateMaterial(mode, product);

    // All packs & bundles use the 3-click Bad Piggies crate feel (wood for Showdown 1×/5×, metal for Tabletop 1×, gold for 24-Pack Box)
    const nextHit = (Math.min(3, hitCount + 1) as 1 | 2 | 3);
    setHitCount(nextHit);

    if (nextHit < 3) {
      playCrateHitSound(material);
      return;
    }

    // 3rd hit: start the crate explosion WAV immediately (it includes the 3rd hit + 640ms buildup),
    // vibrate at max squeeze/bulge during the buildup, then explode RIGHT on the audio boom!
    clearActionTimers();
    setZoomState(null);
    setPhase('vibrating');
    playCrateExplosionSound(material);
    chargeTimerRef.current = window.setTimeout(() => {
      chargeTimerRef.current = null;
      if (product === 'single') {
        executeSingleBurst(mode, material, false);
      } else {
        executeBatchBurst(mode, material, false);
      }
    }, CRATE_HIT3_VIBRATE_MS);
  }, [
    phase,
    transitionState,
    mode,
    product,
    hitCount,
    clearActionTimers,
    executeSingleBurst,
    executeBatchBurst,
  ]);

  const handleFlipNext = useCallback(() => {
    if (phase !== 'revealing' || !currentPack) return;
    if (revealedCount >= currentPack.cards.length) {
      playUiTabSelect();
      commitPendingStats();
      setPhase('summary');
      return;
    }

    const nextCard = currentPack.cards[revealedCount];
    setRevealedCount((prev) => prev + 1);
    setFlipSeq((s) => s + 1);

    // Always play 1 random reward_drop sound on card reveal/flip
    playRewardDropSound();

    // Play Rare / Legendary stings AFTER flip animation & flip sound finish
    if (nextCard.rarity === 'L') {
      playLegendaryRevealSound(FLIP_STING_DELAY_SEC);
    } else if (nextCard.rarity === 'R') {
      playRareRevealSound(FLIP_STING_DELAY_SEC);
    }
  }, [currentPack, phase, revealedCount, commitPendingStats]);

  const handleSkipToSummary = useCallback(() => {
    if (phase !== 'revealing' || !currentPack) return;
    playUiTabSelect();
    setRevealedCount(currentPack.cards.length);
    commitPendingStats();
    setPhase('summary');
  }, [currentPack, phase, commitPendingStats]);

  const handleViewSummary = useCallback(() => {
    if (!currentPack) return;
    playUiTabSelect();
    commitPendingStats();
    setPhase('summary');
  }, [currentPack, commitPendingStats]);

  const handleBackToSelect = useCallback(() => {
    transitionToPack(mode, product, true);
  }, [mode, product, transitionToPack]);

  const handleConfirmResetSession = () => {
    playUiPopupLeave();
    pendingStatsRef.current = null;
    setStats((prev) => resetModeSessionStats(prev, mode));
    setConfirmResetOpen(false);
  };

  const useSimpleSummaryGrid = isMobilePortrait && currentPack?.mode === 'physical';

  // Keyboard accessibility
  useEffect(() => {
    if (!visible || zoomState !== null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (confirmResetOpen) {
          playUiPopupLeave();
          setConfirmResetOpen(false);
        } else if (infoOpen) {
          playUiPopupLeave();
          setInfoOpen(false);
        } else if (phase === 'summary' || phase === 'batch-summary') {
          handleBackToSelect();
        } else if (phase === 'idle') {
          onClose();
        }
      } else if (
        (e.key === ' ' || e.key === 'Enter') &&
        phase === 'revealing' &&
        !infoOpen &&
        !confirmResetOpen
      ) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON') return;
        e.preventDefault();
        handleFlipNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    visible,
    phase,
    zoomState,
    infoOpen,
    confirmResetOpen,
    handleBackToSelect,
    handleFlipNext,
    onClose,
  ]);

  const activeZoomCard =
    zoomState && zoomState.list[zoomState.index] ? zoomState.list[zoomState.index] : null;

  const legPackPct =
    activeModeStats.packsOpened > 0
      ? formatPercent(activeModeStats.packsWithLegendary / activeModeStats.packsOpened, 1)
      : '0.0%';

  const activeCrateMaterial = getCrateMaterial(displayMode, displayProduct);
  const ctaLabel = (() => {
    if (phase === 'charging' || phase === 'vibrating' || phase === 'bursting') {
      return 'Opening...';
    }
    const baseName =
      product === 'batch'
        ? mode === 'digital'
          ? `Open ${DIGITAL_BATCH_SIZE} Packs`
          : `Open ${PHYSICAL_BATCH_SIZE}-Pack Box`
        : 'Open Pack';
    if (hitCount === 0) return baseName;
    return 'Keep tapping!';
  })();

  const burstClass =
    phase === 'bursting'
      ? `is-bursting is-${activeCrateMaterial}`
      : '';

  const hitStageClass =
    phase === 'vibrating'
      ? 'is-hit-3 is-vibrating'
      : phase === 'bursting'
        ? 'is-bursting'
        : hitCount === 1
          ? 'is-hit-1'
          : hitCount === 2
            ? 'is-hit-2'
            : '';

  const transitionClass =
    transitionState === 'entering'
      ? 'is-fly-in'
      : transitionState === 'exiting'
        ? 'is-fly-out'
        : '';

  return (
    <div
      className={`collection-page pack-sim-page ${visible ? 'is-visible' : ''}`}
      data-testid="pack-simulator-page"
      data-phase={phase}
      data-mode={mode}
      data-product={product}
      data-hit-count={hitCount}
      data-pool-filter={poolFilter}
      aria-hidden={!visible}
    >
      <header className="pack-sim-topbar">
        <button
          type="button"
          className="pack-sim-back-btn"
          data-testid="btn-pack-sim-back"
          onClick={onClose}
        >
          <ArrowLeft size={18} aria-hidden="true" />
          <span>Back</span>
        </button>

        <h1 className="pack-sim-heading">Pack Simulator</h1>

        <div className="pack-sim-topbar-right">
          {onOpenAudio && (
            <AudioIconButton
              onClick={onOpenAudio}
              className="pack-sim-audio-btn"
              testId="btn-pack-sim-audio"
            />
          )}
          <button
            type="button"
            className="pack-sim-info-btn"
            data-testid="pack-sim-info-btn"
            onClick={() => {
              playUiPopupEnter();
              setInfoOpen(true);
            }}
          >
            Odds &amp; Info
          </button>
        </div>
      </header>

      <div className="pack-sim-body">
        {/* Mode Switcher Bar */}
        <section className="pack-sim-controls" aria-label="Pack mode selection">
          <div
            className={`pack-sim-mode-seg ${controlsLocked ? 'is-disabled' : ''}`}
            role="group"
            aria-label="Choose booster pack type"
            data-testid="pack-mode-switcher"
          >
            <button
              type="button"
              className={`pack-sim-mode-btn ${mode === 'digital' ? 'is-active is-digital' : ''}`}
              data-testid="pack-mode-digital"
              disabled={controlsLocked}
              aria-pressed={mode === 'digital'}
              onClick={() => handleSelectMode('digital')}
            >
              <span className="pack-sim-mode-main">Showdown</span>
              <span className="pack-sim-mode-sub">6 Cards</span>
            </button>
            <button
              type="button"
              className={`pack-sim-mode-btn ${mode === 'physical' ? 'is-active is-physical' : ''}`}
              data-testid="pack-mode-physical"
              disabled={controlsLocked}
              aria-pressed={mode === 'physical'}
              onClick={() => handleSelectMode('physical')}
            >
              <span className="pack-sim-mode-main">Tabletop</span>
              <span className="pack-sim-mode-sub">12 Cards</span>
            </button>
          </div>

          {mode === 'digital' && (
            <div className="pack-sim-meta-row">
              <div
                className={`pack-sim-pity-badge ${nextPackGuaranteed ? 'is-guaranteed' : ''}`}
                data-testid="digital-pity-indicator"
                aria-live="polite"
              >
                <Sparkles size={14} aria-hidden="true" />
                <span>{getDigitalPityDisplay(stats)}</span>
                {nextPackGuaranteed && (
                  <span className="pack-sim-pity-tag">Guaranteed Legendary!</span>
                )}
              </div>
            </div>
          )}
        </section>

        {/* PHASE 1–2: Sealed Pack / Cluster / Box Select + Fly Transitions + Opening Animations */}
        {(phase === 'idle' ||
          phase === 'charging' ||
          phase === 'vibrating' ||
          phase === 'bursting') && (
          <main className="pack-sim-stage pack-sim-pack-stage">
            <div className="pack-sim-filter-row">
              {/* Quantity / Bundle Switcher */}
              <div
                className={`pack-sim-qty-seg ${controlsLocked ? 'is-disabled' : ''}`}
                role="group"
                aria-label="Choose pack quantity"
                data-testid="pack-product-switcher"
              >
                <button
                  type="button"
                  className={`pack-sim-pool-btn ${product === 'single' ? `is-active ${mode === 'digital' ? 'is-digital-qty' : 'is-physical-qty'}` : ''}`}
                  data-testid="pack-product-single"
                  disabled={controlsLocked}
                  aria-pressed={product === 'single'}
                  onClick={() => handleSelectProduct('single')}
                >
                  1 Pack
                </button>
                <button
                  type="button"
                  className={`pack-sim-pool-btn ${product === 'batch' ? `is-active ${mode === 'digital' ? 'is-digital-qty' : 'is-physical-qty'}` : ''}`}
                  data-testid="pack-product-batch"
                  disabled={controlsLocked}
                  aria-pressed={product === 'batch'}
                  onClick={() => handleSelectProduct('batch')}
                >
                  {mode === 'digital' ? `${DIGITAL_BATCH_SIZE} Packs` : `${PHYSICAL_BATCH_SIZE}-Pack Box`}
                </button>
              </div>

              {/* Card Pool Filter */}
              <div
                className={`pack-sim-pool-seg ${controlsLocked ? 'is-disabled' : ''}`}
                role="group"
                aria-label="Filter card pool"
                data-testid="pack-pool-filter"
              >
                {POOL_FILTERS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    className={`pack-sim-pool-btn ${poolFilter === f ? `is-active is-${f.toLowerCase()}` : ''}`}
                    data-testid={`pool-filter-${f}`}
                    disabled={controlsLocked}
                    aria-pressed={poolFilter === f}
                    onClick={() => handleSelectPoolFilter(f)}
                  >
                    {POOL_FILTER_LABELS[f]}
                  </button>
                ))}
              </div>
            </div>

            <div className="pack-sim-pack-arena">
              <div
                className={`pack-sim-aura ${displayMode === 'digital' ? 'is-digital' : 'is-physical'} ${
                  hitCount > 0 ? `is-hit-${hitCount}` : ''
                } ${
                  phase === 'vibrating'
                    ? 'is-vibrating'
                    : phase === 'bursting'
                      ? burstClass
                      : ''
                }`}
                aria-hidden="true"
              />

              {phase === 'bursting' && (
                <div
                  className={`pack-sim-rays ${burstClass}`}
                  data-testid="pack-burst-rays"
                  aria-hidden="true"
                >
                  {LIGHT_RAY_ANGLES.map((deg) => (
                    <span
                      key={deg}
                      className="pack-sim-ray"
                      style={{ transform: `rotate(${deg}deg)` }}
                    />
                  ))}
                </div>
              )}

              {phase === 'bursting' && (
                <div className={`pack-sim-flash ${burstClass}`} aria-hidden="true" />
              )}

              <div className={`pack-sim-fly-wrap ${transitionClass}`}>
                <button
                  key={`${displayMode}-${displayProduct}`}
                  type="button"
                  className={`pack-sim-pack-btn ${
                    displayProduct === 'batch' ? 'is-bundle' : ''
                  } ${hitStageClass} ${hitCount > 0 && phase === 'idle' ? 'is-hit-bump' : ''}`}
                  data-testid="sealed-booster-pack"
                  aria-label={`Open ${getModeTitle(displayMode, displayProduct)}`}
                  disabled={
                    phase === 'charging' ||
                    phase === 'vibrating' ||
                    phase === 'bursting' ||
                    transitionState === 'exiting'
                  }
                  onClick={handleInteractPack}
                >
                  {phase === 'bursting' && displayProduct === 'single' ? (
                    <div className="pack-sim-split-wrap" aria-hidden="true">
                      <div className="pack-sim-split-half is-top">
                        <BoosterPackCover mode={displayMode} />
                      </div>
                      <div className="pack-sim-split-half is-bottom">
                        <BoosterPackCover mode={displayMode} />
                      </div>
                    </div>
                  ) : displayProduct === 'batch' ? (
                    displayMode === 'digital' ? (
                      <ShowdownFivePackCluster />
                    ) : (
                      <PhysicalBoosterBox />
                    )
                  ) : (
                    <BoosterPackCover mode={displayMode} />
                  )}
                </button>
              </div>
            </div>

            <div className="pack-sim-open-cta-row">
              <button
                type="button"
                className={`pack-sim-primary-btn ${mode === 'physical' ? 'is-physical' : 'is-digital'}`}
                data-testid="btn-open-pack"
                disabled={
                  phase === 'charging' ||
                  phase === 'vibrating' ||
                  phase === 'bursting' ||
                  transitionState === 'exiting'
                }
                onClick={handleInteractPack}
              >
                {ctaLabel}
              </button>
            </div>

            {/* Persistent Per-Mode Session Stats */}
            <section
              className="pack-sim-stats-panel"
              aria-label={`${mode === 'digital' ? 'Showdown' : 'Tabletop'} session stats`}
              data-testid="pack-session-stats"
            >
              <div className="pack-sim-stats-head">
                <span className="pack-sim-stats-title">
                  {mode === 'digital' ? 'Showdown' : 'Tabletop'} Session
                </span>
                <button
                  type="button"
                  className="pack-sim-reset-btn"
                  data-testid="btn-reset-session"
                  disabled={controlsLocked}
                  onClick={() => {
                    playUiPopupEnter();
                    setConfirmResetOpen(true);
                  }}
                >
                  <Trash2 size={13} aria-hidden="true" />
                  <span>Reset Session</span>
                </button>
              </div>

              <div className="pack-sim-stats-grid">
                <div className="pack-sim-stat-cell">
                  <span>Packs Opened</span>
                  <strong data-testid="stat-packs-opened">{activeModeStats.packsOpened}</strong>
                </div>
                <div className="pack-sim-stat-cell">
                  <span>C / R / L Pulled</span>
                  <strong data-testid="stat-rarity-totals">
                    {activeModeStats.commons} / {activeModeStats.rares} /{' '}
                    {activeModeStats.legendaries}
                  </strong>
                </div>
                <div className="pack-sim-stat-cell">
                  <span>≥1 Legendary</span>
                  <strong data-testid="stat-leg-packs">
                    {activeModeStats.packsWithLegendary} ({legPackPct})
                  </strong>
                </div>
                <div className="pack-sim-stat-cell">
                  <span>Dud Packs ({mode === 'digital' ? '5C+1R' : '10C+2R'})</span>
                  <strong data-testid="stat-dud-packs">{activeModeStats.dudPacks}</strong>
                </div>
                <div className="pack-sim-stat-cell">
                  <span>Unique ({POOL_FILTER_LABELS[poolFilter]})</span>
                  <strong data-testid="stat-unique-cards">
                    {poolCollection.uniqueCollected} / {poolCollection.poolTotal}
                  </strong>
                </div>
                <div className="pack-sim-stat-cell">
                  <span>Excess (&gt;3×)</span>
                  <strong data-testid="stat-excess-copies">{poolCollection.excessCopies}</strong>
                </div>
              </div>
            </section>
          </main>
        )}

        {/* PHASE 3: Card-by-Card Stack Flip Stage */}
        {phase === 'revealing' && currentPack && (
          <main className="pack-sim-stage pack-sim-reveal-stage" data-testid="pack-reveal-stage">
            <div className="pack-sim-reveal-topbar">
              <div className="pack-sim-reveal-progress" aria-live="polite">
                {revealedCount === 0
                  ? `${remainingCount} left`
                  : remainingCount > 0
                    ? `Card ${revealedCount} of ${totalInPack} · ${remainingCount} left`
                    : `All ${totalInPack} revealed`}
              </div>
              {remainingCount > 0 && (
                <button
                  type="button"
                  className="pack-sim-skip-btn"
                  data-testid="btn-skip-summary"
                  onClick={handleSkipToSummary}
                >
                  Skip to Summary
                </button>
              )}
            </div>

            <div className="pack-sim-reveal-layout">
              <div className="pack-sim-revealed-pane">
                {lastRevealedCard ? (
                  <div
                    key={`${lastRevealedCard.id}-${flipSeq}`}
                    className={`pack-sim-revealed-wrap ${getRarityClass(lastRevealedCard.rarity)}`}
                    data-testid="revealed-card-container"
                    data-rarity={lastRevealedCard.rarity}
                  >
                    <div
                      className={`pack-sim-rarity-burst ${getRarityClass(lastRevealedCard.rarity)}`}
                      aria-hidden="true"
                    />
                    <div className="pack-sim-flip-card">
                      <div className="pack-sim-flip-face pack-sim-flip-back" aria-hidden="true">
                        <CardBack side={lastRevealedCard.card.side} />
                      </div>
                      <div className="pack-sim-flip-face pack-sim-flip-front pack-sim-full-card-frame">
                        <FullCard card={lastRevealedCard.card} />
                      </div>
                    </div>
                    <div className={`pack-sim-rarity-label ${getRarityClass(lastRevealedCard.rarity)}`}>
                      <span>{RARITY_LABELS[lastRevealedCard.rarity]}</span>
                      {lastRevealedCard.upgradedByPity && (
                        <span className="pack-sim-pity-inline"> · Pity Triggered!</span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="pack-sim-revealed-placeholder" data-testid="revealed-placeholder">
                    <span>Tap stack to flip</span>
                  </div>
                )}
              </div>

              <div className="pack-sim-stack-pane">
                {remainingCount > 0 ? (
                  <button
                    type="button"
                    className={`pack-sim-stack-btn ${
                      currentPack.mode === 'physical' ? 'is-physical' : 'is-digital'
                    } ${isNextGuaranteedRare ? 'is-guaranteed-next' : ''}`}
                    data-testid="face-down-stack"
                    data-guaranteed-next={isNextGuaranteedRare ? 'true' : 'false'}
                    data-card-side={nextCardToReveal?.card.side ?? ''}
                    aria-label={`Flip next card, ${remainingCount} left${
                      isNextGuaranteedRare ? ', guaranteed Rare or higher' : ''
                    }`}
                    onClick={handleFlipNext}
                  >
                    <div className="pack-sim-stack-visual">
                      {Array.from({ length: Math.min(4, remainingCount - 1) }).map((_, i) => {
                        const layerCard = currentPack.cards[revealedCount + 1 + i];
                        const layerSide = layerCard?.card.side === 'P' ? 'P' : 'B';
                        return (
                          <div
                            key={i}
                            className="pack-sim-stack-layer"
                            style={{
                              transform: `translate(${-(i + 1) * 3}px, ${(i + 1) * 3.5}px)`,
                              zIndex: 4 - i,
                            }}
                            aria-hidden="true"
                          >
                            <CardBack side={layerSide} />
                          </div>
                        );
                      })}
                      <div
                        className={`pack-sim-card-back ${
                          isNextGuaranteedRare ? 'is-guaranteed-rare-glow' : ''
                        }`.trim()}
                      >
                        <CardBack side={nextCardToReveal?.card.side === 'P' ? 'P' : 'B'} />
                        <div className="pack-sim-card-back-overlay" aria-hidden="true">
                          <span className="pack-sim-back-cta">Tap to Flip</span>
                        </div>
                      </div>
                    </div>

                    <span
                      className={`pack-sim-stack-count ${
                        isNextGuaranteedRare ? 'is-guaranteed-next' : ''
                      }`}
                      data-testid="stack-remaining-count"
                    >
                      {remainingCount} left
                    </span>
                  </button>
                ) : (
                  <div className="pack-sim-stack-summary-slot">
                    <button
                      type="button"
                      className={`pack-sim-primary-btn pack-sim-summary-cta ${
                        currentPack.mode === 'physical' ? 'is-physical' : 'is-digital'
                      }`}
                      data-testid="btn-view-summary"
                      onClick={handleViewSummary}
                    >
                      View Pack Summary
                    </button>
                  </div>
                )}
              </div>
            </div>
          </main>
        )}

        {/* PHASE 4: Single-Pack Summary Screen */}
        {phase === 'summary' && currentPack && (
          <main className="pack-sim-stage pack-sim-summary-stage" data-testid="pack-summary-stage">
            <div className="pack-sim-summary-header">
              <div className="pack-sim-summary-titles">
                <div className="pack-sim-summary-counts" data-testid="summary-rarity-counts">
                  <span>{formatRaritySummary(currentPack.counts)}</span>
                  {currentPack.poolFilter !== 'all' && (
                    <span className="pack-sim-pool-tag">
                      {POOL_FILTER_LABELS[currentPack.poolFilter]}
                    </span>
                  )}
                  {currentPack.pityTriggered && (
                    <span className="pack-sim-pity-triggered-badge" data-testid="pity-triggered-badge">
                      Pity Triggered!
                    </span>
                  )}
                </div>
                {!useSimpleSummaryGrid && (currentPack.counts.R > 0 || currentPack.counts.L > 0) && (
                  <IosTiltShinePill className="is-inline" />
                )}
              </div>
            </div>

            <div
              className={`pack-sim-summary-grid ${
                useSimpleSummaryGrid
                  ? 'is-simple-12'
                  : currentPack.mode === 'physical'
                    ? 'is-full-12'
                    : 'is-full-6'
              }`}
              data-testid="pack-summary-grid"
              data-view-mode={useSimpleSummaryGrid ? 'simple' : 'full'}
            >
              {currentPack.cards.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  className={`pack-sim-summary-card ${getRarityClass(item.rarity)} ${
                    useSimpleSummaryGrid ? 'is-simple col-card-slot' : 'is-full'
                  }`}
                  data-testid={`summary-card-${idx}`}
                  data-rarity={item.rarity}
                  aria-label={`${item.card.name}, ${RARITY_LABELS[item.rarity]}${
                    item.upgradedByPity ? ', Pity Triggered' : ''
                  }. Tap to inspect`}
                  onClick={() => {
                    // NO pop-up sound effect when zooming cards into Full View
                    setZoomState({ list: currentPack.cards, index: idx });
                  }}
                >
                  {useSimpleSummaryGrid ? (
                    <MiniCard card={item.card} />
                  ) : (
                    <FullCard card={item.card} autoFit="grid" />
                  )}
                </button>
              ))}
            </div>

            <div className="pack-sim-summary-actions is-footer">
              <button
                type="button"
                className="pack-sim-secondary-btn"
                data-testid="btn-back-to-select"
                onClick={handleBackToSelect}
              >
                <RotateCcw size={15} aria-hidden="true" />
                <span>Back to Pack Select</span>
              </button>
            </div>
          </main>
        )}

        {/* PHASE 5: Batch Summary Screen */}
        {phase === 'batch-summary' && currentBatch && (
          <PackBatchSummary
            batch={currentBatch}
            onBackToSelect={handleBackToSelect}
            onInspectCard={(list, index) => {
              // NO pop-up sound effect when zooming cards into Full View
              setZoomState({ list, index });
            }}
          />
        )}
      </div>

      {/* Collapsible Odds & Info Modal (real pop-up menu -> keeps pop-up SFX) */}
      {infoOpen && (
        <PackSimInfoModal
          mode={mode}
          stats={stats}
          allPool={pools.all}
          birdsPool={pools.B}
          pigsPool={pools.P}
          onClose={() => setInfoOpen(false)}
        />
      )}

      {/* Reset Session Confirmation Modal */}
      {confirmResetOpen && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 475 }}
          role="dialog"
          aria-modal="true"
          aria-label="Reset session confirmation"
          data-testid="pack-reset-confirm-modal"
          onClick={() => {
            playUiPopupLeave();
            setConfirmResetOpen(false);
          }}
        >
          <div className="pack-sim-confirm-box" onClick={(e) => e.stopPropagation()}>
            <h2>Reset {mode === 'digital' ? 'Showdown' : 'Tabletop'} Session?</h2>
            <p>
              This clears saved simulator stats
              {mode === 'digital' ? ' and resets your Showdown Legendary Pity counter to 0' : ''}.
              Your real Collection and{' '}
              {mode === 'digital' ? 'Tabletop' : 'Showdown'} stats are unaffected.
            </p>
            <div className="pack-sim-confirm-actions">
              <button
                type="button"
                className="pack-sim-secondary-btn"
                onClick={() => {
                  playUiPopupLeave();
                  setConfirmResetOpen(false);
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="pack-sim-danger-btn"
                data-testid="btn-confirm-reset"
                onClick={handleConfirmResetSession}
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Card Zoom Modal (NO pop-up sound effect on open or close) */}
      {activeZoomCard && zoomState && (
        <ZoomModal
          cardKey={activeZoomCard.key}
          cards={allCards}
          contextLabel={`${RARITY_LABELS[activeZoomCard.rarity]}${
            activeZoomCard.upgradedByPity ? ' · Pity Triggered!' : ''
          } · Card ${zoomState.index + 1} / ${zoomState.list.length}`}
          canPrev={zoomState.index > 0}
          canNext={zoomState.index < zoomState.list.length - 1}
          onPrev={() =>
            setZoomState((z) => (z && z.index > 0 ? { ...z, index: z.index - 1 } : z))
          }
          onNext={() =>
            setZoomState((z) =>
              z && z.index < z.list.length - 1 ? { ...z, index: z.index + 1 } : z
            )
          }
          zIndex={480}
          onClose={() => setZoomState(null)}
        />
      )}
    </div>
  );
}
