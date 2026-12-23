import type { PublicCard, Side } from '../game/cards';
import type { PlayerView } from '../game/engine';
import { playUiGenSelect } from '../utils/audio';
import { FullCard } from './CardVisuals';

interface MulliganViewProps {
  view: PlayerView;
  cards: Record<string, PublicCard>;
  side: Side;
  secsLeft: number | null;
  onSwap: (uid: number) => void;
  onDone: () => void;
  onZoom: (key: string, uid: number) => void;
}

export function MulliganView({
  view,
  cards,
  side,
  secsLeft,
  onSwap,
  onDone,
  onZoom,
}: MulliganViewProps) {
  const mull = view.mull;
  if (!mull) return null;

  const done = mull.done;
  const left = mull.max - mull.used;
  const iGoFirst = view.first === side;

  const swapText = done
    ? 'Ready — waiting for opponent…'
    : `Swaps left: ${left}${secsLeft != null ? ` · ${secsLeft}s` : ''}`;

  return (
    <section id="mulligan-container" aria-label="Mulligan phase">
      <div className="mulligan-header-banner" data-testid="mulligan-header">
        <h2 className="mulligan-header-title">Starting Hand</h2>
        <p className="mulligan-header-sub">
          {done ? `Waiting for ${view.opp.name}…` : 'Keep or Swap Cards'}
        </p>
      </div>

      <div className="mulligan-status-strip">
        <div
          className={`turn-order-indicator ${iGoFirst ? 'first' : 'second'}`}
          data-testid="mulligan-turn-order"
        >
          {iGoFirst ? '🪙 You go FIRST' : '🪙 You go SECOND'}
        </div>
        <div id="swaps-counter" className="egg-box">
          {swapText}
        </div>
      </div>

      <div id="mulligan-hand">
        {view.me.hand.map((h) => {
          const card = cards[h.key];
          if (!card) return null;
          const canSwap = !done && left > 0;
          return (
            <div key={h.uid} className="mulligan-card-slot">
              <div
                className="mulligan-card-wrapper"
                onClick={() => onZoom(h.key, h.uid)}
                title={`Tap to inspect ${card.name}`}
              >
                <FullCard card={card} />
              </div>
              <button
                type="button"
                className="refresh-btn"
                disabled={!canSwap}
                onClick={() => {
                  playUiGenSelect();
                  onSwap(h.uid);
                }}
                aria-label={canSwap ? `Swap ${card.name}` : `Keep ${card.name}`}
              >
                {canSwap ? '🔄 Swap' : '✓ Keep'}
              </button>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        id="mulligan-done-btn"
        className={done ? 'done-complete' : ''}
        disabled={done}
        onClick={onDone}
      >
        {done ? '✓ Ready' : 'Ready'}
      </button>
    </section>
  );
}
