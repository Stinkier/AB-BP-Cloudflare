import { useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { playUiError, playUiPopupEnter, playUiPopupLeave, playUiTabSelect } from '../utils/audio';
import type { PublicCard, Rarity, Side } from '../game/cards';
import {
  cleanDeckName,
  computeCostDistribution,
  encodeDeckCode,
  formatDeckJson,
  formatDeckText,
  getDeckFormat,
  normalizeDeckList,
  parseDeckImport,
  validateDeckList,
  type DeckFormat,
  type DeckImportResult,
} from '../game/deckUtils';
import {
  BirdEggSvg,
  BirdSilhouetteSvg,
  MiniCard,
  PigSilhouetteSvg,
  PigSnoutSvg,
} from './CardVisuals';

export function RarityGlyph({ rarity, className = '' }: { rarity: Rarity; className?: string }) {
  if (rarity === 'C') {
    return (
      <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 3.2 L21.5 19.5 Q22.2 20.8 20.7 20.8 L3.3 20.8 Q1.8 20.8 2.5 19.5 Z"
          fill="#a4b0ba"
        />
      </svg>
    );
  }
  if (rarity === 'R') {
    return (
      <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
        <rect
          x="5"
          y="5"
          width="14"
          height="14"
          rx="2.2"
          transform="rotate(45 12 12)"
          fill="#4ebfe0"
        />
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2.2 L14.9 8.2 L21.5 9.1 L16.7 13.7 L17.9 20.3 L12 17.1 L6.1 20.3 L7.3 13.7 L2.5 9.1 L9.1 8.2 Z"
        fill="#f59700"
        stroke="#f59700"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CostCurveChart({
  list,
  cards,
  side,
  compact = false,
  showTypeCounts = false,
}: {
  list: [string, number][];
  cards: Record<string, PublicCard>;
  side: Side;
  compact?: boolean;
  showTypeCounts?: boolean;
}) {
  const dist = useMemo(() => computeCostDistribution(list, cards), [list, cards]);
  const typeCounts = useMemo(() => {
    let units = 0;
    let tricks = 0;
    let sigils = 0;
    for (const [key, qty] of list) {
      const t = cards[key]?.type;
      if (t === 'unit') units += qty;
      else if (t === 'trick') tricks += qty;
      else if (t === 'sigil') sigils += qty;
    }
    return { units, tricks, sigils };
  }, [list, cards]);
  const scaleMax = Math.max(dist.maxCount, 6);

  return (
    <div
      className={`cost-curve ${side === 'P' ? 'side-p' : 'side-b'} ${compact ? 'is-compact' : ''} ${showTypeCounts ? 'has-type-counts' : ''}`}
      data-testid="cost-curve-chart"
      aria-label={`Cost distribution graph, average cost ${dist.avgCost}`}
    >
      <div className="cost-curve-bars">
        {dist.buckets.map((b) => {
          const pct = b.count > 0 ? Math.max(10, Math.round((b.count / scaleMax) * 100)) : 0;
          return (
            <div key={b.key} className="cost-curve-col" data-bucket={b.key}>
              <span className={`cost-curve-val ${b.count === 0 ? 'is-zero' : ''}`}>{b.count}</span>
              <div className="cost-curve-track">
                <div
                  className="cost-curve-fill"
                  style={{ height: `${pct}%` }}
                />
              </div>
              <span className="cost-curve-label">{b.key}</span>
            </div>
          );
        })}
      </div>
      {showTypeCounts && (
        <div className="cost-curve-types" data-testid="cost-curve-type-counts" aria-label="Card type counts">
          <span>{side === 'B' ? 'Birds' : 'Pigs'}: {typeCounts.units}</span>
          <span>Tricks: {typeCounts.tricks}</span>
          <span>Sigils: {typeCounts.sigils}</span>
        </div>
      )}
    </div>
  );
}

function downloadBlob(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

async function exportShowcaseNodeToPng(node: HTMLElement, filename: string): Promise<boolean> {
  try {
    if (document.fonts?.ready) await document.fonts.ready;
  } catch {
    /* ignore font readiness errors */
  }
  const opts = {
    pixelRatio: 2.5,
    cacheBust: false,
    style: {
      margin: '0',
    },
  };
  let dataUrl: string;
  try {
    dataUrl = await toPng(node, opts);
  } catch {
    try {
      dataUrl = await toPng(node, { ...opts, skipFonts: true });
    } catch {
      return false;
    }
  }
  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  link.remove();
  return true;
}

export function DeckShareModal({
  deck,
  cards,
  onClose,
  onNotify,
}: {
  deck: { name: string; side: Side; list: [string, number][]; format?: DeckFormat };
  cards: Record<string, PublicCard>;
  onClose: () => void;
  onNotify: (msg: string) => void;
}) {
  const [tab, setTab] = useState<'visual' | 'code' | 'files'>('visual');
  const [visualMode, setVisualMode] = useState<'rows' | 'grid'>('rows');
  const [exportingPng, setExportingPng] = useState(false);
  const showcaseRef = useRef<HTMLDivElement | null>(null);
  const format = getDeckFormat(deck);
  const normalized = useMemo(() => normalizeDeckList(deck.list, deck.side, cards, format), [deck.list, deck.side, cards, format]);
  const dist = useMemo(() => computeCostDistribution(normalized, cards), [normalized, cards]);
  const validation = useMemo(() => validateDeckList(deck.side, normalized, cards, format), [deck.side, normalized, cards, format]);
  const deckCode = useMemo(() => encodeDeckCode({ ...deck, list: normalized, format }, cards), [deck, normalized, cards, format]);
  const deckText = useMemo(() => formatDeckText({ ...deck, list: normalized, format }, cards), [deck, normalized, cards, format]);
  const deckJson = useMemo(() => formatDeckJson({ ...deck, list: normalized, format }, cards), [deck, normalized, cards, format]);
  const shareUrl = useMemo(() => {
    if (typeof location === 'undefined') return '';
    return `${location.origin}${location.pathname}?importDeck=${encodeURIComponent(deckCode)}`;
  }, [deckCode]);

  const slug =
    cleanDeckName(deck.name, 'deck')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'deck';

  const isPig = deck.side === 'P';

  useEffect(() => {
    playUiPopupEnter();
  }, []);

  const handleClose = () => {
    playUiPopupLeave();
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 420 }}
      role="dialog"
      aria-modal="true"
      aria-label={`Share deck: ${deck.name}`}
      data-testid="deck-share-modal"
      onClick={handleClose}
    >
      <div className="share-modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="share-modal-head">
          <h2 className="share-modal-title">Share Deck</h2>
          <button
            type="button"
            className="col-icon-close"
            aria-label="Close share dialog"
            onClick={handleClose}
          >
            ✕
          </button>
        </div>

        <div className="share-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            data-testid="share-tab-visual"
            aria-selected={tab === 'visual'}
            className={`share-tab-btn ${tab === 'visual' ? 'active' : ''}`}
            onClick={() => {
              playUiTabSelect();
              setTab('visual');
            }}
          >
            Save as PNG
          </button>
          <button
            type="button"
            role="tab"
            data-testid="share-tab-code"
            aria-selected={tab === 'code'}
            className={`share-tab-btn ${tab === 'code' ? 'active' : ''}`}
            onClick={() => {
              playUiTabSelect();
              setTab('code');
            }}
          >
            Deck Code &amp; Link
          </button>
          <button
            type="button"
            role="tab"
            data-testid="share-tab-files"
            aria-selected={tab === 'files'}
            className={`share-tab-btn ${tab === 'files' ? 'active' : ''}`}
            onClick={() => {
              playUiTabSelect();
              setTab('files');
            }}
          >
            Text &amp; JSON
          </button>
        </div>

        {tab === 'visual' && (
          <div className="share-visual-wrap">
            <div className="showcase-mode-row">
              <div className="showcase-mode-toggle" role="group" aria-label="Deck layout">
                <button
                  type="button"
                  data-testid="share-view-rows"
                  aria-pressed={visualMode === 'rows'}
                  className={`showcase-mode-btn ${visualMode === 'rows' ? 'active' : ''}`}
                  onClick={() => {
                    playUiTabSelect();
                    setVisualMode('rows');
                  }}
                >
                  Rows
                </button>
                <button
                  type="button"
                  data-testid="share-view-grid"
                  aria-pressed={visualMode === 'grid'}
                  className={`showcase-mode-btn ${visualMode === 'grid' ? 'active' : ''}`}
                  onClick={() => {
                    playUiTabSelect();
                    setVisualMode('grid');
                  }}
                >
                  Cards
                </button>
              </div>
            </div>

            <div
              ref={showcaseRef}
              className={`deck-showcase-card ${isPig ? 'side-p' : 'side-b'}`}
              data-testid="deck-showcase-card"
            >
              <div className="showcase-hero">
                <div className="showcase-hero-left">
                  <div className="showcase-title-row">
                    <div className="showcase-silhouette" aria-hidden="true">
                      {isPig ? (
                        <PigSilhouetteSvg className="showcase-sil-svg" />
                      ) : (
                        <BirdSilhouetteSvg className="showcase-sil-svg" />
                      )}
                    </div>
                    <div className="showcase-name">{cleanDeckName(deck.name)}</div>
                  </div>
                  <div className="showcase-stats-row" data-testid="showcase-stats-row">
                    <span className="showcase-avg">
                      <span>{dist.avgCost.toFixed(1)}</span>
                      {isPig ? (
                        <PigSnoutSvg className="showcase-stat-icon snout" />
                      ) : (
                        <BirdEggSvg className="showcase-stat-icon egg" />
                      )}
                      <span>Average</span>
                    </span>
                    <span className="showcase-total">
                      {validation.total} cards{format === 'singleton' ? ' · Singleton' : ''}
                    </span>
                  </div>
                </div>

                <div className="showcase-hero-graph">
                  <CostCurveChart list={normalized} cards={cards} side={deck.side} />
                </div>
              </div>

              {visualMode === 'rows' ? (
                <div
                  className={`showcase-card-list ${normalized.length > 20 ? 'cols-3' : 'cols-2'}`}
                  data-testid="showcase-rows-list"
                >
                  {normalized.length === 0 ? (
                    <div className="showcase-empty">No cards in this deck yet.</div>
                  ) : (
                    normalized.map(([key, qty]) => {
                      const card = cards[key];
                      if (!card) return null;
                      return (
                        <div key={key} className="showcase-entry">
                          <span className={`showcase-cost ${isPig ? 'side-p' : 'side-b'}`}>
                            {card.cost}
                          </span>
                          <RarityGlyph rarity={card.rarity} className="showcase-rarity" />
                          <span className="showcase-card-name" title={card.name}>
                            {card.name}
                          </span>
                          <span className="showcase-qty">×{qty}</span>
                        </div>
                      );
                    })
                  )}
                </div>
              ) : (
                <div className="showcase-card-grid" data-testid="showcase-cards-grid">
                  {normalized.length === 0 ? (
                    <div className="showcase-empty">No cards in this deck yet.</div>
                  ) : (
                    normalized.map(([key, qty]) => {
                      const card = cards[key];
                      if (!card) return null;
                      return (
                        <div key={key} className="showcase-grid-item">
                          <div className="showcase-grid-mini">
                            <MiniCard card={card} />
                          </div>
                          <span className="showcase-grid-qty">×{qty}</span>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              <div className="showcase-footer">
                <span>Angry Birds &amp; Bad Piggies</span>
                <span className="showcase-code-preview">{deckCode}</span>
              </div>
            </div>

            <div className="share-actions-row">
              <button
                type="button"
                className="col-action-btn primary"
                data-testid="btn-download-png"
                disabled={exportingPng}
                onClick={async () => {
                  const node = showcaseRef.current;
                  if (!node || exportingPng) return;
                  setExportingPng(true);
                  const ok = await exportShowcaseNodeToPng(node, `${slug}.png`);
                  setExportingPng(false);
                  if (!ok) playUiError();
                  onNotify(ok ? 'Saved deck as PNG!' : 'Could not export PNG. Try again.');
                }}
              >
                {exportingPng ? 'Saving…' : 'Save PNG'}
              </button>
              <button
                type="button"
                className="col-action-btn"
                onClick={async () => {
                  const ok = await copyText(deckCode);
                  if (!ok) playUiError();
                  onNotify(ok ? 'Deck code copied!' : 'Select and copy the deck code.');
                }}
              >
                Copy Code
              </button>
              <button
                type="button"
                className="col-action-btn"
                onClick={async () => {
                  const ok = await copyText(shareUrl);
                  if (!ok) playUiError();
                  onNotify(ok ? 'Share link copied!' : 'Could not copy link.');
                }}
              >
                Copy Link
              </button>
            </div>
          </div>
        )}

        {tab === 'code' && (
          <div className="share-panel-stack">
            <div className="share-field">
              <label className="share-label" htmlFor="share-deck-code-input">
                Compact Deck Code
              </label>
              <p className="share-help">
                Short enough to paste in Discord, chat, or notes. Anyone can import it directly from Collection.
              </p>
              <textarea
                id="share-deck-code-input"
                className="share-textarea mono"
                rows={3}
                readOnly
                value={deckCode}
                onFocus={(e) => e.currentTarget.select()}
              />
              <div className="share-actions-row">
                <button
                  type="button"
                  className="col-action-btn primary"
                  data-testid="btn-copy-code"
                  onClick={async () => {
                    const ok = await copyText(deckCode);
                    if (!ok) playUiError();
                    onNotify(ok ? 'Deck code copied!' : 'Copy failed — select text manually.');
                  }}
                >
                  Copy Code
                </button>
              </div>
            </div>

            <div className="share-field">
              <label className="share-label" htmlFor="share-deck-url-input">
                Direct Import Link
              </label>
              <p className="share-help">
                Opening this URL jumps straight to the deck importer with your deck pre-loaded.
              </p>
              <input
                id="share-deck-url-input"
                className="share-input mono"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
              />
              <div className="share-actions-row">
                <button
                  type="button"
                  className="col-action-btn"
                  onClick={async () => {
                    const ok = await copyText(shareUrl);
                    if (!ok) playUiError();
                    onNotify(ok ? 'Share link copied!' : 'Copy failed — select URL manually.');
                  }}
                >
                  Copy Share Link
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'files' && (
          <div className="share-panel-stack">
            <div className="share-field">
              <label className="share-label" htmlFor="share-deck-txt">
                Plain Text Decklist (.txt)
              </label>
              <textarea
                id="share-deck-txt"
                className="share-textarea mono"
                rows={7}
                readOnly
                value={deckText}
              />
              <div className="share-actions-row">
                <button
                  type="button"
                  className="col-action-btn primary"
                  onClick={async () => {
                    const ok = await copyText(deckText);
                    if (!ok) playUiError();
                    onNotify(ok ? 'Text decklist copied!' : 'Copy failed.');
                  }}
                >
                  Copy Text
                </button>
                <button
                  type="button"
                  className="col-action-btn"
                  onClick={() => {
                    downloadBlob(`${slug}.txt`, deckText, 'text/plain;charset=utf-8');
                    onNotify(`Downloaded ${slug}.txt`);
                  }}
                >
                  Download .txt
                </button>
              </div>
            </div>

            <div className="share-field">
              <label className="share-label" htmlFor="share-deck-json">
                Structured JSON (.json)
              </label>
              <textarea
                id="share-deck-json"
                className="share-textarea mono"
                rows={6}
                readOnly
                value={deckJson}
              />
              <div className="share-actions-row">
                <button
                  type="button"
                  className="col-action-btn"
                  onClick={async () => {
                    const ok = await copyText(deckJson);
                    if (!ok) playUiError();
                    onNotify(ok ? 'JSON copied!' : 'Copy failed.');
                  }}
                >
                  Copy JSON
                </button>
                <button
                  type="button"
                  className="col-action-btn"
                  onClick={() => {
                    downloadBlob(`${slug}.json`, deckJson, 'application/json;charset=utf-8');
                    onNotify(`Downloaded ${slug}.json`);
                  }}
                >
                  Download .json
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function DeckImportModal({
  initialText = '',
  cards,
  onImport,
  onClose,
}: {
  initialText?: string;
  cards: Record<string, PublicCard>;
  onImport: (deck: { name: string; side: Side; list: [string, number][]; format?: DeckFormat }) => void;
  onClose: () => void;
}) {
  const [raw, setRaw] = useState(initialText);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const parsed: DeckImportResult | null = useMemo(() => {
    if (!raw.trim()) return null;
    return parseDeckImport(raw, cards);
  }, [raw, cards]);

  const parsedVal = useMemo(() => {
    if (!parsed?.ok || !parsed.deck) return null;
    return validateDeckList(parsed.deck.side, parsed.deck.list, cards, getDeckFormat(parsed.deck));
  }, [parsed, cards]);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRaw(reader.result);
        const res = parseDeckImport(reader.result, cards);
        if (!res.ok) playUiError();
      }
    };
    reader.onerror = () => {
      playUiError();
    };
    reader.readAsText(file);
  };

  useEffect(() => {
    playUiPopupEnter();
  }, []);

  const handleClose = () => {
    playUiPopupLeave();
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 420 }}
      role="dialog"
      aria-modal="true"
      aria-label="Import Deck"
      data-testid="deck-import-modal"
      onClick={handleClose}
    >
      <div className="share-modal-box import-modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="share-modal-head">
          <h2 className="share-modal-title">Import Deck</h2>
          <button
            type="button"
            className="col-icon-close"
            aria-label="Close import dialog"
            onClick={handleClose}
          >
            ✕
          </button>
        </div>

        <p className="share-help">
          Paste a deck code, share link, text decklist, or JSON — or load a file.
        </p>

        <textarea
          className="share-textarea mono"
          data-testid="import-deck-textarea"
          rows={6}
          placeholder="Paste ABBP1-... code, share link, text list, or JSON..."
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          onPaste={(e) => {
            const pasted = e.clipboardData?.getData('text');
            if (pasted && pasted.trim() && !parseDeckImport(pasted, cards).ok) {
              playUiError();
            }
          }}
        />

        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.json,text/plain,application/json"
          style={{ display: 'none' }}
          onChange={(e) => handleFile(e.target.files?.[0])}
        />

        {parsed && (
          <div className={`import-preview ${parsed.ok ? 'is-ok' : 'is-err'}`} data-testid="import-preview">
            {parsed.ok && parsed.deck && parsedVal ? (
              <>
                <div className="import-preview-title">
                  {parsed.deck.name} · {parsed.deck.side === 'B' ? 'Bird Cards' : 'Pig Cards'}
                  {getDeckFormat(parsed.deck) === 'singleton' ? ' · Singleton' : ''} · {parsedVal.total} cards ({parsedVal.statusLabel})
                </div>
                {parsed.warnings.length > 0 && (
                  <div className="import-preview-warn">{parsed.warnings.slice(0, 3).join(' ')}</div>
                )}
              </>
            ) : (
              <div className="import-preview-err">{parsed.error}</div>
            )}
          </div>
        )}

        <div className="share-actions-row">
          <button
            type="button"
            className="col-action-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            Load .txt / .json
          </button>
          <button
            type="button"
            className="col-action-btn primary"
            data-testid="btn-confirm-import"
            disabled={!parsed?.ok || !parsed.deck}
            onClick={() => {
              if (parsed?.ok && parsed.deck) {
                onImport(parsed.deck);
              }
            }}
          >
            Open in Builder
          </button>
        </div>
      </div>
    </div>
  );
}
