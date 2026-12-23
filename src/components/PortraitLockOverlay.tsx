import { useEffect } from 'react';
import { initMobilePortraitLock } from '../utils/orientationLock';

export function PortraitLockOverlay() {
  useEffect(() => {
    return initMobilePortraitLock();
  }, []);

  return (
    <div
      className="portrait-lock-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Rotate device to portrait"
      data-testid="portrait-lock-overlay"
    >
      <div className="portrait-lock-card">
        <svg
          className="portrait-lock-icon"
          viewBox="0 0 64 64"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="20" y="10" width="24" height="44" rx="5" />
          <line x1="29" y1="48" x2="35" y2="48" />
          <path d="M12 24a20 20 0 0 1 8-12" opacity="0.65" />
          <polyline points="11 17 12 24 19 22" opacity="0.65" />
        </svg>
        <h2 className="portrait-lock-title">Rotate to Portrait</h2>
        <p className="portrait-lock-copy">
          Please turn your phone upright to continue.
        </p>
      </div>
    </div>
  );
}
