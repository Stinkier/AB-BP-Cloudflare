import { useEffect } from 'react';
import type { PublicCard, Side, TraitKind } from '../game/cards';
import type { ActiveEffect, PlayerView } from '../game/engine';
import { getCardGlossaryItems, type QuestProgressInfo } from '../utils/cardGlossary';
import { playUiPopupEnter, playUiPopupLeave, playUiTabSelect } from '../utils/audio';
import { BirdEggSvg, FormattedDesc, FullCard, getCardRarityTier, MiniCard, TraitIcon } from './CardVisuals';
import { IosTiltShinePill } from './IosTiltShinePill';
import { SpriteActionButton } from './SpriteActionButton';

export function ZoomModal({
  cardKey,
  cards,
  cost,
  atk,
  hasAtk,
  hp,
  cd,
  traits,
  effects,
  questProgress,
  stunned,
  isToken,
  madeBy,
  contextLabel,
  canPrev = false,
  canNext = false,
  onPrev,
  onNext,
  zIndex,
  onClose,
}: {
  cardKey: string;
  cards: Record<string, PublicCard>;
  cost?: number;
  atk?: number;
  hasAtk?: boolean;
  hp?: number;
  cd?: number | '∞';
  traits?: TraitKind[];
  effects?: ActiveEffect[];
  questProgress?: QuestProgressInfo;
  stunned?: boolean;
  isToken?: boolean;
  madeBy?: string;
  contextLabel?: string;
  canPrev?: boolean;
  canNext?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
  zIndex?: number;
  onClose: () => void;
}) {
  const card = cards[cardKey];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowLeft' && canPrev && onPrev) {
        e.preventDefault();
        onPrev();
      } else if (e.key === 'ArrowRight' && canNext && onNext) {
        e.preventDefault();
        onNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, canPrev, canNext, onPrev, onNext]);

  if (!card) return null;

  const glossaryItems = getCardGlossaryItems(card, { traits, stunned });
  const hasNav = canPrev || canNext;
  const activeEffects = effects && effects.length > 0 ? effects : null;

  return (
    <div
      className="modal-backdrop zoom-backdrop"
      style={zIndex != null ? { zIndex } : undefined}
      role="dialog"
      aria-modal="true"
      aria-label={`Card details: ${card.name}`}
      data-testid="zoom-modal"
      onClick={onClose}
    >
      <div className="zoom-inspector">
        <div className="zoom-inspector-scroll">
          <div className="zoom-inspector-content">
            {(activeEffects || questProgress) && (
              <section
                className="zoom-active-effects"
                aria-label={questProgress && (!activeEffects || activeEffects.every((e) => e.source === 'Quest progress')) ? 'Quest progress' : 'Active effects'}
                data-testid="zoom-active-effects"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="zoom-active-effects-title">
                  {questProgress && (!activeEffects || activeEffects.every((e) => e.source === 'Quest progress'))
                    ? 'Quest progress'
                    : 'Active effects'}
                </div>
                <div className={`zoom-active-effects-box ${questProgress ? 'is-quest-progress' : ''}`.trim()}>
                  {questProgress ? (
                    <div className="zoom-quest-progress" data-testid="zoom-quest-progress">
                      <div className="zoom-quest-summary">
                        <span className="zoom-quest-summary-text">{questProgress.label}</span>
                      </div>
                      {questProgress.key === 'the_cellar_of_dynamite' && (
                        <div
                          className="zoom-cellar-checklist"
                          data-testid="zoom-cellar-checklist"
                          aria-label="Played egg costs checklist from 1 to 9"
                        >
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((c) => {
                            const played = ((questProgress.progressMask ?? 0) & (1 << (c - 1))) !== 0;
                            return (
                              <div
                                key={c}
                                className={`zoom-cellar-cell ${played ? 'is-played' : 'is-pending'}`}
                                data-cost={c}
                                data-played={played ? 'true' : 'false'}
                              >
                                <span className="zoom-cellar-cost">
                                  <span className="zoom-cellar-num">{c}</span>
                                  <BirdEggSvg className="zoom-cellar-egg" />
                                </span>
                                <span className="zoom-cellar-check" aria-label={played ? 'Played' : 'Not played yet'}>
                                  {played ? '✅' : '—'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ) : null}
                  {activeEffects
                    ?.filter((ef) => !(questProgress && ef.source === 'Quest progress'))
                    .map((ef, idx) => (
                      <div key={`${ef.source}-${idx}`} className="zoom-active-effect-row">
                        <span className="zoom-active-effect-src">{ef.source}:</span>{' '}
                        <span className="zoom-active-effect-val">
                          <FormattedDesc text={ef.text} />
                        </span>
                      </div>
                    ))}
                </div>
              </section>
            )}

            {madeBy && (card.token || isToken) && (
              <div
                className="zoom-made-by"
                data-testid="zoom-made-by"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="zoom-made-by-label">Made by</span>{' '}
                <span className="zoom-made-by-src">{madeBy}</span>
              </div>
            )}

            <div className="zoom-modal-box" onClick={(e) => e.stopPropagation()}>
              <FullCard card={card} cost={cost} atk={atk} hasAtk={hasAtk} hp={hp} cd={cd} traits={traits} isToken={isToken} />
            </div>

            {(() => {
              const tier = getCardRarityTier(card, isToken);
              return tier === 'R' || tier === 'L' ? <IosTiltShinePill /> : null;
            })()}

            {glossaryItems.length > 0 && (
              <section
                className="zoom-glossary-list"
                aria-label="Card traits and keywords"
                data-testid="zoom-glossary"
              >
                {glossaryItems.map((item) => {
                  const variantClass =
                    item.kind === 'trait' && item.trait
                      ? `glossary-trait-${item.trait}`
                      : item.kind === 'play'
                        ? 'glossary-play'
                        : item.kind === 'quest'
                          ? 'glossary-quest'
                          : item.kind === 'trigger'
                            ? 'glossary-trigger'
                            : 'glossary-action';
                  return (
                    <div
                      key={item.id}
                      className={`zoom-glossary-box ${variantClass}`}
                      data-testid={`glossary-item-${item.id}`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {item.trait && (
                        <TraitIcon
                          trait={item.trait}
                          className="zoom-glossary-trait-icon"
                          wardBadge={item.trait === 'ward' ? item.wardBadge : undefined}
                        />
                      )}
                      <div className="zoom-glossary-desc">
                        <span className="zoom-glossary-label">{item.label}:</span>{' '}
                        <FormattedDesc text={item.description} />
                      </div>
                    </div>
                  );
                })}
              </section>
            )}
          </div>
        </div>

        {(hasNav || contextLabel) && (
          <div
            className="zoom-bottom-nav"
            data-testid="zoom-bottom-nav"
          >
            {hasNav ? (
              <span className="zoom-nav-btn-wrap" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className="zoom-nav-btn zoom-nav-prev"
                  data-testid="zoom-nav-prev"
                  aria-label="Previous card"
                  disabled={!canPrev}
                  onClick={onPrev}
                >
                  ‹
                </button>
              </span>
            ) : (
              <span className="zoom-nav-spacer" aria-hidden="true" />
            )}

            {contextLabel ? (
              <div className="zoom-context-label" data-testid="zoom-context-label">
                {contextLabel}
              </div>
            ) : (
              <span className="zoom-nav-spacer" aria-hidden="true" />
            )}

            {hasNav ? (
              <span className="zoom-nav-btn-wrap" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className="zoom-nav-btn zoom-nav-next"
                  data-testid="zoom-nav-next"
                  aria-label="Next card"
                  disabled={!canNext}
                  onClick={onNext}
                >
                  ›
                </button>
              </span>
            ) : (
              <span className="zoom-nav-spacer" aria-hidden="true" />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export interface DiscardPickMode {
  title: string;
  eligibleUids: Set<number>;
  canCancel: boolean;
  onSelect: (uid: number) => void;
  onCancel?: () => void;
}

export function PileInfoModal({
  owner,
  pile,
  view,
  cards,
  pickMode,
  discardCountOverride,
  onSwitchPile,
  onZoomCard,
  onClose,
}: {
  owner: 'me' | 'opp';
  pile: 'discard' | 'deck';
  view: PlayerView;
  cards: Record<string, PublicCard>;
  pickMode?: DiscardPickMode | null;
  discardCountOverride?: number;
  onSwitchPile: (p: 'discard' | 'deck') => void;
  onZoomCard: (key: string, index?: number) => void;
  onClose: () => void;
}) {
  const isMe = owner === 'me';
  const handCount = isMe ? view.me.hand.length : view.opp.handCount;
  const deckCount = isMe ? view.me.deck : view.opp.deck;
  const discardKeys = isMe ? view.me.discard : view.opp.discard;
  const discardCount = discardCountOverride ?? discardKeys.length;
  const discardUids = isMe ? view.me.discardUids : view.opp.discardUids;
  const labelOwner = isMe ? 'Your' : `${view.opp.name}'s`;
  const isPicking = !!pickMode;

  useEffect(() => {
    playUiPopupEnter();
  }, []);

  const handleClose = () => {
    if (isPicking) {
      if (pickMode.canCancel && pickMode.onCancel) {
        playUiPopupLeave();
        pickMode.onCancel();
      }
      return;
    }
    playUiPopupLeave();
    onClose();
  };

  return (
    <div
      className={`modal-backdrop ${isPicking ? 'pile-picker-backdrop' : ''}`.trim()}
      role="dialog"
      aria-modal="true"
      aria-label={isPicking ? pickMode.title : `${labelOwner} ${pile === 'deck' ? 'deck and hand info' : 'discard pile'}`}
      data-testid={isPicking ? 'discard-picker-modal' : 'pile-info-modal'}
      onClick={isPicking ? undefined : handleClose}
    >
      <div className={`pile-modal-box ${pile === 'discard' || isPicking ? 'is-discard-view' : ''}`.trim()} onClick={(e) => e.stopPropagation()}>
        <h3 className="pile-modal-title">
          {isPicking ? (
            <FormattedDesc text={pickMode.title} />
          ) : (
            `${labelOwner} ${pile === 'deck' ? 'Deck & Hand Info' : 'Discard Pile'}`
          )}
        </h3>

        {/* Always show Hand count, Deck count, and Discard count when inspecting piles */}
        {!isPicking && (
          <div className="pile-stats-strip">
            <div className="pile-stat-tile highlight-hand" data-testid="pile-hand-count">
              <span className="pile-stat-value">
                {handCount} / {view.maxHand}
              </span>
              <span className="pile-stat-label">Cards in Hand</span>
            </div>
            <div className="pile-stat-tile" data-testid="pile-deck-count">
              <span className="pile-stat-value">{deckCount}</span>
              <span className="pile-stat-label">In Deck</span>
            </div>
            <div className="pile-stat-tile" data-testid="pile-discard-count">
              <span className="pile-stat-value">{discardCount}</span>
              <span className="pile-stat-label">Discarded</span>
            </div>
          </div>
        )}

        {pile === 'discard' || isPicking ? (
          <div className="pile-discard-grid" data-testid="pile-discard-grid">
            {discardKeys.length > 0 ? (
              discardKeys.map((k, idx) => {
                const c = cards[k];
                if (!c) return null;
                const uid = discardUids?.[idx];
                const eligible = isPicking ? uid != null && pickMode.eligibleUids.has(uid) : true;
                return (
                  <div
                    key={`${k}-${uid ?? idx}`}
                    className={`discard-grid-item ${isPicking && !eligible ? 'is-ineligible' : ''}`.trim()}
                  >
                    <button
                      type="button"
                      className="discard-card-wrapper"
                      aria-label={`Inspect discarded ${c.name}`}
                      onClick={() => onZoomCard(k, idx)}
                    >
                      <MiniCard card={c} />
                    </button>
                    {isPicking && eligible && uid != null && (
                      <button
                        type="button"
                        className="discard-select-btn"
                        data-testid={`discard-select-${uid}`}
                        onClick={() => {
                          playUiTabSelect();
                          pickMode.onSelect(uid);
                        }}
                      >
                        Select
                      </button>
                    )}
                  </div>
                );
              })
            ) : discardCount > 0 ? (
              <p className="pile-discard-empty">
                {discardCount} {discardCount === 1 ? 'card' : 'cards'} discarded
              </p>
            ) : (
              <p className="pile-discard-empty">Discard pile is empty</p>
            )}
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '6px 4px', color: '#455a64', fontSize: 13.5, fontWeight: 600 }}>
            <p style={{ margin: '0 0 10px' }}>
              {isMe ? 'You have' : `${view.opp.name} has`}{' '}
              <strong>{handCount} card{handCount === 1 ? '' : 's'} in hand</strong> and{' '}
              <strong>{deckCount} card{deckCount === 1 ? '' : 's'} left in the deck</strong>.
            </p>
            {discardKeys.length > 0 && (
              <button
                type="button"
                className="banner-btn"
                style={{ background: '#ffe082', color: '#3e2723' }}
                onClick={() => {
                  playUiTabSelect();
                  onSwitchPile('discard');
                }}
              >
                View Discard Pile ({discardKeys.length})
              </button>
            )}
          </div>
        )}

        {isPicking ? (
          pickMode.canCancel && pickMode.onCancel ? (
            <button
              type="button"
              className="pile-modal-close-btn is-cancel"
              data-testid="discard-picker-cancel"
              onClick={handleClose}
            >
              Cancel
            </button>
          ) : null
        ) : (
          <button
            type="button"
            className="pile-modal-close-btn"
            onClick={handleClose}
          >
            Close
          </button>
        )}
      </div>
    </div>
  );
}

export function EndModal({
  view,
  side,
  rematch,
  vsBot = false,
  opponentOnline = true,
  postGameSecsLeft = null,
  draftView,
  draftSaved = false,
  onNextUpgrade,
  onSaveDraftDeck,
  onReplay,
  onRematch,
  onMenu,
  onViewBoard,
}: {
  view: PlayerView;
  side: Side;
  rematch: { me: boolean; opp: boolean };
  vsBot?: boolean;
  opponentOnline?: boolean;
  postGameSecsLeft?: number | null;
  draftView?: import('../game/draft').DraftPlayerView | null;
  draftSaved?: boolean;
  onNextUpgrade?: () => void;
  onSaveDraftDeck?: () => void;
  onReplay?: () => void;
  onRematch: () => void;
  onMenu: () => void;
  onViewBoard: () => void;
}) {
  const isDraftPostGame = draftView?.stage === 'post_game';
  const isDraftSeriesOver = draftView?.stage === 'series_over';
  const isDraft = isDraftPostGame || isDraftSeriesOver;
  const opponentLeft = !vsBot && !opponentOnline;
  const countdownSuffix =
    isDraftPostGame && postGameSecsLeft != null ? ` (${postGameSecsLeft}s)` : '';

  const effectiveWinner: 'B' | 'P' | 'draw' =
    isDraftSeriesOver && (draftView?.seriesWinner === 'B' || draftView?.seriesWinner === 'P')
      ? draftView.seriesWinner
      : view.winner === 'B' || view.winner === 'P'
        ? view.winner
        : 'draw';
  const won = view.winner === side;
  const title =
    effectiveWinner === 'B'
      ? 'BIRDS WIN!'
      : effectiveWinner === 'P'
        ? 'PIGS WIN!'
        : 'DRAW!';

  const reason =
    isDraftSeriesOver && draftView?.forfeitBy
      ? draftView.forfeitBy === side
        ? 'You forfeited the draft.'
        : 'Your opponent forfeited the draft.'
      : view.endReason === 'inactivity'
        ? won
          ? 'Your opponent was kicked for inactivity.'
          : 'You were kicked for inactivity.'
        : view.endReason === 'concede'
          ? won
            ? 'Your opponent conceded.'
            : 'You conceded.'
          : view.endReason === 'round_limit'
            ? 'Round 20 tie limit reached.'
            : '';

  const centerActionLabel = isDraftPostGame && draftView
    ? draftView.nextGameReady.me
      ? `Waiting…${countdownSuffix}`
      : draftView.nextGameReady.opp
        ? `Upgrade Deck (ready)${countdownSuffix}`
        : `Upgrade Deck${countdownSuffix}`
    : opponentLeft
      ? 'Opponent left'
      : rematch.me
        ? 'Waiting…'
        : rematch.opp
          ? isDraftSeriesOver
            ? 'New Draft (ready)'
            : 'Rematch (ready)'
          : isDraftSeriesOver
            ? 'New Draft'
            : 'Rematch';

  const centerDisabled = isDraftPostGame && draftView
    ? draftView.nextGameReady.me
    : rematch.me || opponentLeft;

  return (
    <div className="classic-end-backdrop" role="dialog" aria-modal="true" aria-label="Game over">
      <div className="classic-end-bar">
        <SpriteActionButton
          src="/btn-inspect-clean.png"
          label="View Board"
          testId="btn-end-view-board"
          className="classic-end-inspect-btn"
          tooltipPlacement="bottom"
          onClick={() => {
            playUiPopupLeave();
            onViewBoard();
          }}
        />

        <div className="classic-end-header">
          <h2 className="classic-end-title">{title}</h2>
          {isDraft && draftView && (
            <div className="classic-end-sub" data-testid="end-series-score">
              Birds {draftView.seriesScore.B} – {draftView.seriesScore.P} Pigs · First to {draftView.targetWins}
            </div>
          )}
          {reason ? <div className="classic-end-sub">{reason}</div> : null}
        </div>

        <div className="classic-end-hero">
          {effectiveWinner === 'B' ? (
            <img
              src="/Red%20Cheering.webp"
              alt="Red bird cheering"
              draggable={false}
              className="classic-end-sprite"
            />
          ) : effectiveWinner === 'P' ? (
            <img
              src="/Pig%20cheering.webp"
              alt="Pig cheering"
              draggable={false}
              className="classic-end-sprite"
            />
          ) : (
            <>
              <img
                src="/Red%20Cheering.webp"
                alt="Red bird"
                draggable={false}
                className="classic-end-sprite is-draw-pair"
              />
              <img
                src="/Pig%20cheering.webp"
                alt="Pig"
                draggable={false}
                className="classic-end-sprite is-draw-pair"
              />
            </>
          )}
        </div>

        <div className="classic-end-footer">
          <div className="classic-end-actions">
            {!isDraftPostGame && (
              <SpriteActionButton
                src="/btn-menu.png"
                label="Menu"
                testId="btn-end-menu"
                className="classic-end-action-btn"
                onClick={() => {
                  playUiTabSelect();
                  onMenu();
                }}
              />
            )}

            <SpriteActionButton
              src={isDraftPostGame ? '/assets/aistudio/btn-next_235e5253.png' : '/btn-restart.png'}
              label={centerActionLabel}
              testId={isDraftPostGame && draftView && onNextUpgrade ? 'btn-next-upgrade' : 'btn-rematch'}
              className="classic-end-action-btn"
              disabled={centerDisabled}
              onClick={() => {
                playUiTabSelect();
                if (isDraftPostGame && draftView && onNextUpgrade) {
                  onNextUpgrade();
                } else {
                  onRematch();
                }
              }}
            />

            {onReplay && (
              <SpriteActionButton
                src="/btn-replay.png"
                label="View Replay"
                testId="btn-end-replay"
                className="classic-end-action-btn"
                onClick={() => {
                  playUiTabSelect();
                  onReplay();
                }}
              />
            )}
          </div>

          {isDraft && onSaveDraftDeck && (
            <button
              type="button"
              className="classic-end-draft-save"
              data-testid="end-save-draft-btn"
              onClick={() => {
                playUiTabSelect();
                onSaveDraftDeck();
              }}
            >
              {draftSaved ? 'Saved to Collection ✓' : 'Save Draft Deck'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function WaitScreen({
  roomCode,
  modeLabel,
  noTimer = false,
  onCopyInvite,
  onLeave,
}: {
  roomCode: string;
  modeLabel?: string;
  noTimer?: boolean;
  onCopyInvite: () => void;
  onLeave: () => void;
}) {
  return (
    <div id="wait-screen" role="dialog" aria-modal="true" aria-label="Waiting for opponent">
      <div style={{ fontSize: 22, fontWeight: 800 }}>Waiting for an opponent…</div>
      {modeLabel && <div style={{ fontSize: 14, fontWeight: 700, opacity: 0.9 }}>{modeLabel}</div>}
      {noTimer && (
        <div
          data-testid="wait-no-timer-note"
          style={{ fontSize: 13, fontWeight: 700, opacity: 0.92, color: '#fff59d' }}
        >
          ⏱ Turn timers disabled
        </div>
      )}
      <div>Share this room code:</div>
      <div className="room-code">{roomCode}</div>
      <button
        type="button"
        className="menu-btn"
        style={{ maxWidth: 280 }}
        onClick={() => {
          playUiTabSelect();
          onCopyInvite();
        }}
      >
        Copy invite link
      </button>
      <button
        type="button"
        className="menu-btn red"
        style={{ maxWidth: 280 }}
        onClick={() => {
          playUiTabSelect();
          onLeave();
        }}
      >
        Leave
      </button>
    </div>
  );
}
