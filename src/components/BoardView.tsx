import { useMemo, useRef, useState } from 'react';
import type { PublicCard, Side, SigilType, TraitKind, WardSpec } from '../game/cards';
import { formatWardBoardBadge, other, type PlayerView, type SigilView, type UnitView } from '../game/engine';
import {
  BirdEggSvg,
  BirdSilhouetteSvg,
  CardBack,
  MiniCard,
  PigSilhouetteSvg,
  SigilSymbolBadge,
  SnoutIcon,
  traitsFromUnit,
} from './CardVisuals';

import type { BoardInspectTarget } from '../utils/cardGlossary';
import { playUiDismiss } from '../utils/audio';
import { useFlipChildren } from '../utils/useFlipChildren';

export interface QuestFlashState {
  id: number;
  text: string;
  costPlayed?: number;
  completed?: boolean;
}

export interface DisplayBoardState {
  me: {
    lanes: (UnitView | null)[];
    sigils: (SigilView | null)[];
    hp: number;
    discard: string[];
  };
  opp: {
    lanes: (UnitView | null)[];
    sigils: (SigilView | null)[];
    hp: number;
    discard: string[];
  };
}

export interface TimerVisual {
  active: boolean;
  pct: number;
  color: string;
  countText: string;
  urgent: boolean;
}

interface BoardViewProps {
  view: PlayerView;
  displayBoard: DisplayBoardState;
  cards: Record<string, PublicCard>;
  side: Side;
  selectedUid: number | null;
  myTurn: boolean;
  animating?: boolean;
  inCombat?: boolean;
  enteringUnits: Set<string>;
  enteringSigils: Set<string>;
  bouncedSigils?: Record<string, number>;
  questFlashes?: Record<string, QuestFlashState>;
  wardFlashes?: Record<string, number>;
  lungingUnits: Record<string, string>;
  boostedStats: Record<string, { atk?: boolean; hp?: boolean }>;
  timerVisual: TimerVisual;
  hiddenOppDrawCount?: number;
  oppHandCardUids?: readonly number[];
  oppHandCards?: readonly { uid: number; key: string; cost: number }[];
  hiddenOppDrawUids?: ReadonlySet<number>;
  handFlipDurationMs?: number;
  disableOppHandFlip?: boolean;
  oppHandResetKey?: string;
  spotlightAnchor?: { kind: 'unit' | 'sigil'; side: Side; laneOrSlot: number } | null;
  elevateControlRow?: boolean;
  replayMode?: boolean;
  discardCounts?: { me: number; opp: number };
  onOppHandClick?: () => void;
  onOppHandCardClick?: (index: number) => void;
  onSlotClick: (owner: 'me' | 'opp', lane: number) => void;
  onBaseClick: (owner: 'me' | 'opp') => void;
  onOpenPile: (owner: 'me' | 'opp', pile: 'discard' | 'deck') => void;
  onSigilSlotClick: (owner: 'me' | 'opp', index: number) => void;
  onBattlefieldCast: () => void;
  onPass: () => void;
  onReactEnter: () => void;
  onReactSkip: () => void;
  onCancelPlay: () => void;
  onBoardPointerDown: (target: BoardInspectTarget) => void;
}

