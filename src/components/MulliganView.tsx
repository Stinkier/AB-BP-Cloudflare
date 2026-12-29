import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { PublicCard, Side } from '../game/cards';
import type { PlayerView } from '../game/engine';
import { scaleAnimMs } from '../utils/animSpeed';
import { playUiGenSelect } from '../utils/audio';
import { CardBack, FullCard } from './CardVisuals';
import { SpriteActionButton } from './SpriteActionButton';

export type MulliganOpeningPhase = 'dealing' | 'coin' | 'done';

const DEAL_CARD_DURATION_MS = 500;
const DEAL_CARD_STAGGER_MS = 150;

interface MulliganViewProps {
  view: PlayerView;
  cards: Record<string, PublicCard>;
  side: Side;
  secsLeft: number | null;
  openingPhase?: MulliganOpeningPhase;
  speed?: number;
  onSwap: (uid: number) => void;
  onDone: () => void;
  onZoom: (key: string, uid: number) => void;
}

export function MulliganView({
  view,
  cards,
  side,
  secsLeft,
  openingPhase = 'done',
  speed = 1,
  onSwap,
  onDone,
  onZoom,
}: MulliganViewProps) {
  const prevPhaseRef = useRef<MulliganOpeningPhase>(openingPhase);
  const [revealPop, setRevealPop] = useState(false);
  const initialUidsGameRef = useRef<string | null>(null);
  const initialUidsRef = useRef<Set<number>>(new Set());

  if (initialUidsGameRef.current !== view.gameId) {
    initialUidsGameRef.current = view.gameId;
    initialUidsRef.current =
      openingPhase !== 'done'
        ? new Set(view.me.hand.map((h) => h.uid))
        : new Set();
  } else if (openingPhase === 'dealing' && initialUidsRef.current.size === 0) {
    initialUidsRef.current = new Set(view.me.hand.map((h) => h.uid));
  }

  useEffect(() => {
    if (prevPhaseRef.current !== 'done' && openingPhase === 'done') {
      setRevealPop(true);
    }
    prevPhaseRef.current = openingPhase;
  }, [openingPhase]);

  const mull = view.mull;
  if (!mull) return null;

  const done = mull.done;
  const left = mull.max - mull.used;
  const iGoFirst = view.first === side;
  const openingLocked = openingPhase !== 'done';
  const isDealing = openingPhase === 'dealing';
  const dealDurMs = scaleAnimMs(DEAL_CARD_DURATION_MS, speed);

  const swapText = done
    ? 'Ready — waiting for opponent…'
    : `Swaps left: ${left}${secsLeft != null ? ` · ${secsLeft}s` : ''}`;

  return (
    <section
      id="mulligan-container"
      className={openingLocked ? 'is-opening-locked' : ''}
      aria-label="Mulligan phase"
    >
      <div className="mulligan-header-banner" data-testid="mulligan-header">
        <h2 className="mulligan-header-title">Starting Hand</h2>
        <p className="mulligan-header-sub">
          {done ? `Waiting for ${view.opp.name}…` : 'Keep or Swap Cards'}
        </p>
      </div>

      <div className="mulligan-status-strip">
        <div
          className={`turn-order-indicator ${iGoFirst ? 'first' : 'second'} ${openingLocked ? 'is-opening-hidden' : ''} ${revealPop ? 'is-opening-revealed' : ''}`}
          data-testid="mulligan-turn-order"
          aria-hidden={openingLocked}
        >
          {iGoFirst ? '🪙 You go FIRST' : '🪙 You go SECOND'}
        </div>
        <div
          id="swaps-counter"
          className={`egg-box ${openingLocked ? 'is-opening-hidden' : ''}`}
          aria-hidden={openingLocked}
        >
          {swapText}
        </div>
      </div>

      <div id="mulligan-hand">
        {view.me.hand.map((h, idx) => {
          const card = cards[h.key];
          if (!card) return null;
          const canSwap = !done && left > 0 && !openingLocked;
          const isInitialDealt = initialUidsRef.current.has(h.uid);
          const dealDelayMs = idx === 0 ? 0 : scaleAnimMs(idx * DEAL_CARD_STAGGER_MS, speed);
          const flightStyle = isDealing
            ? ({
                '--deal-delay': `${dealDelayMs}ms`,
                '--deal-duration': `${dealDurMs}ms`,
              } as CSSProperties)
            : undefined;
          return (
            <div
              key={h.uid}
              className={`mulligan-deal-flight ${isDealing ? 'is-dealing' : ''}`}
              style={flightStyle}
            >
              <div className="mulligan-card-slot">
                <div
                  className={`mulligan-card-wrapper ${isInitialDealt ? 'is-initial-dealt' : ''}`}
                  onClick={() => {
                    if (openingLocked) return;
                    onZoom(h.key, h.uid);
                  }}
                  title={openingLocked ? undefined : `Tap to inspect ${card.name}`}
                >
                  <div className={`mulligan-deal-perspective ${isDealing ? 'is-dealing' : 'is-settled'}`}>
                    <div className={`mulligan-deal-flipper ${isDealing ? 'is-dealing' : 'is-settled'}`}>
                      <div className={`mulligan-deal-face is-front ${isDealing ? '' : 'is-settled'}`}>
                        <FullCard card={card} />
                      </div>
                      {isDealing && (
                        <div className="mulligan-deal-face is-back" aria-hidden="true">
                          <CardBack side={side} className="mulligan-deal-back-art" />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <SpriteActionButton
                  src="/btn-swap-ab2.png"
                  label="Swap card"
                  testId={`btn-mull-swap-${h.uid}`}
                  className={`mulligan-swap-sprite-btn ${openingLocked ? 'is-opening-hidden' : ''}`}
                  tooltipPlacement="bottom"
                  disabled={!canSwap}
                  onClick={() => {
                    if (openingLocked) return;
                    playUiGenSelect();
                    onSwap(h.uid);
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        id="mulligan-done-btn"
        className={`${done ? 'done-complete' : ''} ${openingLocked ? 'is-opening-hidden' : ''}`.trim()}
        disabled={done || openingLocked}
        onClick={() => {
          if (openingLocked) return;
          onDone();
        }}
      >
        {done ? '✓ Ready' : 'Ready'}
      </button>
    </section>
  );
}
