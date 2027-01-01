import { useEffect, useMemo, useRef, useState } from 'react';
import type { PublicCard, Rarity, Side } from '../game/cards';
import {
  DRAFT_BANLIST,
  sortDraftDeckKeys,
  toDeckList,
  type DraftPlayerView,
} from '../game/draft';
import type { InspectCardItem } from '../utils/cardGlossary';
import { playUiError, playUiPopupEnter, playUiPopupLeave, playUiTabSelect } from '../utils/audio';
import { BirdSilhouetteSvg, FullCard, MiniCard, PigSilhouetteSvg } from './CardVisuals';
import { AudioIconButton } from './AudioControlsModal';
import { CostCurveChart, RarityGlyph } from './DeckShareModals';

interface DraftViewProps {
  draftView: DraftPlayerView;
  cards: Record<string, PublicCard>;
  vsBot: boolean;
  opponentOnline?: boolean;
  nowTick: number;
  clockOffset: number;
  draftSaved: boolean;
  rematch: { me: boolean; opp: boolean };
  onPickPackage: (packageId: string) => void;
  onPickCard: (cardKey: string) => void;
  onConfirmCuts: (cuts: string[]) => void;
  onForfeit: () => void;
  onBackToMenu: () => void;
  onLeaveAndForget: () => void;
  onRematch: () => void;
  onSaveDraftDeck: () => void;
  onInspectCards: (items: InspectCardItem[], index: number) => void;
  onOpenAudio?: () => void;
}

const RARITY_SHORT: Record<Rarity, string> = {
  C: 'Common',
  R: 'Rare',
  L: 'Legend',
};

const RARITY_FULL: Record<Rarity, string> = {
  C: 'Common',
  R: 'Rare',
  L: 'Legendary',
};

