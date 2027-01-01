import { useEffect, useState } from 'react';
import {
  dismissIosTiltPrompt,
  requestTiltShinePermission,
  shouldShowIosTiltShinePrompt,
  subscribeBorderShineSettings,
} from '../utils/borderShineController';

/**
 * Unobtrusive one-time prompt shown ONLY on iOS Safari when Dynamic Card Shine is ON
 * and DeviceOrientationEvent permission is still `'prompt'` and not dismissed.
 */
export function IosTiltShinePill({ className = '' }: { className?: string }) {
  const [visible, setVisible] = useState<boolean>(() => shouldShowIosTiltShinePrompt());

  useEffect(() => {
    const sync = () => setVisible(shouldShowIosTiltShinePrompt());
    sync();
    return subscribeBorderShineSettings(sync);
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`ios-tilt-shine-pill ${className}`.trim()}
      data-testid="ios-tilt-shine-pill"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className="ios-tilt-shine-pill-enable"
        onClick={() => {
          void requestTiltShinePermission();
        }}
      >
        Enable Tilt Shine
      </button>
      <button
        type="button"
        className="ios-tilt-shine-pill-dismiss"
        aria-label="Dismiss tilt shine prompt"
        onClick={() => dismissIosTiltPrompt()}
      >
        ×
      </button>
    </div>
  );
}