export function BoardView({
  view,
  displayBoard,
  cards,
  side,
  selectedUid,
  myTurn,
  animating = false,
  inCombat = false,
  enteringUnits,
  enteringSigils,
  bouncedSigils,
  questFlashes,
  wardFlashes,
  lungingUnits,
  boostedStats,
  timerVisual,
  hiddenOppDrawCount = 0,
  oppHandCardUids,
  oppHandCards,
  hiddenOppDrawUids,
  handFlipDurationMs = 480,
  disableOppHandFlip = false,
  oppHandResetKey,
  spotlightAnchor = null,
  elevateControlRow = false,
  replayMode = false,
  discardCounts,
  onOppHandClick,
  onOppHandCardClick,
  onSlotClick,
  onBaseClick,
  onOpenPile,
  onSigilSlotClick,
  onBattlefieldCast,
  onPass,
  onReactEnter,
  onReactSkip,
  onCancelPlay,
  onBoardPointerDown,
}: BoardViewProps) {
  const oppSide = other(side);
  const pendingMine = !replayMode && !animating && view.pending && view.pending.mine ? view.pending : null;
  const pendingHas = (key: string) => !!(pendingMine && pendingMine.options.some((o) => o.key === key));
  const pendingOption = (key: string) => (pendingMine ? pendingMine.options.find((o) => o.key === key) : undefined);
  const selectedHand = !replayMode && selectedUid != null ? view.me.hand.find((h) => h.uid === selectedUid) : null;

  const entryMine = view.phase === 'reactEntry' && view.turn === side;
  const canPlaySelected = !replayMode && !!(selectedHand && selectedHand.ok && (myTurn || entryMine));
  const selectedTargets = canPlaySelected && selectedHand?.targets ? selectedHand.targets : null;
  const selectedSigilSlots = canPlaySelected && selectedHand?.sigilSlots ? selectedHand.sigilSlots : null;
  const battlefieldCastGlow = !!(canPlaySelected && selectedHand?.castAnywhere);
  const oppPassed = view.passed[oppSide];
  const canCancelPending = Boolean(pendingMine && pendingMine.ui?.canCancel);
  const [hoveredWard, setHoveredWard] = useState<{ spec: WardSpec; baseCost: number } | null>(null);
  const activeBaseCost = !pendingMine && canPlaySelected && selectedHand ? selectedHand.cost : 0;
  const hoverResourceTotal =
    hoveredWard && hoveredWard.spec.kind === 'resource'
      ? hoveredWard.baseCost + hoveredWard.spec.amount
      : null;
  const hoverPulseBase = Boolean(hoveredWard && hoveredWard.spec.kind === 'baseDmg');
  const disabledPendingWardMap = useMemo(() => {
    const map: Record<string, { badge: string; label: string; spec: WardSpec }> = {};
    if (pendingMine?.ui?.disabledWardTargets) {
      for (const dw of pendingMine.ui.disabledWardTargets) {
        map[dw.key] = { badge: dw.badge, label: dw.label, spec: dw.spec };
      }
    }
    return map;
  }, [pendingMine?.ui?.disabledWardTargets]);

  let passLabel = 'Pass';
  let passClass = '';
  let passDisabled = replayMode || !myTurn;
  let passHandler = onPass;

  const reactAwaitingFirstCard = view.phase === 'react' && !view.reactStarted && myTurn;

  if (replayMode) {
    passLabel =
      view.phase === 'combat'
        ? 'Combat'
        : view.passed[side]
          ? 'Passed'
          : entryMine || (myTurn && oppPassed)
            ? 'Fight!'
            : 'Pass';
    passClass = '';
    passDisabled = true;
    passHandler = onPass;
  } else if (inCombat && !canCancelPending) {
    passLabel = 'Combat';
    passClass = '';
    passDisabled = true;
    passHandler = onPass;
  } else if (canCancelPending) {
    passLabel = 'Cancel';
    passClass = 'cancel';
    passDisabled = false;
    passHandler = onCancelPlay;
  } else if (entryMine) {
    passLabel = 'Fight!';
    passClass = view.reactOk ? 'yellow' : 'green';
    passDisabled = false;
    passHandler = onReactSkip;
  } else if (reactAwaitingFirstCard) {
    passLabel = 'Cancel';
    passClass = 'cancel';
    passDisabled = false;
    passHandler = onReactSkip;
  } else {
    passLabel = myTurn && oppPassed ? 'Fight!' : view.passed[side] ? 'Passed' : 'Pass';
    passClass = !myTurn
      ? ''
      : oppPassed || !view.me.hand.some((h) => h.ok)
        ? 'green'
        : 'yellow';
  }

  const renderSlot = (owner: 'me' | 'opp', lane: number) => {
    const lanesArr = owner === 'me' ? displayBoard.me.lanes : displayBoard.opp.lanes;
    const realSide = owner === 'me' ? side : oppSide;
    const u = lanesArr[lane - 1];
    const hasPendingLane = !!(
      pendingMine &&
      pendingMine.options.some(
        (o) =>
          o.key === `l:${realSide}:${lane}` ||
          (o.kind === 'lane' && o.side === realSide && o.lane === lane) ||
          (owner === 'me' && o.key === `l:${lane}` && (!o.side || o.side === realSide))
      )
    );
    const targetKey = `u:${realSide}:${lane}`;
    const pendOpt = pendingOption(targetKey);
    const disabledWardInfo =
      disabledPendingWardMap[targetKey] ||
      (!pendingMine && canPlaySelected && selectedHand?.disabledWardTargets?.[targetKey]
        ? selectedHand.disabledWardTargets[targetKey]
        : undefined);
    const isTarget =
      pendingHas(targetKey) ||
      hasPendingLane ||
      !!(selectedTargets && selectedTargets.includes(targetKey));
    const wardMeta = !pendingMine && canPlaySelected ? selectedHand?.targetWardMeta?.[targetKey] : undefined;
    const activeWardSpec = isTarget ? pendOpt?.wardSpec || wardMeta?.spec : disabledWardInfo?.spec;
    const wardBadgeLabel = isTarget
      ? pendOpt?.wardBadgeText ||
        wardMeta?.badge ||
        (activeWardSpec ? formatWardBoardBadge(activeWardSpec, side) : undefined) ||
        pendOpt?.wardCostLabel ||
        selectedHand?.targetWardCosts?.[targetKey]
      : disabledWardInfo?.badge;
    const wardTooltipLabel = isTarget
      ? pendOpt?.wardCostLabel || wardMeta?.label || selectedHand?.targetWardCosts?.[targetKey]
      : disabledWardInfo
        ? `Cannot afford Ward (${disabledWardInfo.badge})`
        : undefined;
    const isWardUnaffordable = Boolean(!isTarget && disabledWardInfo);
    const canPlace =
      !isTarget &&
      !isWardUnaffordable &&
      owner === 'me' &&
      canPlaySelected &&
      !!selectedHand?.lanes &&
      selectedHand.lanes.includes(lane);

    const slotKey = `${owner}:${lane}`;
    const wardFlashId = wardFlashes?.[slotKey];
    const enterClass = enteringUnits.has(slotKey) ? 'card-enter-pop' : '';
    const lungeClass = lungingUnits[slotKey] || '';
    const card = u ? cards[u.key] : null;
    const interactive = isTarget || canPlace || !!u;
    const isSpotlight = Boolean(
      spotlightAnchor &&
        spotlightAnchor.kind === 'unit' &&
        spotlightAnchor.side === realSide &&
        spotlightAnchor.laneOrSlot === lane
    );

    return (
      <button
        key={slotKey}
        type="button"
        id={`slot-${owner}-${lane}`}
        data-owner={owner}
        data-lane={lane}
        aria-disabled={isWardUnaffordable || undefined}
        className={`card-slot ${interactive ? 'interactive' : ''} ${isTarget ? 'target-glow-white' : ''} ${isWardUnaffordable ? 'ward-unaffordable' : ''} ${canPlace ? 'highlight-glow' : ''} ${lungeClass ? 'slot-lunging' : ''} ${isSpotlight ? 'is-choice-spotlight' : ''}`.trim()}
        aria-label={
          u && card
            ? `${owner === 'me' ? 'Your' : "Opponent's"} ${card.name} in lane ${lane} (${u.atk} attack, ${u.hp} health)${wardTooltipLabel ? ` — ${wardTooltipLabel}` : ''}`
            : `${owner === 'me' ? 'Your' : "Opponent's"} empty lane ${lane}`
        }
        onMouseEnter={() => {
          if (isTarget && activeWardSpec) {
            setHoveredWard({ spec: activeWardSpec, baseCost: activeBaseCost });
          }
        }}
        onMouseLeave={() => {
          if (hoveredWard) setHoveredWard(null);
        }}
        onFocus={() => {
          if (isTarget && activeWardSpec) {
            setHoveredWard({ spec: activeWardSpec, baseCost: activeBaseCost });
          }
        }}
        onBlur={() => {
          if (hoveredWard) setHoveredWard(null);
        }}
        onClick={() => {
          setHoveredWard(null);
          onSlotClick(owner, lane);
        }}
        onPointerDown={() => {
          if (u && card) {
            onBoardPointerDown({ kind: 'unit', owner, lane });
          }
        }}
      >
        {u && card ? (
          <MiniCard
            card={card}
            atk={u.atk}
            hasAtk={u.hasAtk}
            hp={u.hp}
            noCost
            traits={traitsFromUnit(u, card.traits)}
            wardLabel={u.wardLabel}
            stunned={u.stunned}
            extraClass={`${enterClass} ${lungeClass}`.trim()}
            bounceAtk={!!boostedStats[slotKey]?.atk}
            bounceHp={!!boostedStats[slotKey]?.hp}
            onBoard
          />
        ) : (
          <span className="slot-silhouette" aria-hidden="true">
            {realSide === 'B' ? (
              <BirdSilhouetteSvg className="slot-silhouette-svg" />
            ) : (
              <PigSilhouetteSvg className="slot-silhouette-svg" />
            )}
          </span>
        )}
        {wardBadgeLabel && (
          <span
            className={`ward-tax-tag ${isWardUnaffordable ? 'is-unaffordable' : ''}`.trim()}
            data-testid={`ward-tax-${owner}-${lane}`}
          >
            {wardBadgeLabel}
          </span>
        )}
        {wardFlashId != null && (
          <span
            key={`ward-burst-${wardFlashId}`}
            className="ward-shatter-burst"
            data-testid={`ward-burst-${owner}-${lane}`}
            aria-hidden="true"
          />
        )}
      </button>
    );
  };

  const renderSigilSlot = (owner: 'me' | 'opp', index: number) => {
    const s = (owner === 'me' ? displayBoard.me : displayBoard.opp).sigils[index];
    const card = s ? cards[s.key] : null;
    const sigKey = `${owner}:${index}`;
    const enterClass = enteringSigils.has(sigKey) ? 'sigil-enter-pop' : '';
    const flash = questFlashes?.[sigKey];
    const realSide = owner === 'me' ? side : oppSide;
    const isSigilTarget =
      pendingHas(`s:${realSide}:${index}`) || !!(selectedTargets && selectedTargets.includes(`s:${realSide}:${index}`));
    const canPlaceSigil = !isSigilTarget && owner === 'me' && !s && !!(selectedSigilSlots && selectedSigilSlots.includes(index));
    const liveSigil = owner === 'me' ? view.me.sigils[index] : view.opp.sigils[index];
    const canUseNow = Boolean(
      !replayMode &&
        !animating &&
        !pendingMine &&
        !canPlaySelected &&
        owner === 'me' &&
        s &&
        liveSigil?.canUseNow
    );
    const sigilType: SigilType = s?.sigilType || card?.sigilType || 'countdown';
    const isSigilSpotlight = Boolean(
      spotlightAnchor &&
        spotlightAnchor.kind === 'sigil' &&
        spotlightAnchor.side === realSide &&
        spotlightAnchor.laneOrSlot === index
    );
    return (
      <button
        key={sigKey}
        type="button"
        id={`sigil-${owner}-${index}`}
        className={`sigil-slot sigil-slot-${index} ${isSigilTarget ? 'target-glow-white' : ''} ${canPlaceSigil ? 'highlight-glow' : ''} ${canUseNow ? 'can-use-sigil' : ''} ${isSigilSpotlight ? 'is-choice-spotlight' : ''}`.trim()}
        aria-label={
          s && card
            ? `${owner === 'me' ? 'Your' : "Opponent's"} sigil ${card.name}${
                sigilType === 'quest'
                  ? ' (Quest)'
                  : sigilType === 'charge'
                    ? ` (${s.cd} charges left${canUseNow ? ', tap to Use' : ''})`
                    : ` (${s.cd} rounds left)`
              }`
            : `${owner === 'me' ? 'Your' : "Opponent's"} empty sigil slot ${index + 1}`
        }
        onClick={() => onSigilSlotClick(owner, index)}
        onPointerDown={() => {
          if (s) onBoardPointerDown({ kind: 'sigil', owner, index });
        }}
      >
        {s && card ? (
          <div className={`sigil-icon ${enterClass}`}>
            <span aria-hidden="true">{card.emoji}</span>
            <div
              key={bouncedSigils?.[sigKey] ? `sig-sym-${bouncedSigils[sigKey]}` : 'sig-sym'}
              className={`sigil-board-sym ${bouncedSigils?.[sigKey] ? 'sigil-cd-bounce' : ''}`.trim()}
            >
              <SigilSymbolBadge sigilType={sigilType} value={s.cd} variant="board" />
            </div>
            {canUseNow && (
              <span className="sigil-use-tag" data-testid={`sigil-use-${index}`}>
                Use
              </span>
            )}
          </div>
        ) : (
          <span style={{ fontSize: 18, opacity: 0.45 }} aria-hidden="true">
            ⏳
          </span>
        )}
        {flash && (
          <div
            key={flash.id}
            className={`sigil-quest-flash ${flash.completed ? 'is-complete' : ''}`.trim()}
            data-testid={`quest-flash-${owner}-${index}`}
            aria-hidden="true"
          >
            {flash.costPlayed != null ? (
              <span className="sigil-quest-flash-cellar">
                <span>{flash.costPlayed}</span>
                <BirdEggSvg className="sigil-quest-flash-egg" />
                <span className="sigil-quest-flash-check">✅</span>
              </span>
            ) : (
              <span>
                {flash.text}
                {flash.completed ? ' ✅' : ''}
              </span>
            )}
          </div>
        )}
      </button>
    );
  };

  const oppBaseKey = `b:${oppSide}`;
  const meBaseKey = `b:${side}`;
  const oppBaseGlow = pendingHas(oppBaseKey) || !!(selectedTargets && selectedTargets.includes(oppBaseKey));
  const meBaseGlow = pendingHas(meBaseKey) || !!(selectedTargets && selectedTargets.includes(meBaseKey));
  const oppBaseWardTax = oppBaseGlow
    ? pendingOption(oppBaseKey)?.wardCostLabel || selectedHand?.targetWardCosts?.[oppBaseKey]
    : undefined;

  const oppHandCount = oppHandCardUids ? oppHandCardUids.length : Math.max(0, view.opp.handCount);
  const oppHandOverlaps = oppHandCount >= 5;
  // Overlap progressively when opponent holds 5+ cards so all cards stay comfortably inside the board width
  const oppOverlapPx = oppHandCount <= 4 ? 0 : Math.min(44, 14 + (oppHandCount - 5) * 6.5);

  const oppHandCardsRef = useRef<HTMLDivElement | null>(null);
  const oppAutoNextIdRef = useRef(1);
  const oppAutoIdsRef = useRef<string[]>([]);
  const oppAutoResetRef = useRef<string | undefined>(oppHandResetKey);

  const resolvedResetKey = oppHandResetKey ?? `${view.gameId}:${side}`;
  if (oppAutoResetRef.current !== resolvedResetKey) {
    oppAutoResetRef.current = resolvedResetKey;
    oppAutoIdsRef.current = [];
  }

  let oppCardKeys: string[];
  if (oppHandCardUids) {
    oppCardKeys = oppHandCardUids.map((uid) => `uid-${uid}`);
  } else {
    const cur = oppAutoIdsRef.current;
    if (oppHandCount > cur.length) {
      const added = oppHandCount - cur.length;
      const fresh: string[] = [];
      for (let k = 0; k < added; k++) fresh.push(`opp-${oppAutoNextIdRef.current++}`);
      oppAutoIdsRef.current = [...fresh, ...cur];
    } else if (oppHandCount < cur.length) {
      oppAutoIdsRef.current = cur.slice(0, oppHandCount);
    }
    oppCardKeys = oppAutoIdsRef.current;
  }

  const oppFlipSkipKeys = useMemo(() => {
    const set = new Set<string>();
    if (hiddenOppDrawUids && hiddenOppDrawUids.size > 0) {
      for (const uid of hiddenOppDrawUids) set.add(`uid-${uid}`);
    } else if (hiddenOppDrawCount > 0) {
      for (let k = 0; k < Math.min(hiddenOppDrawCount, oppCardKeys.length); k++) {
        set.add(oppCardKeys[k]);
      }
    }
    return set;
  }, [hiddenOppDrawUids, hiddenOppDrawCount, oppCardKeys]);

  const oppFlipDepsKey = oppCardKeys.join(',');
  useFlipChildren(oppHandCardsRef, {
    depsKey: oppFlipDepsKey,
    durationMs: handFlipDurationMs,
    skipKeys: oppFlipSkipKeys,
    disabled: disableOppHandFlip,
    resetKey: resolvedResetKey,
  });

  return (
    <div id="board-container">
      {/* Opponent Hand Row: replaces old cyan box & hand jut-out; newest drawn cards enter on the left */}
      {(() => {
        const showFaceUpOppHand = Boolean(replayMode && oppHandCards);
        return (
          <div
            id="opp-hand-row"
            data-testid="opp-hand-row"
            className={`opp-hand-row ${showFaceUpOppHand ? 'is-faceup-hand' : ''} ${oppHandOverlaps ? 'is-overlapping' : ''}`.trim()}
            role={showFaceUpOppHand ? undefined : 'button'}
            tabIndex={showFaceUpOppHand ? undefined : 0}
            aria-label={
              replayMode
                ? `${view.opp.name}'s hand: ${oppHandCount} ${oppHandCount === 1 ? 'card' : 'cards'}`
                : `Opponent's hand: ${oppHandCount} ${oppHandCount === 1 ? 'card' : 'cards'}. Tap for deck details.`
            }
            title={`${view.opp.name} has ${oppHandCount} ${oppHandCount === 1 ? 'card' : 'cards'} in hand`}
            style={
              showFaceUpOppHand
                ? ({ ['--hand-count' as string]: String(Math.max(1, oppHandCount)) } as React.CSSProperties)
                : undefined
            }
            onClick={() => (onOppHandClick ? onOppHandClick() : onOpenPile('opp', 'deck'))}
            onKeyDown={
              showFaceUpOppHand
                ? undefined
                : (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (onOppHandClick) onOppHandClick();
                      else onOpenPile('opp', 'deck');
                    }
                  }
            }
          >
            {oppHandCount > 0 ? (
              <div
                ref={oppHandCardsRef}
                className="opp-hand-cards"
                data-testid="opp-hand-count"
                data-count={oppHandCount}
              >
                {oppCardKeys.map((cardKey, idx) => {
                  const cardUid = oppHandCardUids ? oppHandCardUids[idx] : undefined;
                  const faceUpItem = showFaceUpOppHand && oppHandCards ? oppHandCards[idx] : undefined;
                  const faceUpCard = faceUpItem ? cards[faceUpItem.key] : undefined;
                  const isHiddenDraw =
                    cardUid != null && hiddenOppDrawUids
                      ? hiddenOppDrawUids.has(cardUid)
                      : idx < hiddenOppDrawCount;

                  if (showFaceUpOppHand && faceUpItem && faceUpCard) {
                    return (
                      <button
                        key={cardKey}
                        type="button"
                        id={`opp-hand-card-${idx}`}
                        data-flip-key={cardKey}
                        data-opp-card-uid={cardUid != null ? String(cardUid) : undefined}
                        className={`opp-hand-card is-faceup ${isHiddenDraw ? 'drawing-hidden' : ''}`.trim()}
                        aria-label={`Inspect ${view.opp.name}'s ${faceUpCard.name} (cost ${faceUpItem.cost})`}
                        style={{ zIndex: oppHandCount - idx }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onOppHandCardClick) onOppHandCardClick(idx);
                          else if (onOppHandClick) onOppHandClick();
                        }}
                      >
                        <MiniCard card={faceUpCard} cost={faceUpItem.cost} />
                      </button>
                    );
                  }

                  return (
                    <div
                      key={cardKey}
                      id={`opp-hand-card-${idx}`}
                      data-flip-key={cardKey}
                      data-opp-card-uid={cardUid != null ? String(cardUid) : undefined}
                      className={`opp-hand-card ${isHiddenDraw ? 'drawing-hidden' : ''}`.trim()}
                      style={
                        idx > 0 && oppOverlapPx > 0
                          ? { marginLeft: `-${oppOverlapPx}px`, zIndex: idx + 1 }
                          : { zIndex: idx + 1 }
                      }
                    >
                      <CardBack side={oppSide} />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="opp-hand-empty" data-testid="opp-hand-count" data-count={0}>
                No cards in hand
              </div>
            )}
          </div>
        );
      })()}

      {/* Opponent Zone (Top): Col 1 = Deck (row 1) + Discard (row 2), Col 2-3 = Structure, Col 4 = Sigils */}
      <section
        className={`player-zone opp-zone ${oppSide === 'B' ? 'zone-tan' : 'zone-green'}`}
        aria-label="Opponent board area"
      >
        <div className="zone-grid">
          <button
            type="button"
            id="opp-deck-slot"
            data-testid="opp-deck"
            className="deck-slot"
            aria-label={`Opponent's deck (${view.opp.deck} cards in deck, ${view.opp.handCount} in hand)`}
            onClick={() => onOpenPile('opp', 'deck')}
          >
            <CardBack side={oppSide} label="Deck" />
            <span className="pile-count-badge">{view.opp.deck}</span>
          </button>

          {(() => {
            const oppDiscard = displayBoard.opp.discard ?? view.opp.discard;
            const oppDiscardCount = discardCounts?.opp ?? oppDiscard.length;
            const oppTopKey = oppDiscard.length > 0 ? oppDiscard[oppDiscard.length - 1] : null;
            const oppTopCard = oppTopKey ? cards[oppTopKey] : null;
            return (
              <button
                type="button"
                id="opp-discard-slot"
                data-testid="opp-discard"
                className={`discard-slot ${oppTopCard ? 'has-card' : ''}`.trim()}
                aria-label={`Opponent's discard pile (${oppDiscardCount} cards, ${view.opp.handCount} in hand)`}
                onClick={() => onOpenPile('opp', 'discard')}
              >
                {oppTopCard ? (
                  <div
                    className="discard-top-card"
                    data-testid="opp-discard-top"
                    data-card-key={oppTopKey ?? undefined}
                  >
                    <MiniCard card={oppTopCard} noCost />
                  </div>
                ) : (
                  <span className="discard-empty-ghost" aria-hidden="true">🗑️</span>
                )}
                <span className="discard-corner-badge" data-testid="opp-discard-badge">
                  <span className="discard-corner-trash" aria-hidden="true">🗑️</span>
                  <span className="discard-corner-word">Discard</span>
                  <span className="discard-corner-count">{oppDiscardCount}</span>
                </span>
              </button>
            );
          })()}

          <button
            type="button"
            id="opp-struct"
            className={`structure-card ${oppBaseGlow ? 'target-glow-white targetable' : ''}`}
            aria-label={`${view.opp.name}'s ${oppSide === 'B' ? 'Nest' : 'Castle'}: ${displayBoard.opp.hp} HP${oppBaseWardTax ? ` — ${oppBaseWardTax}` : ''}`}
            onClick={() => onBaseClick('opp')}
          >
            <div className="structure-icon" aria-hidden="true">
              {oppSide === 'B' ? '🪹' : '🏰'}
            </div>
            <div className="structure-text">
              <span className="hp-box">{displayBoard.opp.hp}</span>
              {view.strikes.opp > 0 && (
                <span className="strike-badge">
                  ⚠ {view.strikes.opp}/{view.strikes.max}
                </span>
              )}
            </div>
            {oppBaseWardTax && (
              <span className="ward-tax-tag is-base" data-testid="ward-tax-opp-base">
                {oppBaseWardTax}
              </span>
            )}
          </button>

          <div className="sigil-stack">
            {renderSigilSlot('opp', 0)}
            {renderSigilSlot('opp', 1)}
          </div>
        </div>
      </section>

      {/* 4-Lane Battle Grid: Birds view lanes 1->4 left-to-right; Pigs view 4->1 left-to-right so combat runs right-to-left */}
      {(() => {
        const laneOrder = side === 'P' ? [4, 3, 2, 1] : [1, 2, 3, 4];
        return (
          <div
            id="lanes-grid"
            className={battlefieldCastGlow ? 'battlefield-cast-glow' : undefined}
            aria-label="Battle lanes"
            onClick={(e) => {
              if (battlefieldCastGlow && e.target === e.currentTarget) onBattlefieldCast();
            }}
          >
            {laneOrder.map((l) => renderSlot('opp', l))}
            {laneOrder.map((l) => renderSlot('me', l))}
          </div>
        );
      })()}

      {/* Dedicated Control Row between Lanes and Player Area (ZERO element obstruction!) */}
      <div
        id="control-row"
        data-testid="control-row"
        className={elevateControlRow ? 'is-choice-elevated' : undefined}
        aria-label="Turn controls and resource counters"
      >
        <div
          className={`resource-counter ${side === 'B' ? 'egg' : 'snout'} ${hoverResourceTotal != null ? 'ward-cost-preview' : ''}`.trim()}
          data-testid="me-resource-counter"
          aria-label={`Your ${side === 'B' ? 'eggs' : 'snouts'}: ${view.eggs} of ${view.maxEggs}${hoverResourceTotal != null ? `, preview cost ${hoverResourceTotal}` : ''}`}
        >
          {side === 'B' ? (
            <span aria-hidden="true">🥚</span>
          ) : (
            <SnoutIcon className="hud-snout-svg" />
          )}
          <span>{view.eggs}</span>
          {hoverResourceTotal != null && (
            <span className="ward-resource-preview-pill" data-testid="ward-resource-preview">
              -{hoverResourceTotal}
            </span>
          )}
        </div>

        <div className="control-pass-group">
          <button
            type="button"
            id="pass-btn"
            className={`${passClass} ${timerVisual.active ? 'timed' : ''} ${timerVisual.urgent ? 'urgent' : ''}`.trim()}
            disabled={passDisabled || animating}
            onClick={() => {
              if (passDisabled || animating) return;
              playUiDismiss();
              passHandler();
            }}
          >
            <span
              className="pb-fill"
              style={{
                width: `${timerVisual.pct.toFixed(1)}%`,
                backgroundColor: timerVisual.color,
              }}
            />
            <span className="pb-label">{passLabel}</span>
            {timerVisual.countText ? <span className="pb-count">{timerVisual.countText}</span> : null}
          </button>

          {!replayMode && !inCombat && entryMine && view.reactOk && (
            <button
              type="button"
              id="skip-btn"
              className="react"
              disabled={animating}
              onClick={() => {
                if (animating) return;
                playUiDismiss();
                onReactEnter();
              }}
            >
              React
            </button>
          )}
        </div>

        {/* Dedicated extra space for opponent passed status */}
        <div className="opp-passed-space" data-testid="opp-passed-space" aria-live="polite">
          <span
            className={`opp-passed-indicator ${oppPassed ? 'is-visible' : ''}`.trim()}
            data-testid="opp-passed-badge"
            aria-hidden={!oppPassed}
          >
            ✋ Passed
          </span>
        </div>

        <div
          className={`resource-counter ${oppSide === 'B' ? 'egg' : 'snout'}`}
          data-testid="opp-resource-counter"
          aria-label={`Opponent's ${oppSide === 'B' ? 'eggs' : 'snouts'}: ${view.opp.eggs}`}
        >
          {oppSide === 'B' ? (
            <span aria-hidden="true">🥚</span>
          ) : (
            <SnoutIcon className="hud-snout-svg" />
          )}
          <span>{view.opp.eggs}</span>
        </div>
      </div>

      {/* Player Zone (Bottom): Col 1 = Sigils, Col 2-3 = Structure, Col 4 = Discard (row 1) + Deck (row 2) */}
      <section
        className={`player-zone me-zone ${side === 'B' ? 'zone-tan' : 'zone-green'} ${!replayMode && myTurn ? 'myturn' : ''}`.trim()}
        aria-label="Your board area"
      >
        <div className="zone-grid">
          <div className="sigil-stack">
            {renderSigilSlot('me', 0)}
            {renderSigilSlot('me', 1)}
          </div>

          <button
            type="button"
            id="me-struct"
            className={`structure-card ${meBaseGlow ? 'target-glow-white targetable' : ''} ${hoverPulseBase ? 'ward-hp-pulse' : ''}`.trim()}
            aria-label={`Your ${side === 'B' ? 'Nest' : 'Castle'}: ${displayBoard.me.hp} HP`}
            onClick={() => onBaseClick('me')}
          >
            <div className="structure-icon" aria-hidden="true">
              {side === 'B' ? '🪹' : '🏰'}
            </div>
            <div className="structure-text">
              <span className={`hp-box ${hoverPulseBase ? 'ward-hp-pulse' : ''}`.trim()}>
                {displayBoard.me.hp}
              </span>
              {view.strikes.me > 0 && (
                <span className="strike-badge">
                  ⚠ {view.strikes.me}/{view.strikes.max}
                </span>
              )}
            </div>
          </button>

          {(() => {
            const meDiscard = displayBoard.me.discard ?? view.me.discard;
            const meDiscardCount = discardCounts?.me ?? meDiscard.length;
            const meTopKey = meDiscard.length > 0 ? meDiscard[meDiscard.length - 1] : null;
            const meTopCard = meTopKey ? cards[meTopKey] : null;
            return (
              <button
                type="button"
                id="me-discard-slot"
                data-testid="me-discard"
                className={`discard-slot ${meTopCard ? 'has-card' : ''}`.trim()}
                aria-label={`Your discard pile (${meDiscardCount} cards, ${view.me.hand.length} in hand)`}
                onClick={() => onOpenPile('me', 'discard')}
              >
                {meTopCard ? (
                  <div
                    className="discard-top-card"
                    data-testid="me-discard-top"
                    data-card-key={meTopKey ?? undefined}
                  >
                    <MiniCard card={meTopCard} noCost />
                  </div>
                ) : (
                  <span className="discard-empty-ghost" aria-hidden="true">🗑️</span>
                )}
                <span className="discard-corner-badge" data-testid="me-discard-badge">
                  <span className="discard-corner-trash" aria-hidden="true">🗑️</span>
                  <span className="discard-corner-word">Discard</span>
                  <span className="discard-corner-count">{meDiscardCount}</span>
                </span>
              </button>
            );
          })()}

          <button
            type="button"
            id="me-deck-slot"
            data-testid="me-deck"
            className="deck-slot"
            aria-label={`Your deck (${view.me.deck} cards in deck, ${view.me.hand.length} in hand)`}
            onClick={() => onOpenPile('me', 'deck')}
          >
            <CardBack side={side} label="Deck" />
            <span className="pile-count-badge">{view.me.deck}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
