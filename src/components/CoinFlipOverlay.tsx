import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Side } from '../game/cards';
import { playCoinFlipSound, playCoinPrizeSound, preloadCoinFlipAudio } from '../utils/audio';
import { scaleAnimMs } from '../utils/animSpeed';

export const COIN_BIRDS_IMG_SRC = '/assets/aistudio/coin-birds_8552557c.png';
export const COIN_PIGS_IMG_SRC = '/assets/aistudio/coin-pigs_91e02ffa.png';

const COIN_EDGE_Z_OFFSETS = [-4, -3, -2, -1, 0, 1, 2, 3, 4] as const;

// Choreography timings at 1x speed (scaled via scaleAnimMs)
const BAR_EXPAND_MS = 360;
const COIN_TOSS_TOTAL_MS = 1110; // 980ms airborne to impact beat + 130ms settle bounce
const HOLD_AFTER_REVEAL_MS = 1150;
const POP_OUT_MS = 150;
const BAR_CLOSE_MS = 270;

type CoinOverlayStage = 'bar-in' | 'flipping' | 'revealed' | 'pop-out' | 'bar-out';

interface CoinFlipOverlayProps {
  first: Side;
  mySide: Side;
  speed?: number;
  onDone: () => void;
}

export function CoinFlipOverlay({ first, speed = 1, onDone }: CoinFlipOverlayProps) {
  const [stage, setStage] = useState<CoinOverlayStage>('bar-in');
  const stageRef = useRef<CoinOverlayStage>('bar-in');
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitStartedRef = useRef(false);

  const barInMs = scaleAnimMs(BAR_EXPAND_MS, speed);
  const flipTotalMs = scaleAnimMs(COIN_TOSS_TOTAL_MS, speed);
  const holdMs = scaleAnimMs(HOLD_AFTER_REVEAL_MS, speed);
  const popOutMs = scaleAnimMs(POP_OUT_MS, speed);
  const barOutMs = scaleAnimMs(BAR_CLOSE_MS, speed);

  const startExitRef = useRef<() => void>(() => {});
  startExitRef.current = () => {
    if (exitStartedRef.current) return;
    exitStartedRef.current = true;
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    stageRef.current = 'pop-out';
    setStage('pop-out');
    const closeBarTimer = setTimeout(() => {
      stageRef.current = 'bar-out';
      setStage('bar-out');
      const finishTimer = setTimeout(() => {
        onDoneRef.current();
      }, barOutMs);
      timersRef.current.push(finishTimer);
    }, popOutMs);
    timersRef.current.push(closeBarTimer);
  };

  useEffect(() => {
    // Ensure audio buffers and coin face sprites are decoded ahead of the flip
    preloadCoinFlipAudio();
    if (typeof Image !== 'undefined') {
      const birdsImg = new Image();
      birdsImg.src = COIN_BIRDS_IMG_SRC;
      const pigsImg = new Image();
      pigsImg.src = COIN_PIGS_IMG_SRC;
    }

    exitStartedRef.current = false;
    stageRef.current = 'bar-in';
    setStage('bar-in');

    // Phase 2 -> Phase 3: Exact instant the black bar settles, launch flip + coin-flip.mp3
    const flipTimer = setTimeout(() => {
      stageRef.current = 'flipping';
      setStage('flipping');
      playCoinFlipSound(speed);

      // Phase 3 -> Phase 4: +120ms post-landing (~1100ms after flip start at 1x), reveal text + coin-prize.mp3
      const revealTimer = setTimeout(() => {
        stageRef.current = 'revealed';
        setStage('revealed');
        playCoinPrizeSound();

        // Phase 4 -> Phase 5: Hold cleanly on revealed coin, then pop out & close bar
        holdTimerRef.current = setTimeout(() => {
          holdTimerRef.current = null;
          startExitRef.current();
        }, holdMs);
      }, flipTotalMs);
      timersRef.current.push(revealTimer);
    }, barInMs);
    timersRef.current.push(flipTimer);

    return () => {
      for (const id of timersRef.current) clearTimeout(id);
      timersRef.current = [];
      if (holdTimerRef.current) {
        clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
    };
  }, [speed, barInMs, flipTotalMs, holdMs, popOutMs, barOutMs]);

  const handleOverlayClick = () => {
    if (stageRef.current === 'revealed') {
      startExitRef.current();
    }
  };

  const showCoin = stage !== 'bar-in';
  const showTitle = stage === 'revealed' || stage === 'pop-out' || stage === 'bar-out';
  const isPoppingOut = stage === 'pop-out' || stage === 'bar-out';
  const isClosing = stage === 'bar-out';
  const winnerLabel = first === 'B' ? 'BIRDS GO FIRST!' : 'PIGS GO FIRST!';

  const overlayStyle = {
    '--coin-bar-in-ms': `${barInMs}ms`,
    '--coin-flip-ms': `${flipTotalMs}ms`,
    '--coin-pop-out-ms': `${popOutMs}ms`,
    '--coin-bar-out-ms': `${barOutMs}ms`,
  } as CSSProperties;

  return (
    <div
      className={`coin-overlay ${isClosing ? 'is-closing' : ''}`}
      style={overlayStyle}
      role="dialog"
      aria-modal="true"
      aria-label="Coin flip turn order"
      data-testid="coin-flip-overlay"
      onClick={handleOverlayClick}
    >
      <div className="coin-backdrop" aria-hidden="true" />
      <div className={`coin-vertical-bar ${isClosing ? 'is-closing' : 'is-opening'}`}>
        <div className={`coin-content-group ${isPoppingOut ? 'is-popping-out' : ''}`}>
          <h2
            className={`coin-reveal-heading ${first === 'B' ? 'is-birds' : 'is-pigs'} ${showTitle ? 'is-visible' : ''}`}
          >
            {winnerLabel}
          </h2>

          <div className={`coin-stage ${showCoin ? 'is-visible' : ''}`}>
            {showCoin && (
              <div className="coin-toss-arc">
                <div className={`coin-3d ${first === 'B' ? 'land-birds' : 'land-pigs'}`}>
                  {COIN_EDGE_Z_OFFSETS.map((z) => (
                    <div
                      key={z}
                      className="coin-edge-slice"
                      style={{ transform: `translateZ(${z}px)` }}
                      aria-hidden="true"
                    />
                  ))}
                  <div className="coin-face coin-face-birds">
                    <img
                      src={COIN_BIRDS_IMG_SRC}
                      alt="Birds"
                      draggable={false}
                      className="coin-face-img"
                    />
                  </div>
                  <div className="coin-face coin-face-pigs">
                    <img
                      src={COIN_PIGS_IMG_SRC}
                      alt="Pigs"
                      draggable={false}
                      className="coin-face-img"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
