import { useEffect, useRef, useState } from 'react';
import type { Side } from '../game/cards';
import { playCoinFlipSound } from '../utils/audio';
import { scaleAnimMs } from '../utils/animSpeed';

interface CoinFlipOverlayProps {
  first: Side;
  mySide: Side;
  speed?: number;
  onDone: () => void;
}

export function CoinFlipOverlay({ first, mySide, speed = 1, onDone }: CoinFlipOverlayProps) {
  const [revealed, setRevealed] = useState(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    playCoinFlipSound();
    const revealTimer = setTimeout(() => setRevealed(true), scaleAnimMs(1050, speed));
    const closeTimer = setTimeout(() => onDoneRef.current(), scaleAnimMs(2350, speed));
    return () => {
      clearTimeout(revealTimer);
      clearTimeout(closeTimer);
    };
  }, [speed]);

  const iGoFirst = first === mySide;
  const winnerLabel = first === 'B' ? 'Birds go first!' : 'Pigs go first!';

  return (
    <div
      className="coin-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Coin flip turn order"
      data-testid="coin-flip-overlay"
      onClick={onDone}
    >
      <div className="coin-stage">
        <div className={`coin-3d ${first === 'B' ? 'land-birds' : 'land-pigs'}`}>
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

      <div className={`coin-result-box ${revealed ? 'revealed' : ''}`}>
        <h2 className="coin-winner-title">{winnerLabel}</h2>
        <div className={`coin-order-callout ${iGoFirst ? 'first' : 'second'}`}>
          {iGoFirst ? '🪙 You go FIRST' : '🪙 You go SECOND'}
        </div>
        <div className="coin-tap-hint">Tap anywhere to continue</div>
      </div>
    </div>
  );
}
