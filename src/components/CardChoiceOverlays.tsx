import { useEffect, useLayoutEffect, useState, type CSSProperties } from 'react';
import type { PublicCard, Side } from '../game/cards';
import type { PendingOption, PendingUiSpec } from '../game/engine';
import { playUiDismiss, playUiError, playUiPopupEnter, playUiTabSelect } from '../utils/audio';
import { BirdEggSvg, FormattedDesc, FullCard, SnoutIcon } from './CardVisuals';

interface PendingMine {
  mine: true;
  prompt: string;
  options: PendingOption[];
  ui?: PendingUiSpec;
}

export interface AnchoredTrickVisual {
  cardKey: string;
  phase: 'active' | 'shrinking';
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderChoiceTitle(text: string, cardName?: string | null) {
  if (!cardName || !cardName.trim()) {
    return <FormattedDesc text={text} />;
  }
  const re = new RegExp(`(${escapeRegex(cardName.trim())})`, 'gi');
  const parts = text.split(re);
  if (parts.length <= 1) {
    return <FormattedDesc text={text} />;
  }
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? <span key={i}>{part}</span> : part ? <FormattedDesc key={i} text={part} /> : null
      )}
    </>
  );
}

/* ============================================================================
   1. SPLIT FULL-CARD OVERLAY (Waiter Chuck, Avian Academy, Energonicons,
      Balanced pigs, Assembly line, AT-AT)
   ============================================================================ */
