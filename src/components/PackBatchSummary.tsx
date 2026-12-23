import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, Sparkles } from 'lucide-react';
import { type Rarity } from '../game/cards';
import {
  POOL_FILTER_LABELS,
  RARITY_LABELS,
  formatRaritySummary,
  type BatchOpenResult,
  type OpenedCard,
} from '../utils/packSimUtils';
import { playUiTabSelect } from '../utils/audio';
import { MiniCard } from './CardVisuals';

interface PackBatchSummaryProps {
  batch: BatchOpenResult;
  onBackToSelect: () => void;
  onInspectCard: (list: OpenedCard[], index: number) => void;
}

type RarityFilter = 'all' | Rarity;

function getRarityClass(rarity: Rarity): string {
  if (rarity === 'L') return 'rarity-l';
  if (rarity === 'R') return 'rarity-r';
  return 'rarity-c';
}

export function PackBatchSummary({
  batch,
  onBackToSelect,
  onInspectCard,
}: PackBatchSummaryProps) {
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>('all');
  // Keep 5-pack Digital expanded by default (30 cards); collapse 24-pack Physical box (288 cards) for clean initial scan
  const [gridExpanded, setGridExpanded] = useState<boolean>(batch.allCards.length <= 60);

  const filteredCards = useMemo(() => {
    if (rarityFilter === 'all') return batch.allCards;
    return batch.allCards.filter((c) => c.rarity === rarityFilter);
  }, [batch.allCards, rarityFilter]);

  const handleSelectFilter = (next: RarityFilter) => {
    playUiTabSelect();
    setRarityFilter(next);
    setGridExpanded(true);
  };

  return (
    <main className="pack-sim-stage pack-sim-batch-stage" data-testid="pack-batch-summary">
      <div className="pack-sim-summary-header">
        <div className="pack-sim-summary-titles">
          <div className="pack-sim-summary-counts" data-testid="batch-rarity-counts">
            <span>{formatRaritySummary(batch.counts)}</span>
            {batch.poolFilter !== 'all' && (
              <span className="pack-sim-pool-tag">{POOL_FILTER_LABELS[batch.poolFilter]}</span>
            )}
            {batch.pityTriggers > 0 && (
              <span className="pack-sim-pity-triggered-badge" data-testid="batch-pity-badge">
                Pity ×{batch.pityTriggers}
              </span>
            )}
          </div>
          <div className="pack-sim-batch-substats">
            <span>
              ≥1 Legendary: <strong>{batch.packsWithLegendary}</strong> / {batch.packCount}
            </span>
            <span>
              Dud Packs: <strong>{batch.dudPacks}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Highlighted Legendaries Pull Shelf */}
      <section className="pack-sim-batch-legs" aria-label="Legendaries pulled">
        <div className="pack-sim-batch-section-head">
          <Sparkles size={15} aria-hidden="true" />
          <h3>Legendaries Pulled ({batch.legendaries.length})</h3>
        </div>

        {batch.legendaries.length > 0 ? (
          <div className="pack-sim-batch-simple-grid is-legs" data-testid="batch-legendaries-grid">
            {batch.legendaries.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className="pack-sim-summary-card is-simple col-card-slot rarity-l"
                data-testid={`batch-leg-card-${idx}`}
                aria-label={`${item.card.name}, Legendary${
                  item.upgradedByPity ? ', Pity Triggered' : ''
                }. Tap to inspect`}
                onClick={() => onInspectCard(batch.legendaries, idx)}
              >
                <MiniCard card={item.card} />
              </button>
            ))}
          </div>
        ) : (
          <p className="pack-sim-batch-empty">No Legendaries pulled in this batch.</p>
        )}
      </section>

      {/* Collapsible & Filterable Full Grid (Simple View) */}
      <section className="pack-sim-batch-all" aria-label="All pulled cards">
        <div className="pack-sim-batch-toolbar">
          <div className="pack-sim-filter-pills" role="group" aria-label="Filter batch cards by rarity">
            {(['all', 'L', 'R', 'C'] as RarityFilter[]).map((key) => {
              const count =
                key === 'all' ? batch.allCards.length : batch.counts[key];
              const label = key === 'all' ? 'All' : RARITY_LABELS[key];
              return (
                <button
                  key={key}
                  type="button"
                  className={`pack-sim-filter-pill ${
                    rarityFilter === key ? `is-active is-${key.toLowerCase()}` : ''
                  }`}
                  data-testid={`batch-filter-${key}`}
                  aria-pressed={rarityFilter === key}
                  onClick={() => handleSelectFilter(key)}
                >
                  {label} ({count})
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="pack-sim-collapse-btn"
            data-testid="btn-batch-toggle-grid"
            aria-expanded={gridExpanded}
            onClick={() => {
              playUiTabSelect();
              setGridExpanded((v) => !v);
            }}
          >
            {gridExpanded ? (
              <>
                <ChevronUp size={15} aria-hidden="true" />
                <span>Hide Cards</span>
              </>
            ) : (
              <>
                <ChevronDown size={15} aria-hidden="true" />
                <span>Show Cards ({filteredCards.length})</span>
              </>
            )}
          </button>
        </div>

        {gridExpanded && (
          <div className="pack-sim-batch-simple-grid" data-testid="batch-all-cards-grid">
            {filteredCards.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={`pack-sim-summary-card is-simple col-card-slot ${getRarityClass(item.rarity)}`}
                data-testid={`batch-card-${idx}`}
                data-rarity={item.rarity}
                aria-label={`${item.card.name}, ${RARITY_LABELS[item.rarity]}. Tap to inspect`}
                onClick={() => onInspectCard(filteredCards, idx)}
              >
                <MiniCard card={item.card} />
              </button>
            ))}
          </div>
        )}
      </section>

      <div className="pack-sim-summary-actions is-footer">
        <button
          type="button"
          className="pack-sim-secondary-btn"
          data-testid="btn-batch-back"
          onClick={onBackToSelect}
        >
          <RotateCcw size={15} aria-hidden="true" />
          <span>Back to Pack Select</span>
        </button>
      </div>
    </main>
  );
}