export function DraftView({
  draftView,
  cards,
  vsBot,
  opponentOnline = true,
  nowTick,
  clockOffset,
  draftSaved,
  rematch,
  onPickPackage,
  onPickCard,
  onConfirmCuts,
  onForfeit,
  onBackToMenu,
  onLeaveAndForget,
  onRematch,
  onSaveDraftDeck,
  onInspectCards,
  onOpenAudio,
}: DraftViewProps) {
  const [infoOpen, setInfoOpen] = useState(false);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const [confirmSaveOnLeave, setConfirmSaveOnLeave] = useState<'back' | 'menu' | null>(null);
  const [selectedCuts, setSelectedCuts] = useState<string[]>([]);
  const lpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lpFiredRef = useRef(false);
  const lpDownAtRef = useRef(0);
  const cutErrTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { me, opponent, seriesScore, targetWins, stage } = draftView;
  const mySide: Side = me.side;

  // Reset cut selection whenever phase or upgradeRound changes
  useEffect(() => {
    setSelectedCuts([]);
  }, [me.phase, draftView.upgradeRound]);

  // Clear long press on pointerup
  useEffect(() => {
    const cancel = () => {
      if (lpTimerRef.current) {
        clearTimeout(lpTimerRef.current);
        lpTimerRef.current = null;
      }
    };
    window.addEventListener('pointerup', cancel);
    window.addEventListener('pointercancel', cancel);
    return () => {
      window.removeEventListener('pointerup', cancel);
      window.removeEventListener('pointercancel', cancel);
      if (cutErrTimerRef.current) clearTimeout(cutErrTimerRef.current);
    };
  }, []);

  const sortedDeck = useMemo(
    () => sortDraftDeckKeys(me.deck, cards),
    [me.deck, cards]
  );

  // Live deck preview (excluding currently selected cuts during upgrade_cut)
  const previewDeckKeys = useMemo(() => {
    if (me.phase !== 'upgrade_cut' || selectedCuts.length === 0) return sortedDeck;
    const cutSet = new Set(selectedCuts);
    return sortedDeck.filter((k) => !cutSet.has(k));
  }, [me.phase, selectedCuts, sortedDeck]);

  const deckList = useMemo(() => toDeckList(previewDeckKeys), [previewDeckKeys]);
  const hasBuiltInitial25 = sortedDeck.length >= 25;

  // Timer visual calculation (PvP only)
  const showTimer =
    !vsBot &&
    !draftView.noTimer &&
    stage !== 'series_over' &&
    me.phase !== 'ready' &&
    me.deadlineAt != null &&
    me.timerCapMs > 0;

  const timerRemMs = showTimer
    ? Math.max(0, (me.deadlineAt as number) - (nowTick + clockOffset))
    : 0;
  const timerPct = showTimer
    ? Math.max(0, Math.min(100, (timerRemMs / me.timerCapMs) * 100))
    : 0;
  const timerSecs = showTimer ? Math.ceil(timerRemMs / 1000) : 0;

  const isSeriesScoreVisible =
    draftView.upgradeRound > 0 || seriesScore.B + seriesScore.P > 0;

  const requiredCuts = Math.min(me.maxCuts, Math.max(0, sortedDeck.length - 1));

  const subheaderMainText = (() => {
    if (stage === 'series_over') return 'Series Complete';
    if (me.phase === 'package') return 'Choose Starter Package';
    if (me.phase === 'pick') return `Pick ${me.pickNumber} of ${me.pickTotal}`;
    if (me.phase === 'upgrade_pick') return `Upgrade ${me.pickNumber} of ${me.pickTotal}`;
    if (me.phase === 'upgrade_cut') return `Cut ${selectedCuts.length} of ${requiredCuts}`;
    return 'Deck Ready';
  })();

  const clearCutErrTimer = () => {
    if (cutErrTimerRef.current) {
      clearTimeout(cutErrTimerRef.current);
      cutErrTimerRef.current = null;
    }
  };

  const openInspectList = (keys: string[], startIndex: number, labelPrefix: string) => {
    clearCutErrTimer();
    const items: InspectCardItem[] = keys
      .map((k, idx) => ({
        id: `${labelPrefix}:${k}:${idx}`,
        key: k,
        contextLabel: `${labelPrefix} · ${idx + 1}/${keys.length}`,
      }))
      .filter((it) => !!cards[it.key]);
    if (items.length > 0) {
      const clamped = Math.max(0, Math.min(startIndex, items.length - 1));
      onInspectCards(items, clamped);
    }
  };

  const toggleCutCard = (key: string) => {
    setSelectedCuts((prev) => {
      if (prev.includes(key)) return prev.filter((k) => k !== key);
      if (prev.length >= me.maxCuts) return prev;
      return [...prev, key];
    });
  };

  const handlePickRandomCuts = () => {
    if (requiredCuts <= 0 || sortedDeck.length === 0) return;
    const draw = () => {
      const pool = [...sortedDeck];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      return pool.slice(0, requiredCuts);
    };
    setSelectedCuts((prev) => {
      const prevSet = new Set(prev);
      let next = draw();
      if (sortedDeck.length > requiredCuts && prev.length === requiredCuts) {
        for (let attempt = 0; attempt < 5; attempt++) {
          if (next.some((k) => !prevSet.has(k))) break;
          next = draw();
        }
      }
      return next;
    });
  };

  const startCutLongPress = (idx: number) => {
    clearCutErrTimer();
    lpDownAtRef.current = Date.now();
    lpFiredRef.current = false;
    if (lpTimerRef.current) clearTimeout(lpTimerRef.current);
    lpTimerRef.current = setTimeout(() => {
      lpFiredRef.current = true;
      openInspectList(sortedDeck, idx, 'Your Deck');
    }, 400);
  };

  const renderDeckGrid = (interactiveCut = false) => (
    <div
      className={`draft-deck-grid ${interactiveCut ? 'is-cut-mode' : ''}`}
      data-testid="draft-deck-grid"
    >
      {sortedDeck.length === 0 ? (
        <div className="draft-deck-empty">Pick a Starter Package to begin your deck.</div>
      ) : (
        sortedDeck.map((key, idx) => {
          const card = cards[key];
          if (!card) return null;
          const isCut = interactiveCut && selectedCuts.includes(key);
          const cutDisabled =
            interactiveCut && !isCut && selectedCuts.length >= me.maxCuts;
          return (
            <button
              key={`${key}-${idx}`}
              type="button"
              className={`draft-deck-slot ${isCut ? 'is-marked-cut' : ''} ${cutDisabled ? 'is-cut-disabled' : ''}`}
              aria-label={
                interactiveCut
                  ? `${card.name}${isCut ? ' (marked to cut)' : ', tap to cut, hold to inspect'}`
                  : `Inspect ${card.name}`
              }
              aria-pressed={interactiveCut ? isCut : undefined}
              data-testid={`draft-deck-card-${key}`}
              onPointerDown={interactiveCut ? () => startCutLongPress(idx) : undefined}
              onClick={() => {
                if (interactiveCut) {
                  if (lpFiredRef.current) {
                    lpFiredRef.current = false;
                    return;
                  }
                  if (cutDisabled) {
                    const holdMs = lpDownAtRef.current > 0 ? Date.now() - lpDownAtRef.current : 0;
                    if (holdMs >= 260) return;
                    clearCutErrTimer();
                    cutErrTimerRef.current = setTimeout(() => {
                      cutErrTimerRef.current = null;
                      playUiError();
                    }, 160);
                    return;
                  }
                  clearCutErrTimer();
                  toggleCutCard(key);
                } else {
                  openInspectList(sortedDeck, idx, 'Your Deck');
                }
              }}
            >
              <MiniCard card={card} />
              {isCut && (
                <span className="draft-cut-badge" aria-hidden="true">
                  CUT
                </span>
              )}
            </button>
          );
        })
      )}
    </div>
  );

  const renderOfferCell = (offerIndex: number) => {
    const key = me.currentOffer[offerIndex];
    const card = key ? cards[key] : null;
    if (!key || !card) {
      return <div className="draft-offer-cell is-empty" key={`offer-${offerIndex}`} />;
    }
    return (
      <div className="draft-offer-cell" key={`${key}-${offerIndex}`}>
        <button
          type="button"
          className="draft-offer-card-btn"
          data-testid={`draft-offer-card-${offerIndex}`}
          aria-label={`Inspect ${card.name} (${card.cost} ${mySide === 'B' ? 'eggs' : 'snouts'})`}
          onClick={() => openInspectList(me.currentOffer, offerIndex, 'Draft Offer')}
        >
          <FullCard card={card} />
        </button>
        <button
          type="button"
          className="draft-pick-btn"
          data-testid={`draft-pick-btn-${offerIndex}`}
          onClick={() => {
            playUiTabSelect();
            onPickCard(key);
          }}
        >
          Pick
        </button>
      </div>
    );
  };

  return (
    <div
      className={`draft-screen ${mySide === 'P' ? 'side-p' : 'side-b'}`}
      data-testid="draft-screen"
    >
      {/* Top Bar: Back / Quit | Draft - First to N | Info */}
      <header className="draft-topbar">
        {vsBot ? (
          <button
            type="button"
            className="draft-top-btn"
            data-testid="draft-back-btn"
            onClick={() => {
              if (hasBuiltInitial25 && !draftSaved) {
                playUiPopupEnter();
                setConfirmSaveOnLeave('back');
              } else {
                playUiTabSelect();
                onBackToMenu();
              }
            }}
          >
            ‹ Back
          </button>
        ) : (
          <button
            type="button"
            className="draft-top-btn is-quit"
            data-testid="draft-quit-btn"
            onClick={() => {
              if (stage === 'series_over') {
                if (hasBuiltInitial25 && !draftSaved) {
                  playUiPopupEnter();
                  setConfirmSaveOnLeave('menu');
                } else {
                  playUiTabSelect();
                  onLeaveAndForget();
                }
              } else {
                playUiPopupEnter();
                setConfirmQuit(true);
              }
            }}
          >
            {stage === 'series_over' ? 'Menu' : 'Quit'}
          </button>
        )}

        <div className="draft-top-center">
          <h1 className="draft-title" data-testid="draft-title">
            Draft - First to {targetWins}
          </h1>
          {isSeriesScoreVisible && (
            <div className="draft-series-pill" data-testid="draft-series-score">
              Birds {seriesScore.B} – {seriesScore.P} Pigs
            </div>
          )}
        </div>

        <div className="draft-top-right">
          {onOpenAudio && (
            <AudioIconButton onClick={onOpenAudio} className="draft-audio-btn" testId="btn-draft-audio" />
          )}
          <button
            type="button"
            className="draft-top-btn"
            data-testid="draft-info-btn"
            onClick={() => {
              playUiPopupEnter();
              setInfoOpen(true);
            }}
          >
            Info
          </button>
        </div>
      </header>

      {/* Subheader: Opponent progress (PvP) | Pick X of 20 | Next: Rarity */}
      <div className="draft-subheader">
        <div className="draft-sub-left">
          {!vsBot ? (
            <div className="draft-opp-box" data-testid="draft-opp-status">
              <span className="draft-box-label">Opponent:</span>
              <span className="draft-box-val">{opponent.shortStatus}</span>
            </div>
          ) : (
            <div className="draft-side-chip">
              {mySide === 'B' ? (
                <BirdSilhouetteSvg className="draft-side-svg" />
              ) : (
                <PigSilhouetteSvg className="draft-side-svg" />
              )}
              <span>{mySide === 'B' ? 'Birds' : 'Pigs'}</span>
            </div>
          )}
        </div>

        <div className="draft-sub-center" data-testid="draft-pick-header">
          <span className="draft-pick-heading">{subheaderMainText}</span>
          {(me.phase === 'pick' || me.phase === 'upgrade_pick') && me.currentRarity && (
            <span className={`draft-rarity-tag is-${me.currentRarity.toLowerCase()}`}>
              <RarityGlyph rarity={me.currentRarity} className="draft-rarity-svg" />
              <span>{RARITY_FULL[me.currentRarity]}</span>
            </span>
          )}
        </div>

        <div className="draft-sub-right">
          {me.phase === 'pick' || me.phase === 'upgrade_pick' ? (
            <div className="draft-next-box" data-testid="draft-next-rarity">
              <span className="draft-box-label">Next:</span>
              {me.nextRarity === 'cut' ? (
                <span className="draft-box-val is-cut-next">Cuts</span>
              ) : me.nextRarity ? (
                <span className={`draft-next-rarity-val is-${me.nextRarity.toLowerCase()}`}>
                  <RarityGlyph rarity={me.nextRarity} className="draft-next-svg" />
                  <span>{RARITY_SHORT[me.nextRarity]}</span>
                </span>
              ) : (
                <span className="draft-box-val">Done</span>
              )}
            </div>
          ) : (
            <span className="draft-sub-empty" aria-hidden="true" />
          )}
        </div>
      </div>

      {/* Red Horizontal Timer Bar (PvP only; removed vs Bot) */}
      {showTimer && (
        <div
          className={`draft-timer-wrap ${timerSecs <= 7 ? 'is-urgent' : ''}`}
          data-testid="draft-timer-bar"
          aria-label={`Time remaining: ${timerSecs} seconds`}
        >
          <div className="draft-timer-track">
            <div
              className="draft-timer-fill"
              style={{ width: `${timerPct}%` }}
            />
          </div>
          <span className="draft-timer-secs">{timerSecs}s</span>
        </div>
      )}

      {/* PHASE: SERIES OVER (e.g., mid-draft forfeit) */}
      {stage === 'series_over' ? (
        <div className="draft-status-body">
          <div className="draft-status-card" data-testid="draft-series-over-card">
            <h2 className="draft-status-title">
              {draftView.seriesWinner === mySide
                ? 'You won the series! 🏆'
                : 'Series Lost'}
            </h2>
            <div className="draft-status-score">
              Birds {seriesScore.B} – {seriesScore.P} Pigs (First to {targetWins})
            </div>
            {draftView.forfeitBy && (
              <div className="draft-status-note">
                {draftView.forfeitBy === mySide
                  ? 'You forfeited the draft.'
                  : 'Your opponent forfeited the draft.'}
              </div>
            )}
            <div className="draft-status-actions">
              <button
                type="button"
                className="draft-action-btn is-primary"
                disabled={rematch.me || (!vsBot && !opponentOnline)}
                onClick={onRematch}
              >
                {!vsBot && !opponentOnline
                  ? 'Opponent left'
                  : rematch.me
                    ? 'Waiting for opponent…'
                    : rematch.opp
                      ? 'New Draft (opponent ready)'
                      : 'New Draft'}
              </button>
              <button
                type="button"
                className="draft-action-btn"
                onClick={() => {
                  if (hasBuiltInitial25 && !draftSaved) {
                    playUiPopupEnter();
                    setConfirmSaveOnLeave('menu');
                  } else {
                    playUiTabSelect();
                    onLeaveAndForget();
                  }
                }}
              >
                Menu
              </button>
            </div>
          </div>

          {sortedDeck.length > 0 && (
            <div className="draft-deck-scroll">{renderDeckGrid(false)}</div>
          )}
        </div>
      ) : me.phase === 'package' ? (
        /* PHASE 1: STARTER PACKAGE SELECTION (3 packages, 5 cards each) */
        <div className="draft-packages-scroll" data-testid="draft-package-list">
          <div className="draft-packages-intro">
            Each Starter Package has 1 Legendary, 1 Rare, and 3 Commons. Tap any card to inspect.
          </div>
          {me.packageOptions.map((pkg) => (
            <section
              key={pkg.id}
              className="draft-pkg-card"
              data-testid={`draft-pkg-${pkg.id}`}
            >
              <div className="draft-pkg-head">
                <h2 className="draft-pkg-name">{pkg.name}</h2>
              </div>
              <div className="draft-pkg-cards">
                {pkg.cards.map((k, idx) => {
                  const c = cards[k];
                  if (!c) return null;
                  return (
                    <button
                      key={`${pkg.id}-${k}-${idx}`}
                      type="button"
                      className="draft-pkg-card-btn"
                      aria-label={`Inspect ${c.name} in ${pkg.name} package`}
                      onClick={() => openInspectList(pkg.cards, idx, `${pkg.name} Package`)}
                    >
                      <MiniCard card={c} />
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                className="draft-pkg-choose-btn"
                data-testid={`draft-choose-pkg-${pkg.id}`}
                onClick={() => {
                  playUiTabSelect();
                  onPickPackage(pkg.id);
                }}
              >
                Choose {pkg.name}
              </button>
            </section>
          ))}
        </div>
      ) : me.phase === 'pick' || me.phase === 'upgrade_pick' ? (
        /* PHASE 2 & UPGRADE PICKS: Asymmetric 2x2 Offer + Cost Curve + Scrollable Peeking 4-Col Deck Grid */
        <div className="draft-pick-layout">
          <div className="draft-stage-2x2" data-testid="draft-offer-stage">
            {renderOfferCell(0)}
            {renderOfferCell(1)}

            {/* Bottom-Left Cell: "Your deck" + CostCurveChart with Type Counts at bottom */}
            <div className="draft-curve-cell" data-testid="draft-deck-summary">
              <div className="draft-curve-head">
                <span className="draft-your-deck-title">Your deck</span>
                <span className="draft-deck-count">
                  {sortedDeck.length}
                  {me.phase === 'pick' ? '/25' : ''}
                </span>
              </div>
              <CostCurveChart list={deckList} cards={cards} side={mySide} compact showTypeCounts />
            </div>

            {renderOfferCell(2)}
          </div>

          <div className="draft-deck-scroll" aria-label="Your drafted deck">
            {renderDeckGrid(false)}
          </div>
        </div>
      ) : me.phase === 'upgrade_cut' ? (
        /* UPGRADE MANDATORY CUT STEP (must cut 2 cards) */
        <div className="draft-cut-layout" data-testid="draft-cut-view">
          <div className="draft-cut-panel">
            <div className="draft-cut-info">
              <div className="draft-cut-title">
                Cut {requiredCuts} cards from your deck
              </div>
              <div className="draft-cut-sub">
                Keeping {previewDeckKeys.length} cards · Hold any card to inspect
              </div>
            </div>

            <div className="draft-cut-curve-row">
              <CostCurveChart list={deckList} cards={cards} side={mySide} compact showTypeCounts />
            </div>

            <div className="draft-cut-actions">
              <button
                type="button"
                className="draft-action-btn is-primary"
                data-testid="draft-confirm-cuts-btn"
                disabled={selectedCuts.length !== requiredCuts}
                onClick={() => {
                  playUiTabSelect();
                  onConfirmCuts(selectedCuts);
                }}
              >
                {selectedCuts.length === requiredCuts
                  ? `Cut ${requiredCuts} & Ready`
                  : `Select ${requiredCuts - selectedCuts.length} more to cut`}
              </button>
              <button
                type="button"
                className="draft-action-btn"
                data-testid="draft-pick-for-me-btn"
                disabled={requiredCuts <= 0}
                onClick={() => {
                  playUiTabSelect();
                  handlePickRandomCuts();
                }}
              >
                Pick for me
              </button>
            </div>
          </div>

          <div className="draft-deck-scroll" aria-label="Select cards to cut">
            {renderDeckGrid(true)}
          </div>
        </div>
      ) : (
        /* WAITING FOR OPPONENT (phase === 'ready') */
        <div className="draft-status-body" data-testid="draft-ready-view">
          <div className="draft-status-card">
            <h2 className="draft-status-title">Deck Ready!</h2>
            <div className="draft-status-note">
              {vsBot
                ? 'Starting match…'
                : `Waiting for opponent… (${opponent.statusText})`}
            </div>
            <div className="draft-ready-stats">
              <span>{sortedDeck.length} cards</span>
            </div>
            <div className="draft-cut-curve-row">
              <CostCurveChart list={deckList} cards={cards} side={mySide} compact showTypeCounts />
            </div>
          </div>

          <div className="draft-deck-scroll" aria-label="Your drafted deck">
            {renderDeckGrid(false)}
          </div>
        </div>
      )}

      {/* Draft Info Modal (explains rules, Evolution Drafts, timers, and 7-card banlist) */}
      {infoOpen && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 430 }}
          role="dialog"
          aria-modal="true"
          aria-label="Draft Mode Rules and Banlist"
          data-testid="draft-info-modal"
          onClick={() => {
            playUiPopupLeave();
            setInfoOpen(false);
          }}
        >
          <div className="draft-info-box" onClick={(e) => e.stopPropagation()}>
            <div className="draft-info-head">
              <h2>Draft Mode Info</h2>
            </div>

            <div className="draft-info-body">
              <section className="draft-info-section">
                <h3>How Draft Is Played</h3>
                <p>
                  Build a <strong>25-card Singleton deck</strong> (max 1 copy per card) from your
                  side&apos;s pool:
                </p>
                <ul>
                  <li>
                    <strong>Starter Package (Cards 1–5):</strong> Choose 1 of 3 random themed
                    packages (always 1 Legendary, 1 Rare, 3 Commons).
                  </li>
                  <li>
                    <strong>20 Sequential Picks (Cards 6–25):</strong> Pick 1 of 3 cards of the
                    shown rarity. Every unpicked card is permanently burned for the rest of the run.
                  </li>
                  <li>
                    <strong>Pack Guarantees:</strong> Every 3-card offer contains at least 1 unit
                    and at most 1 card costing 6 or more.
                  </li>
                </ul>
              </section>

              <section className="draft-info-section">
                <h3>Evolution Drafts (First to 2–5)</h3>
                <p>
                  Between every game in the series, both players evolve their decks simultaneously:
                </p>
                <ul>
                  <li>
                    Draft <strong>3 new cards</strong> from your remaining unburned pool (1 Common,
                    1 Rare, 1 Legendary).
                  </li>
                  <li>
                    <strong>Cut 2 cards</strong> of any rarity from your deck before the next game.
                  </li>
                </ul>
              </section>

              <section className="draft-info-section">
                <h3>Multiplayer Timers</h3>
                <ul>
                  <li>
                    <strong>Starter Package:</strong> 60 seconds.
                  </li>
                  <li>
                    <strong>3-Card Picks:</strong> Start with 30 seconds; each pick adds +12 seconds
                    (up to 30 seconds max).
                  </li>
                  <li>
                    <strong>Card Cuts:</strong> 60 seconds.
                  </li>
                  <li>No timer is used in Player vs. Bot drafts.</li>
                </ul>
              </section>

              <section className="draft-info-section">
                <h3>Draft Banlist (7 Cards Excluded)</h3>
                <div className="draft-banlist-cols">
                  <div>
                    <div className="draft-ban-head is-birds">Birds ({DRAFT_BANLIST.B.length})</div>
                    <ul>
                      {DRAFT_BANLIST.B.map((k) => (
                        <li key={k}>{cards[k]?.name || k}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="draft-ban-head is-pigs">Pigs ({DRAFT_BANLIST.P.length})</div>
                    <ul>
                      {DRAFT_BANLIST.P.map((k) => (
                        <li key={k}>{cards[k]?.name || k}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>
            </div>

            <button
              type="button"
              className="draft-action-btn is-primary"
              onClick={() => {
                playUiPopupLeave();
                setInfoOpen(false);
              }}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* PvP Quit / Forfeit Confirmation Modal */}
      {confirmQuit && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 440 }}
          role="dialog"
          aria-modal="true"
          aria-label="Forfeit draft confirmation"
          data-testid="draft-quit-confirm"
          onClick={() => {
            playUiPopupLeave();
            setConfirmQuit(false);
          }}
        >
          <div
            className="end-modal-box"
            style={{ borderColor: '#e53935' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ fontSize: 22, color: '#b71c1c' }}>Forfeit this draft?</h2>
            <div style={{ fontSize: 14, color: '#555', fontWeight: 600 }}>
              Quitting a multiplayer draft forfeits the entire series to your opponent.
            </div>
            {hasBuiltInitial25 && !draftSaved && (
              <button
                type="button"
                className="end-btn btn-save-draft"
                data-testid="draft-save-and-forfeit-btn"
                onClick={() => {
                  playUiPopupLeave();
                  onSaveDraftDeck();
                  setConfirmQuit(false);
                  onForfeit();
                }}
              >
                Save Deck &amp; Forfeit
              </button>
            )}
            <button
              type="button"
              className="end-btn"
              style={{ background: '#e53935', color: '#fff' }}
              data-testid="draft-confirm-forfeit-btn"
              onClick={() => {
                playUiPopupLeave();
                setConfirmQuit(false);
                onForfeit();
              }}
            >
              Yes, Forfeit Draft
            </button>
            <button
              type="button"
              className="end-btn"
              style={{ background: '#e0e0e0', color: '#222' }}
              onClick={() => {
                playUiPopupLeave();
                setConfirmQuit(false);
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Save Draft Deck Prompt when leaving after building the initial 25 cards */}
      {confirmSaveOnLeave && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 445 }}
          role="dialog"
          aria-modal="true"
          aria-label="Save drafted deck confirmation"
          data-testid="draft-save-on-leave-modal"
          onClick={() => {
            playUiPopupLeave();
            setConfirmSaveOnLeave(null);
          }}
        >
          <div
            className="end-modal-box"
            style={{ borderColor: '#0277bd' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ fontSize: 22, color: '#0c4a6e' }}>Save your drafted deck?</h2>
            <div style={{ fontSize: 14, color: '#555', fontWeight: 600 }}>
              Would you like to save your {sortedDeck.length}-card {mySide === 'B' ? 'Birds' : 'Pigs'} Singleton deck to your Collection before leaving?
            </div>
            <button
              type="button"
              className="end-btn"
              style={{ background: '#0284c7', color: '#fff' }}
              data-testid="draft-save-and-leave-btn"
              onClick={() => {
                const mode = confirmSaveOnLeave;
                playUiPopupLeave();
                onSaveDraftDeck();
                setConfirmSaveOnLeave(null);
                if (mode === 'menu') onLeaveAndForget();
                else onBackToMenu();
              }}
            >
              Save &amp; Leave
            </button>
            <button
              type="button"
              className="end-btn"
              style={{ background: '#e2e8f0', color: '#1e293b' }}
              data-testid="draft-leave-without-saving-btn"
              onClick={() => {
                const mode = confirmSaveOnLeave;
                playUiPopupLeave();
                setConfirmSaveOnLeave(null);
                if (mode === 'menu') onLeaveAndForget();
                else onBackToMenu();
              }}
            >
              Leave Without Saving
            </button>
            <button
              type="button"
              className="end-btn"
              style={{ background: 'transparent', color: '#64748b' }}
              data-testid="draft-cancel-leave-btn"
              onClick={() => {
                playUiPopupLeave();
                setConfirmSaveOnLeave(null);
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
