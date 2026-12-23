import { ChevronDown } from 'lucide-react';
import {
  DIGITAL_PITY_THRESHOLD,
  computeModeOddsSummary,
  formatPercent,
  type PackMode,
  type PackPool,
  type PackSimStats,
} from '../utils/packSimUtils';
import { playUiPopupLeave } from '../utils/audio';

interface PackSimInfoModalProps {
  mode: PackMode;
  stats: PackSimStats;
  allPool: PackPool;
  birdsPool: PackPool;
  pigsPool: PackPool;
  onClose: () => void;
}

function formatExpectedValue(val: number): string {
  return Number(val.toFixed(3)).toString();
}

function formatSlotPercent(val: number): string {
  const pct = val * 100;
  const hasHundredths = Math.abs(pct * 10 - Math.round(pct * 10)) > 1e-6;
  return formatPercent(val, hasHundredths ? 2 : 1);
}

function ModeOddsDetails({
  targetMode,
  defaultOpen,
}: {
  targetMode: PackMode;
  defaultOpen: boolean;
}) {
  const summary = computeModeOddsSummary(targetMode);
  const isDigital = targetMode === 'digital';
  const title = isDigital ? 'Showdown (6 Cards)' : 'Tabletop (12 Cards)';
  const stdLabel = `1–${summary.standardSlots}`;
  const guaranteedStart = summary.standardSlots + 1;
  const guaranteedEnd = summary.standardSlots + summary.guaranteedSlots;
  const guaranteedLabel =
    summary.guaranteedSlots === 1 ? `${guaranteedStart}` : `${guaranteedStart}–${guaranteedEnd}`;
  const totalCards = summary.expectedCommon + summary.expectedRare + summary.expectedLegendary;
  const commonPct = totalCards > 0 ? (summary.expectedCommon / totalCards) * 100 : 0;
  const rarePct = totalCards > 0 ? (summary.expectedRare / totalCards) * 100 : 0;
  const legPct = totalCards > 0 ? (summary.expectedLegendary / totalCards) * 100 : 0;

  return (
    <details className="pack-sim-odds-collapse" open={defaultOpen}>
      <summary className="pack-sim-odds-summary">
        <span>{title}</span>
        <ChevronDown size={16} className="pack-sim-odds-chevron" aria-hidden="true" />
      </summary>
      <div className="pack-sim-odds-content">
        <div className="pack-sim-odds-table-wrap">
          <table className="pack-sim-odds-table">
            <thead>
              <tr>
                <th>Slots</th>
                <th>Common</th>
                <th>Rare</th>
                <th>Legendary</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{stdLabel}</td>
                <td>{formatSlotPercent(summary.standardOdds.common)}</td>
                <td>{formatSlotPercent(summary.standardOdds.rare)}</td>
                <td>{formatSlotPercent(summary.standardOdds.legendary)}</td>
              </tr>
              <tr>
                <td>{guaranteedLabel}</td>
                <td>{formatSlotPercent(summary.guaranteedOdds.common)}</td>
                <td>{formatSlotPercent(summary.guaranteedOdds.rare)}</td>
                <td>{formatSlotPercent(summary.guaranteedOdds.legendary)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="pack-sim-expected-block" aria-label="Expected cards per pack">
          <div className="pack-sim-expected-bar" aria-hidden="true">
            <span
              className="pack-sim-expected-seg is-common"
              style={{ width: `${commonPct}%` }}
            />
            <span
              className="pack-sim-expected-seg is-rare"
              style={{ width: `${rarePct}%` }}
            />
            <span
              className="pack-sim-expected-seg is-legendary"
              style={{ width: `${legPct}%` }}
            />
          </div>

          <div className="pack-sim-expected-values">
            <div className="pack-sim-expected-col is-common">
              <strong>{formatExpectedValue(summary.expectedCommon)}</strong>
              <span>Commons</span>
            </div>
            <div className="pack-sim-expected-col is-rare">
              <strong>{formatExpectedValue(summary.expectedRare)}</strong>
              <span>Rares</span>
            </div>
            <div className="pack-sim-expected-col is-legendary">
              <strong>{formatExpectedValue(summary.expectedLegendary)}</strong>
              <span>Legendaries</span>
            </div>
          </div>

          <p className="pack-sim-leg-chance">
            Chance of ≥1 Legendary:{' '}
            <strong>{formatPercent(summary.naturalLegendaryPackProb, 2)}</strong>
          </p>
        </div>

        {isDigital && (
          <p className="pack-sim-odds-note">
            <strong>{DIGITAL_PITY_THRESHOLD}-Pack Legendary Pity:</strong> After{' '}
            {DIGITAL_PITY_THRESHOLD - 1} consecutive Showdown packs without a Legendary, pack{' '}
            {DIGITAL_PITY_THRESHOLD} guarantees at least 1 Legendary (upgrading Slot{' '}
            {guaranteedEnd} if none rolled naturally). Resets to 0 whenever any Showdown pack
            contains ≥1 Legendary.
          </p>
        )}
        {!isDigital && (
          <p className="pack-sim-odds-note">
            Pure independent odds. Opening Tabletop packs never increments, consumes, or resets
            your Showdown pity counter.
          </p>
        )}
      </div>
    </details>
  );
}

export function PackSimInfoModal({
  mode,
  allPool,
  birdsPool,
  pigsPool,
  onClose,
}: PackSimInfoModalProps) {
  const close = () => {
    playUiPopupLeave();
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 470 }}
      role="dialog"
      aria-modal="true"
      aria-label="Odds & Info"
      data-testid="pack-sim-info-modal"
      onClick={close}
    >
      <div className="draft-info-box pack-sim-info-box" onClick={(e) => e.stopPropagation()}>
        <div className="draft-info-head">
          <h2>Odds &amp; Info</h2>
          <button
            type="button"
            className="col-icon-close"
            aria-label="Close odds and info dialog"
            onClick={close}
          >
            ✕
          </button>
        </div>

        <div className="draft-info-body">
          <ModeOddsDetails targetMode="digital" defaultOpen={mode === 'digital'} />
          <ModeOddsDetails targetMode="physical" defaultOpen={mode === 'physical'} />

          <details className="pack-sim-odds-collapse">
            <summary className="pack-sim-odds-summary">
              <span>Card Pool &amp; Rules</span>
              <ChevronDown size={16} className="pack-sim-odds-chevron" aria-hidden="true" />
            </summary>
            <div className="pack-sim-odds-content">
              <ul>
                <li>
                  <strong>All Cards:</strong> {allPool.C.length}C · {allPool.R.length}R ·{' '}
                  {allPool.L.length}L ({allPool.C.length + allPool.R.length + allPool.L.length}{' '}
                  total)
                </li>
                <li>
                  <strong>Birds Only:</strong> {birdsPool.C.length}C · {birdsPool.R.length}R ·{' '}
                  {birdsPool.L.length}L (
                  {birdsPool.C.length + birdsPool.R.length + birdsPool.L.length} total)
                </li>
                <li>
                  <strong>Pigs Only:</strong> {pigsPool.C.length}C · {pigsPool.R.length}R ·{' '}
                  {pigsPool.L.length}L (
                  {pigsPool.C.length + pigsPool.R.length + pigsPool.L.length} total)
                </li>
                <li>
                  Tokens are excluded. Duplicates are avoided within a single pack, with no
                  duplicate protection across packs.
                </li>
                <li>
                  Single packs reveal one card at a time in pack order, with guaranteed Rare+
                  slots last. Everything here is strictly isolated from your real Collection and
                  Deckbuilder.
                </li>
              </ul>
            </div>
          </details>
        </div>

        <button type="button" className="draft-action-btn is-primary" onClick={close}>
          Got it
        </button>
      </div>
    </div>
  );
}