export function SplitCardChoiceOverlay({
  pending,
  cards,
  onChoose,
  onCancel,
}: {
  pending: PendingMine;
  cards: Record<string, PublicCard>;
  onChoose: (key: string) => void;
  onCancel?: () => void;
}) {
  const ui = pending.ui;
  const sourceCard = ui?.sourceCardKey ? cards[ui.sourceCardKey] : null;
  const splitOptions = ui?.splitOptions || [];

  useEffect(() => {
    playUiPopupEnter();
  }, [ui?.sourceCardKey, ui?.stepIndex]);

  if (!ui || ui.kind !== 'splitCards' || splitOptions.length === 0) return null;

  const hideHeader = Boolean(ui.hideHeader);
  const title =
    ui.title || (ui.stepTotal && ui.stepTotal > 1 ? `Choose one (${ui.stepIndex ?? 1}/${ui.stepTotal})` : 'Choose one');
  const canCancel = Boolean(ui.canCancel && onCancel);

  return (
    <div
      className="choice-overlay-scrim split-choice-scrim"
      role="dialog"
      aria-modal="true"
      aria-label={hideHeader && sourceCard ? sourceCard.name : title}
      data-testid="split-card-choice-overlay"
    >
      <div className="split-choice-stage">
        {!hideHeader && (
          <div className="choice-header-box" data-testid="choice-header-box">
            {renderChoiceTitle(title, sourceCard?.name)}
          </div>
        )}
        {sourceCard ? (
          <div
            className={`split-cards-grid count-${splitOptions.length}`}
            data-testid="split-cards-grid"
          >
            {splitOptions.map((opt) => {
              const variantCard =
                opt.cost != null || opt.atk != null || opt.hp != null
                  ? {
                      ...sourceCard,
                      cost: opt.cost ?? sourceCard.cost,
                      atk: opt.atk ?? sourceCard.atk,
                      hp: opt.hp ?? sourceCard.hp,
                    }
                  : sourceCard;
              const statDesc =
                variantCard.type === 'unit' && variantCard.atk != null && variantCard.hp != null
                  ? `${variantCard.cost} ${variantCard.side === 'P' ? 'snouts' : 'eggs'}, ${variantCard.atk}|${variantCard.hp}`
                  : `${variantCard.cost} ${variantCard.side === 'P' ? 'snouts' : 'eggs'}`;
              const labelBody = opt.text.trim().length > 0 ? opt.text : statDesc;
              return (
                <button
                  key={opt.key}
                  type="button"
                  className={`split-card-btn ${opt.disabled ? 'is-disabled' : ''}`.trim()}
                  aria-disabled={opt.disabled || undefined}
                  data-testid={`split-option-${opt.key}`}
                  aria-label={`${sourceCard.name}: ${labelBody}${opt.disabled ? ' (unavailable)' : ''}`}
                  onClick={() => {
                    if (opt.disabled) {
                      playUiError();
                      return;
                    }
                    playUiTabSelect();
                    onChoose(opt.key);
                  }}
                >
                  <FullCard card={variantCard} textOverride={opt.text} />
                </button>
              );
            })}
          </div>
        ) : (
          <div className="focused-popup-box" data-testid="split-cards-grid">
            <div className="focused-popup-actions">
              {splitOptions.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  className={`choice-action-btn is-primary ${opt.disabled ? 'is-disabled' : ''}`.trim()}
                  aria-disabled={opt.disabled || undefined}
                  data-testid={`split-option-${opt.key}`}
                  onClick={() => {
                    if (opt.disabled) {
                      playUiError();
                      return;
                    }
                    playUiTabSelect();
                    onChoose(opt.key);
                  }}
                >
                  <FormattedDesc text={opt.text} />
                </button>
              ))}
            </div>
          </div>
        )}
        {canCancel && (
          <button
            type="button"
            className="choice-action-btn is-cancel is-wide"
            data-testid="split-cancel-btn"
            onClick={() => {
              playUiDismiss();
              onCancel!();
            }}
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   2. DECK PEEK & REORDER OVERLAY (Gaia, AT-ST, Night vision goggles)
   ============================================================================ */
export function DeckPeekReorderOverlay({
  pending,
  cards,
  onChoose,
  onZoomCard,
}: {
  pending: PendingMine;
  cards: Record<string, PublicCard>;
  onChoose: (key: string) => void;
  onZoomCard: (cardKey: string) => void;
}) {
  const ui = pending.ui;
  const initialCards = ui?.cards || [];
  const cardsSig = initialCards.map((c) => c.uid).join(',');

  const allowBottom = ui?.kind === 'deckReorder' && Boolean(ui.allowBottom);

  const [order, setOrder] = useState<number[]>(() => initialCards.map((_, i) => i));
  const [bottomSet, setBottomSet] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setOrder(initialCards.map((_, i) => i));
    setBottomSet({});
    playUiPopupEnter();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui?.kind, cardsSig]);

  if (
    !ui ||
    (ui.kind !== 'deckPeekKeep' && ui.kind !== 'deckPeekView' && ui.kind !== 'deckReorder') ||
    initialCards.length === 0
  ) {
    return null;
  }

  const orderedCards =
    ui.kind === 'deckReorder' && order.length === initialCards.length
      ? order.map((idx) => initialCards[idx])
      : initialCards;

  const topOrdered = allowBottom ? orderedCards.filter((c) => !bottomSet[c.uid]) : orderedCards;
  const botOrdered = allowBottom ? orderedCards.filter((c) => Boolean(bottomSet[c.uid])) : [];

  const rankLabelFor = (slotIdx: number, uid: number) => {
    if (allowBottom) {
      if (bottomSet[uid]) {
        const bi = botOrdered.findIndex((c) => c.uid === uid);
        return botOrdered.length > 1 ? `Bot #${bi + 1}` : 'Bottom';
      }
      const ti = topOrdered.findIndex((c) => c.uid === uid);
      return ti === 0 ? 'Top' : ti === 1 ? '2nd' : ti === 2 ? '3rd' : `Top #${ti + 1}`;
    }
    return slotIdx === 0 ? 'Top' : slotIdx === 1 ? '2nd' : slotIdx === 2 ? '3rd' : `#${slotIdx + 1}`;
  };

  const toggleBottom = (uid: number) => {
    playUiTabSelect();
    setBottomSet((prev) => ({ ...prev, [uid]: !prev[uid] }));
  };

  const swapAt = (idx: number, delta: -1 | 1) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= order.length) return;
    playUiTabSelect();
    setOrder((prev) => {
      const next = [...prev];
      [next[idx], next[nextIdx]] = [next[nextIdx], next[idx]];
      return next;
    });
  };

  const isVerticalStack = ui.kind === 'deckReorder' || ui.kind === 'deckPeekView';

  return (
    <div
      className="choice-overlay-scrim deck-peek-scrim"
      role="dialog"
      aria-modal="true"
      aria-label={ui.title || pending.prompt}
      data-testid={`deck-overlay-${ui.kind}`}
    >
      <div className={`deck-peek-stage ${isVerticalStack ? 'is-vertical-stack' : ''}`.trim()}>
        <div className="choice-header-box">
          <div>
            {renderChoiceTitle(ui.title || pending.prompt, ui.sourceCardKey ? cards[ui.sourceCardKey]?.name : null)}
          </div>
          {ui.subtitle && (
            <div className="choice-header-sub">
              <FormattedDesc text={ui.subtitle} />
            </div>
          )}
        </div>

        <div
          className={
            isVerticalStack
              ? `deck-peek-stack count-${orderedCards.length}`
              : `deck-peek-grid count-${orderedCards.length}`
          }
        >
          {orderedCards.map((item, slotIdx) => {
            const card = cards[item.key];
            if (!card) return null;
            const isBottom = allowBottom && Boolean(bottomSet[item.uid]);
            const rank = ui.kind === 'deckReorder' ? rankLabelFor(slotIdx, item.uid) : item.rankLabel;
            const rankCls = isBottom
              ? 'rank-bottom'
              : slotIdx === 0
                ? 'rank-top'
                : slotIdx === 1
                  ? 'rank-second'
                  : 'rank-third';

            if (isVerticalStack) {
              return (
                <div
                  key={item.uid}
                  className="deck-peek-stack-row"
                  data-testid={`deck-peek-card-${slotIdx}`}
                >
                  {rank && (
                    <div
                      className={`deck-rank-badge is-stack-badge ${rankCls}`}
                      data-testid={`deck-rank-${slotIdx}`}
                    >
                      {rank}
                    </div>
                  )}
                  <button
                    type="button"
                    className="deck-peek-card-btn is-stack-card"
                    aria-label={`Inspect ${card.name}`}
                    onClick={() => onZoomCard(item.key)}
                  >
                    <FullCard card={card} />
                  </button>
                  {ui.kind === 'deckReorder' && (
                    <div className="deck-reorder-arrows is-vertical" aria-label={`Move ${card.name}`}>
                      {orderedCards.length > 1 && (
                        <>
                          <button
                            type="button"
                            className="reorder-arrow-btn"
                            data-testid={`reorder-up-${slotIdx}`}
                            disabled={slotIdx === 0}
                            aria-label={`Move ${card.name} up`}
                            onClick={() => swapAt(slotIdx, -1)}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            className="reorder-arrow-btn"
                            data-testid={`reorder-down-${slotIdx}`}
                            disabled={slotIdx === orderedCards.length - 1}
                            aria-label={`Move ${card.name} down`}
                            onClick={() => swapAt(slotIdx, 1)}
                          >
                            ↓
                          </button>
                        </>
                      )}
                      {allowBottom && (
                        <button
                          type="button"
                          className={`reorder-zone-btn ${isBottom ? 'is-bottom' : 'is-top'}`}
                          data-testid={`reorder-zone-${slotIdx}`}
                          aria-label={`Place ${card.name} on ${isBottom ? 'top' : 'bottom'} of deck`}
                          onClick={() => toggleBottom(item.uid)}
                        >
                          {isBottom ? 'Bottom' : 'Top'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <div key={item.uid} className="deck-peek-slot" data-testid={`deck-peek-card-${slotIdx}`}>
                {rank && (
                  <div className={`deck-rank-badge ${rankCls}`} data-testid={`deck-rank-${slotIdx}`}>
                    {rank}
                  </div>
                )}
                <button
                  type="button"
                  className="deck-peek-card-btn"
                  aria-label={`Inspect ${card.name}`}
                  onClick={() => onZoomCard(item.key)}
                >
                  <FullCard card={card} />
                </button>

                {ui.kind === 'deckPeekKeep' && item.optionKey && (
                  <button
                    type="button"
                    className="choice-action-btn is-primary"
                    data-testid={`gaia-keep-${item.uid}`}
                    onClick={() => {
                      playUiTabSelect();
                      onChoose(item.optionKey!);
                    }}
                  >
                    {ui.cardActionLabel || 'Keep'}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {ui.kind === 'deckPeekView' && (
          <button
            type="button"
            className="choice-action-btn is-primary is-wide"
            data-testid="deck-peek-confirm"
            onClick={() => {
              playUiTabSelect();
              onChoose(pending.options[0]?.key || 'opt:ok');
            }}
          >
            Got it
          </button>
        )}

        {ui.kind === 'deckReorder' && (
          <button
            type="button"
            className="choice-action-btn is-primary is-wide"
            data-testid="deck-reorder-confirm"
            onClick={() => {
              playUiTabSelect();
              if (allowBottom) {
                const topUids = topOrdered.map((c) => c.uid).join(',');
                const botUids = botOrdered.map((c) => c.uid).join(',');
                onChoose(`reorderTB:${topUids}|${botUids}`);
              } else {
                const orderedUids = orderedCards.map((c) => c.uid).join(',');
                onChoose(`reorder:${orderedUids}`);
              }
            }}
          >
            Confirm
          </button>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   3. FOCUSED CARD POP-UPS (Spend-X Grid, Yes/No, Deck Top Reveal / Recruit)
   ============================================================================ */
export function FocusedCardPopup({
  pending,
  cards,
  onChoose,
  onCancel,
  onZoomCard,
}: {
  pending: PendingMine;
  cards: Record<string, PublicCard>;
  onChoose: (key: string) => void;
  onCancel: () => void;
  onZoomCard: (cardKey: string) => void;
}) {
  const ui = pending.ui;

  useEffect(() => {
    playUiPopupEnter();
  }, [ui?.kind, ui?.title, ui?.stepIndex]);

  if (!ui || (ui.kind !== 'spendX' && ui.kind !== 'yesNo' && ui.kind !== 'deckTopReveal')) {
    return null;
  }

  const srcCard = ui.sourceCardKey ? cards[ui.sourceCardKey] : null;
  const canCancel = Boolean(ui.canCancel);

  if (ui.kind === 'spendX') {
    const maxVal = ui.spendMax ?? Math.max(0, pending.options.length - 1);
    const isSnouts = ui.spendResource === 'snouts';
    const values = Array.from({ length: maxVal + 1 }, (_, i) => i);

    return (
      <div
        className="choice-overlay-scrim popup-scrim"
        role="dialog"
        aria-modal="true"
        aria-label={ui.title || pending.prompt}
        data-testid="spend-x-popup"
      >
        <div className="focused-popup-box">
          {srcCard && <div className="focused-popup-source">{srcCard.name}</div>}
          <h3 className="focused-popup-title">
            {renderChoiceTitle(ui.title || pending.prompt, ui.sourceCardKey ? cards[ui.sourceCardKey]?.name : null)}
          </h3>
          {ui.subtitle && (
            <p className="focused-popup-sub">
              <FormattedDesc text={ui.subtitle} />
            </p>
          )}

          <div className="spend-x-grid" data-testid="spend-x-grid">
            {values.map((n) => (
              <button
                key={n}
                type="button"
                className={`spend-x-btn ${isSnouts ? 'is-snout' : 'is-egg'}`}
                data-testid={`spend-x-btn-${n}`}
                onClick={() => {
                  playUiTabSelect();
                  onChoose(`x:${n}`);
                }}
              >
                <span className="spend-x-num">{n}</span>
                <span className="spend-x-ico" aria-hidden="true">
                  {isSnouts ? (
                    <SnoutIcon className="spend-x-snout-svg" />
                  ) : (
                    <BirdEggSvg className="spend-x-egg-svg" />
                  )}
                </span>
              </button>
            ))}
          </div>

          {canCancel && (
            <button
              type="button"
              className="choice-action-btn is-cancel"
              data-testid="popup-cancel-btn"
              onClick={() => {
                playUiDismiss();
                onCancel();
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    );
  }

  if (ui.kind === 'yesNo') {
    const yesOpt = pending.options[0];
    const noOpt = pending.options[1];

    return (
      <div
        className="choice-overlay-scrim popup-scrim"
        role="dialog"
        aria-modal="true"
        aria-label={ui.title || pending.prompt}
        data-testid="yes-no-popup"
      >
        <div className="focused-popup-box">
          {srcCard && <div className="focused-popup-source">{srcCard.name}</div>}
          <h3 className="focused-popup-title">
            {renderChoiceTitle(ui.title || pending.prompt, ui.sourceCardKey ? cards[ui.sourceCardKey]?.name : null)}
          </h3>
          {ui.subtitle && (
            <p className="focused-popup-sub">
              <FormattedDesc text={ui.subtitle} />
            </p>
          )}

          <div className="focused-popup-actions">
            {yesOpt && (
              <button
                type="button"
                className="choice-action-btn is-primary"
                data-testid="popup-yes-btn"
                onClick={() => {
                  playUiTabSelect();
                  onChoose(yesOpt.key);
                }}
              >
                <FormattedDesc text={yesOpt.label} />
              </button>
            )}
            {noOpt && (
              <button
                type="button"
                className="choice-action-btn is-neutral"
                data-testid="popup-no-btn"
                onClick={() => {
                  playUiTabSelect();
                  onChoose(noOpt.key);
                }}
              >
                <FormattedDesc text={noOpt.label} />
              </button>
            )}
          </div>

          {canCancel && (
            <button
              type="button"
              className="choice-action-btn is-cancel"
              data-testid="popup-cancel-btn"
              onClick={() => {
                playUiDismiss();
                onCancel();
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    );
  }

  // deckTopReveal: Pig drone, Imperial Probe Droid, Recruit
  const revealItem = ui.cards?.[0];
  const revealCard = revealItem ? cards[revealItem.key] : null;
  const optA = pending.options[0];
  const optB = pending.options[1];

  return (
    <div
      className="choice-overlay-scrim popup-scrim"
      role="dialog"
      aria-modal="true"
      aria-label={ui.title || pending.prompt}
      data-testid="deck-reveal-popup"
    >
      <div className="focused-popup-box is-card-reveal">
        {srcCard && <div className="focused-popup-source">{srcCard.name}</div>}
        <h3 className="focused-popup-title">
          {renderChoiceTitle(ui.title || pending.prompt, ui.sourceCardKey ? cards[ui.sourceCardKey]?.name : null)}
        </h3>
        {ui.subtitle && (
          <p className="focused-popup-sub">
            <FormattedDesc text={ui.subtitle} />
          </p>
        )}

        {revealCard && (
          <div className="reveal-card-stage">
            {revealItem?.rankLabel && <div className="deck-rank-badge rank-top">{revealItem.rankLabel}</div>}
            <button
              type="button"
              className="deck-peek-card-btn"
              aria-label={`Inspect ${revealCard.name}`}
              onClick={() => onZoomCard(revealItem!.key)}
            >
              <FullCard card={revealCard} />
            </button>
          </div>
        )}

        <div className="focused-popup-actions">
          {optA && (
            <button
              type="button"
              className={`choice-action-btn ${optA.key === 'opt:discard' ? 'is-danger' : 'is-primary'}`}
              data-testid="reveal-primary-btn"
              onClick={() => {
                playUiTabSelect();
                onChoose(optA.key);
              }}
            >
              <FormattedDesc text={optA.label} />
            </button>
          )}
          {optB && (
            <button
              type="button"
              className="choice-action-btn is-neutral"
              data-testid="reveal-secondary-btn"
              onClick={() => {
                playUiTabSelect();
                onChoose(optB.key);
              }}
            >
              <FormattedDesc text={optB.label} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   4. ANCHORED BOARD SPOTLIGHT POP-UP (Swimming Terence, Gardener pig)
   ============================================================================ */
export function AnchoredBoardPopup({
  pending,
  side,
  onChoose,
  onCancel,
}: {
  pending: PendingMine;
  side: Side;
  onChoose: (key: string) => void;
  onCancel: () => void;
}) {
  const ui = pending.ui;
  const anchor = ui?.anchor;
  const [pos, setPos] = useState<{ left: number; bottom: number } | null>(null);

  useLayoutEffect(() => {
    if (!anchor) return;
    const owner = anchor.side === side ? 'me' : 'opp';
    const elId =
      anchor.kind === 'unit'
        ? `slot-${owner}-${anchor.laneOrSlot}`
        : `sigil-${owner}-${anchor.laneOrSlot}`;

    const update = () => {
      const el = document.getElementById(elId);
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const halfPopW = Math.min(138, (vw - 24) / 2);
      const cx = Math.max(halfPopW + 12, Math.min(vw - halfPopW - 12, r.left + r.width / 2));
      // Sit directly above the spotlighted unit/sigil; clamp if near top of screen
      const desiredBottom = vh - r.top + 10;
      const maxBottom = vh - 140;
      setPos({ left: cx, bottom: Math.max(16, Math.min(maxBottom, desiredBottom)) });
    };

    update();
    playUiPopupEnter();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [anchor, side, ui?.title]);

  if (!ui || ui.kind !== 'anchoredChoice' || !anchor) return null;

  const canCancel = Boolean(ui.canCancel);

  return (
    <>
      <div className="choice-spotlight-scrim" aria-hidden="true" />
      <div
        className="anchored-choice-popup"
        role="dialog"
        aria-modal="true"
        aria-label={ui.title || pending.prompt}
        data-testid="anchored-choice-popup"
        style={
          pos
            ? ({
                left: `${pos.left}px`,
                bottom: `${pos.bottom}px`,
              } as CSSProperties)
            : undefined
        }
      >
        <div className="anchored-choice-title">
          {ui.title || pending.prompt}
        </div>
        {ui.subtitle && (
          <div className="anchored-choice-sub">
            <FormattedDesc text={ui.subtitle} />
          </div>
        )}
        <div className="anchored-choice-buttons">
          {pending.options.map((opt) => (
            <button
              key={opt.key}
              type="button"
              className="choice-action-btn is-primary is-compact"
              data-testid={`anchored-opt-${opt.key}`}
              onClick={() => {
                playUiTabSelect();
                onChoose(opt.key);
              }}
            >
              <FormattedDesc text={opt.label} />
            </button>
          ))}
        </div>
        {canCancel && (
          <button
            type="button"
            className="choice-action-btn is-cancel is-compact"
            data-testid="anchored-cancel-btn"
            onClick={() => {
              playUiDismiss();
              onCancel();
            }}
          >
            Cancel
          </button>
        )}
      </div>
    </>
  );
}

/* ============================================================================
   5. ANCHORED TRICK OVERLAY (Covers Nest/Castle during Trick target/peek,
      then quickly shrinks & disappears before the effect animation runs)
   ============================================================================ */
export function AnchoredTrickOverlay({
  trick,
  cards,
}: {
  trick: AnchoredTrickVisual | null;
  cards: Record<string, PublicCard>;
}) {
  const [rect, setRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);

  useLayoutEffect(() => {
    if (!trick) {
      setRect(null);
      return;
    }
    const measure = () => {
      const el = document.getElementById('me-struct');
      if (!el) return;
      const r = el.getBoundingClientRect();
      // Keep the hovering card comfortably large while leaving a clean rim of the Nest/Castle pane visible around it
      const ratio = 3.5 / 2.5;
      const maxW = Math.min(r.width * 0.92, r.width - 10);
      const maxH = Math.min(r.height * 0.9, r.height - 10);
      let w = Math.max(0, maxW);
      let h = w / ratio;
      if (h > maxH) {
        h = Math.max(0, maxH);
        w = h * ratio;
      }
      setRect({
        left: r.left + (r.width - w) / 2,
        top: r.top + (r.height - h) / 2 - 2,
        width: w,
        height: h,
      });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [trick]);

  if (!trick || !rect) return null;
  const card = cards[trick.cardKey];
  if (!card) return null;

  return (
    <div
      className={`anchored-trick-dock ${trick.phase === 'shrinking' ? 'is-shrinking' : 'is-active'}`}
      data-testid="anchored-trick-dock"
      aria-hidden="true"
      style={{
        left: `${rect.left}px`,
        top: `${rect.top}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
      }}
    >
      <div className="anchored-trick-card-wrap">
        <FullCard card={card} />
      </div>
    </div>
  );
}

/* ============================================================================
   6. WARD DISCARD OVERLAY (Ward—discard a card.)
   ============================================================================ */
export function WardDiscardOverlay({
  pending,
  cards,
  onChoose,
  onCancel,
}: {
  pending: PendingMine;
  cards: Record<string, PublicCard>;
  onChoose: (key: string) => void;
  onCancel?: () => void;
}) {
  const ui = pending.ui;
  const cardItems = ui?.cards || [];

  useEffect(() => {
    if (ui?.kind === 'wardDiscard') {
      playUiPopupEnter();
    }
  }, [ui?.kind, cardItems.length]);

  if (!ui || ui.kind !== 'wardDiscard' || cardItems.length === 0) return null;

  const title = ui.title || pending.prompt || 'Ward Cost: Discard 1 card';
  const subtitle = ui.subtitle || 'Select a card from your hand to pay the Ward cost.';
  const canCancel = Boolean(ui.canCancel && onCancel);

  return (
    <div
      className="choice-overlay-scrim ward-discard-scrim"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid="ward-discard-overlay"
    >
      <div className="ward-discard-stage">
        <div className="choice-header-box is-ward-header" data-testid="ward-discard-header">
          <div className="ward-discard-title">{title}</div>
          <div className="ward-discard-subtitle">{subtitle}</div>
        </div>
        <div
          className={`ward-discard-grid count-${Math.min(cardItems.length, 4)}`}
          data-testid="ward-discard-grid"
        >
          {cardItems.map((ci) => {
            const card = cards[ci.key];
            if (!card) return null;
            const optKey = ci.optionKey || `c:${ci.uid}`;
            return (
              <button
                key={ci.uid}
                type="button"
                className="ward-discard-card-btn"
                data-testid={`ward-discard-card-${ci.uid}`}
                aria-label={`Discard ${card.name} to pay Ward cost`}
                onClick={() => {
                  playUiTabSelect();
                  onChoose(optKey);
                }}
              >
                <FullCard card={card} />
              </button>
            );
          })}
        </div>
        {canCancel && (
          <button
            type="button"
            className="choice-action-btn is-cancel is-wide"
            data-testid="ward-discard-cancel-btn"
            onClick={() => {
              playUiDismiss();
              onCancel!();
            }}
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
