import { useEffect, useMemo, useRef, useState } from 'react';
import { type Side } from '../game/cards';
import { getActivePublicCards } from '../data/v4PreviewOverrides';
import { DRAFT_TARGET_WINS_OPTIONS, type DraftTargetWins } from '../game/draft';
import {
  getDeckFormat,
  getStarterSavedDecks,
  validateDeckList,
  type SavedDeck,
} from '../game/deckUtils';
import {
  playUiError,
  playUiPopupEnter,
  playUiPopupLeave,
  playUiScreenIn,
  playUiScreenOut,
  playUiTabSelect,
} from '../utils/audio';
import {
  PRE_RELEASE_NAME,
  PRE_RELEASE_ON_LABEL,
  PRE_RELEASE_TRY_LABEL,
  getHideV4ChangelogAuto,
  getPreReleaseUpdates,
  setPreReleaseUpdates,
  subscribePreReleaseUpdates,
} from '../utils/preRelease';
import { BirdSilhouetteSvg, CardBack, PigSilhouetteSvg } from './CardVisuals';
import { AudioIconButton } from './AudioControlsModal';
import { ReloadedButton } from './ReloadedButton';
import { V4Badge } from './V4Badge';
import { V4ChangesModal } from './V4ChangesModal';

export type SideChoice = Side | 'any';
export type PlayMode = 'standard' | 'singleton' | 'draft';
export type BotDifficulty = 'easy' | 'medium' | 'hard';
export type MenuView = 'home' | 'pve' | 'pvp';

export interface RejoinInfo {
  code: string;
  mode?: PlayMode;
  targetWins?: DraftTargetWins;
  bot?: boolean;
}

export const EXTERNAL_LINKS = {
  instructions:
    'https://docs.google.com/document/d/1w9qy1zcVQC8c5vsp6L30MHrtdM5R-U54LP36HcaGOIc/edit?usp=sharing',
  database:
    'https://docs.google.com/spreadsheets/d/1Sz9hPBMB0AE7jGby9K87Q6e3IQEOcNkQpc0pBueaPkE/edit?usp=sharing',
  allFiles:
    'https://drive.google.com/drive/folders/1vjt0DDaUenkifcKvR93c1TObe1SRQo20?usp=drive_link',
} as const;

function MegaphoneSvg() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 11v2a1 1 0 0 0 1 1h2l6 4V6l-6 4H4a1 1 0 0 0-1 1z" />
      <path d="M12 6l7-3v18l-7-3" />
      <path d="M6 14l1.5 5a1.2 1.2 0 0 0 2.3-.7L8.5 14" />
    </svg>
  );
}

function AnnouncementsModal({
  onClose,
  onOpenV4Changes,
}: {
  onClose: () => void;
  onOpenV4Changes: () => void;
}) {
  const [preReleaseOn, setPreReleaseOn] = useState<boolean>(() => getPreReleaseUpdates());
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleClose = () => {
    playUiPopupLeave();
    onClose();
  };

  const handleCancelConfirm = () => {
    playUiPopupLeave();
    setConfirmOpen(false);
  };

  const handleConfirmEnable = () => {
    setPreReleaseUpdates(true);
    playUiTabSelect();
    setConfirmOpen(false);
    if (!getHideV4ChangelogAuto()) {
      onOpenV4Changes();
    }
  };

  const handlePreReleaseClick = () => {
    if (preReleaseOn) {
      setPreReleaseUpdates(false);
      playUiTabSelect();
      return;
    }
    playUiPopupEnter();
    setConfirmOpen(true);
  };

  useEffect(() => {
    playUiPopupEnter();
    return subscribePreReleaseUpdates(setPreReleaseOn);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (confirmOpen) {
        playUiPopupLeave();
        setConfirmOpen(false);
        return;
      }
      playUiPopupLeave();
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmOpen, onClose]);

  return (
    <>
      <div
        className="modal-backdrop audio-modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label="Announcements"
        data-testid="announcements-modal"
        onClick={handleClose}
      >
        <div className="match-menu-box announcements-modal-box" onClick={(e) => e.stopPropagation()}>
          <div className="match-menu-head">
            <h2>Announcements</h2>
            <button
              type="button"
              className="match-menu-close"
              aria-label="Close announcements"
              onClick={handleClose}
            >
              ✕
            </button>
          </div>

          <div className="announcements-empty-body" data-testid="announcements-body">
            No news!
          </div>

          <div className="announcements-actions">
            <button
              type="button"
              className={`match-menu-btn announcements-prerelease-btn ${
                preReleaseOn ? 'is-prerelease-on' : 'is-secondary'
              }`}
              data-testid="btn-pre-release-updates"
              aria-pressed={preReleaseOn}
              title={preReleaseOn ? `Click to turn off ${PRE_RELEASE_NAME}` : PRE_RELEASE_TRY_LABEL}
              onClick={handlePreReleaseClick}
            >
              {preReleaseOn ? PRE_RELEASE_ON_LABEL : PRE_RELEASE_TRY_LABEL}
            </button>

            <button
              type="button"
              className="match-menu-btn is-secondary announcements-view-changes-btn"
              data-testid="btn-view-v4-changes"
              onClick={onOpenV4Changes}
            >
              View V4 Changes
            </button>

            <a
              href={EXTERNAL_LINKS.allFiles}
              target="_blank"
              rel="noopener noreferrer"
              className="match-menu-btn is-primary announcements-files-btn"
              data-testid="btn-all-ab-bp-files"
            >
              All AB&amp;BP files
            </a>
          </div>
        </div>
      </div>

      {confirmOpen && (
        <div
          className="modal-backdrop audio-modal-backdrop prerelease-confirm-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={PRE_RELEASE_NAME}
          data-testid="prerelease-confirm-modal"
          onClick={handleCancelConfirm}
        >
          <div className="match-menu-box" onClick={(e) => e.stopPropagation()}>
            <div className="match-menu-head">
              <h2>{PRE_RELEASE_NAME}</h2>
              <button
                type="button"
                className="match-menu-close"
                aria-label="Close pre-release notice"
                onClick={handleCancelConfirm}
              >
                ✕
              </button>
            </div>

            <div className="match-menu-confirm">
              <p className="match-menu-confirm-copy">
                Enabling {PRE_RELEASE_NAME} unlocks upcoming balance patches, expansions, and new features.
              </p>
              <p className="match-menu-confirm-copy">
                You can only play in multiplayer with players who also have this turned on.
              </p>
              <div className="announcements-confirm-actions">
                <button
                  type="button"
                  className="match-menu-btn is-primary"
                  data-testid="btn-confirm-prerelease"
                  onClick={handleConfirmEnable}
                >
                  Turn On
                </button>
                <button
                  type="button"
                  className="match-menu-btn is-secondary"
                  data-testid="btn-cancel-prerelease"
                  onClick={handleCancelConfirm}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

interface MainMenuProps {
  view?: MenuView;
  onViewChange?: (v: MenuView) => void;
  name: string;
  onNameChange: (v: string) => void;
  playMode: PlayMode;
  onSelectPlayMode: (m: PlayMode) => void;
  botDifficulty: BotDifficulty;
  onSelectBotDifficulty: (d: BotDifficulty) => void;
  draftTargetWins: DraftTargetWins;
  onSelectDraftTargetWins: (tw: DraftTargetWins) => void;
  sideChoice: SideChoice;
  equippedDeckIds: { B: string; P: string };
  equippedSingletonDeckIds: { B: string | null; P: string | null };
  userDecks: SavedDeck[];
  onSelectSideChoice: (choice: SideChoice) => void;
  roomCodeInput: string;
  onRoomCodeChange: (v: string) => void;
  searching: boolean;
  status: string;
  rejoinInfo: RejoinInfo | null;
  shrunk?: boolean;
  onOpenCollection: () => void;
  onOpenHpTracker: () => void;
  onOpenCardDesigner: () => void;
  onOpenPackSimulator: () => void;
  onOpenLoadReplay: () => void;
  onOpenTutorial: (level?: number) => void;
  onQuickMatch: () => void;
  onPlayBot: () => void;
  onCreatePrivate: (noTimer: boolean) => void;
  onJoinPrivate: () => void;
  onRejoin: () => void;
  onCancelSearch: () => void;
  onOpenAudio: () => void;
  onNotify?: (msg: string) => void;
}

const STARTER_DECKS = getStarterSavedDecks();

export function MainMenu({
  view,
  onViewChange,
  name,
  onNameChange,
  playMode,
  onSelectPlayMode,
  botDifficulty,
  onSelectBotDifficulty,
  draftTargetWins,
  onSelectDraftTargetWins,
  sideChoice,
  equippedDeckIds,
  equippedSingletonDeckIds,
  userDecks,
  onSelectSideChoice,
  roomCodeInput,
  onRoomCodeChange,
  searching,
  status,
  rejoinInfo,
  shrunk = false,
  onOpenCollection,
  onOpenHpTracker,
  onOpenCardDesigner,
  onOpenPackSimulator,
  onOpenLoadReplay,
  onOpenTutorial,
  onQuickMatch,
  onPlayBot,
  onCreatePrivate,
  onJoinPrivate,
  onRejoin,
  onCancelSearch,
  onOpenAudio,
  onNotify,
}: MainMenuProps) {
  const [internalView, setInternalView] = useState<MenuView>('home');
  const menuView = view ?? internalView;
  const setMenuView = (next: MenuView) => {
    if (next !== menuView) {
      if (next === 'home') playUiScreenOut();
      else playUiScreenIn();
    }
    if (onViewChange) onViewChange(next);
    else setInternalView(next);
  };
  const [showLevels, setShowLevels] = useState(false);
  const [announcementsOpen, setAnnouncementsOpen] = useState(false);
  const [v4ChangesOpen, setV4ChangesOpen] = useState(false);
  const [isV4Preview, setIsV4Preview] = useState<boolean>(() => getPreReleaseUpdates());
  useEffect(() => subscribePreReleaseUpdates(setIsV4Preview), []);
  const activeCards = useMemo(() => getActivePublicCards(isV4Preview), [isV4Preview]);
  const [nameError, setNameError] = useState(false);
  const [privateNoTimer, setPrivateNoTimer] = useState(false);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const trimmedName = name.trim();
  const hasValidName = trimmedName.length > 0 && trimmedName.length <= 16;

  const guardPvpAction = (action: () => void, willFailValidation = false) => {
    if (!hasValidName) {
      setNameError(true);
      nameInputRef.current?.focus();
      action();
      return;
    }
    if (!willFailValidation) {
      playUiTabSelect();
    }
    setNameError(false);
    action();
  };

  const playableNormalDecks = [
    ...STARTER_DECKS.filter(
      (d) => validateDeckList(d.side, d.list, activeCards, 'normal', { isV4Preview }).valid
    ),
    ...userDecks.filter(
      (d) =>
        getDeckFormat(d) === 'normal' &&
        validateDeckList(d.side, d.list, activeCards, 'normal', { isV4Preview }).valid
    ),
  ];

  const playableSingletonDecks = userDecks.filter(
    (d) =>
      getDeckFormat(d) === 'singleton' &&
      validateDeckList(d.side, d.list, activeCards, 'singleton', { isV4Preview }).valid
  );

  const birdDeck =
    playableNormalDecks.find((d) => d.side === 'B' && d.id === equippedDeckIds.B) ||
    STARTER_DECKS.find((d) => d.side === 'B')!;
  const pigDeck =
    playableNormalDecks.find((d) => d.side === 'P' && d.id === equippedDeckIds.P) ||
    STARTER_DECKS.find((d) => d.side === 'P')!;

  const birdSingletonDeck =
    (equippedSingletonDeckIds.B
      ? playableSingletonDecks.find((d) => d.side === 'B' && d.id === equippedSingletonDeckIds.B)
      : null) ||
    playableSingletonDecks.find((d) => d.side === 'B') ||
    null;
  const pigSingletonDeck =
    (equippedSingletonDeckIds.P
      ? playableSingletonDecks.find((d) => d.side === 'P' && d.id === equippedSingletonDeckIds.P)
      : null) ||
    playableSingletonDecks.find((d) => d.side === 'P') ||
    null;

  const isDraft = playMode === 'draft';
  const isSingleton = playMode === 'singleton';

  const rejoinLabel = rejoinInfo
    ? rejoinInfo.mode === 'draft'
      ? `Rejoin Draft (First to ${rejoinInfo.targetWins || 3}) · ${rejoinInfo.code}`
      : rejoinInfo.mode === 'singleton'
        ? `Rejoin Singleton · ${rejoinInfo.code}`
        : `Rejoin Match · ${rejoinInfo.code}`
    : '';

  const renderModeAndSideSelectors = (context: 'pve' | 'pvp') => {
    const activeMode: PlayMode = context === 'pve' && playMode === 'singleton' ? 'standard' : playMode;
    const activeIsDraft = activeMode === 'draft';
    const activeIsSingleton = activeMode === 'singleton';
    const deckOptions: {
      choice: SideChoice;
      side: SideChoice;
      label: string;
      testId: string;
      missing?: boolean;
    }[] = activeIsSingleton
      ? [
          {
            choice: 'B',
            side: 'B',
            label: birdSingletonDeck ? birdSingletonDeck.name : 'No Singleton Deck',
            testId: 'deck-choice-bird',
            missing: !birdSingletonDeck,
          },
          {
            choice: 'P',
            side: 'P',
            label: pigSingletonDeck ? pigSingletonDeck.name : 'No Singleton Deck',
            testId: 'deck-choice-pig',
            missing: !pigSingletonDeck,
          },
          {
            choice: 'any',
            side: 'any',
            label: 'Random',
            testId: 'deck-choice-random',
            missing: !birdSingletonDeck || !pigSingletonDeck,
          },
        ]
      : [
          { choice: 'B', side: 'B', label: birdDeck.name, testId: 'deck-choice-bird' },
          { choice: 'P', side: 'P', label: pigDeck.name, testId: 'deck-choice-pig' },
          { choice: 'any', side: 'any', label: 'Random', testId: 'deck-choice-random' },
        ];

    return (
      <>
        <div className="menu-section">
          <div className="menu-section-label">Game Mode</div>
          <div className="seg mode-seg" role="group" aria-label="Game mode" data-testid={`${context}-mode-toggle`}>
            <button
              type="button"
              className={activeMode === 'standard' ? 'on' : ''}
              disabled={searching}
              aria-pressed={activeMode === 'standard'}
              data-testid={`${context}-mode-standard`}
              onClick={() => {
                playUiTabSelect();
                onSelectPlayMode('standard');
              }}
            >
              Standard
            </button>
            <button
              type="button"
              className={activeIsSingleton ? 'on' : ''}
              disabled={searching}
              aria-pressed={activeIsSingleton}
              data-testid={`${context}-mode-singleton`}
              onClick={() => {
                if (context === 'pve') {
                  playUiError();
                  onNotify?.('Coming soon!');
                  return;
                }
                playUiTabSelect();
                onSelectPlayMode('singleton');
              }}
            >
              Singleton
            </button>
            <button
              type="button"
              className={activeIsDraft ? 'on' : ''}
              disabled={searching}
              aria-pressed={activeIsDraft}
              data-testid={`${context}-mode-draft`}
              onClick={() => {
                playUiTabSelect();
                onSelectPlayMode('draft');
              }}
            >
              Draft
            </button>
          </div>
        </div>

        {context === 'pve' && !activeIsDraft && (
          <div className="menu-section">
            <div className="menu-section-label">Difficulty</div>
            <div
              className="seg difficulty-seg"
              role="group"
              aria-label="Bot difficulty"
              data-testid="pve-difficulty-toggle"
            >
              <button
                type="button"
                className={botDifficulty === 'easy' ? 'on' : ''}
                aria-pressed={botDifficulty === 'easy'}
                data-testid="pve-difficulty-easy"
                onClick={() => {
                  playUiTabSelect();
                  onSelectBotDifficulty('easy');
                }}
              >
                Easy
              </button>
              <button
                type="button"
                className={botDifficulty === 'medium' ? 'on' : ''}
                aria-pressed={botDifficulty === 'medium'}
                data-testid="pve-difficulty-medium"
                onClick={() => {
                  playUiError();
                  onNotify?.('Coming soon!');
                }}
              >
                Medium
              </button>
              <button
                type="button"
                className={botDifficulty === 'hard' ? 'on' : ''}
                aria-pressed={botDifficulty === 'hard'}
                data-testid="pve-difficulty-hard"
                onClick={() => {
                  playUiError();
                  onNotify?.('Coming soon!');
                }}
              >
                Hard
              </button>
            </div>
          </div>
        )}

        {activeIsDraft && (
          <div className="menu-section">
            <div className="menu-section-label">First to</div>
            <div
              className="seg format-seg"
              role="group"
              aria-label="First to"
              data-testid={`${context}-draft-format`}
            >
              {DRAFT_TARGET_WINS_OPTIONS.map((tw) => (
                <button
                  key={tw}
                  type="button"
                  className={draftTargetWins === tw ? 'on' : ''}
                  disabled={searching}
                  aria-pressed={draftTargetWins === tw}
                  aria-label={`First to ${tw}`}
                  data-testid={`${context}-draft-ft${tw}`}
                  onClick={() => {
                    playUiTabSelect();
                    onSelectDraftTargetWins(tw);
                  }}
                >
                  {tw}
                </button>
              ))}
            </div>
          </div>
        )}

      <div className="menu-section">
        <div className="menu-section-label">{activeIsDraft ? 'Choose Side' : 'Choose Side & Deck'}</div>
        {activeIsDraft ? (
          <>
            <div className="seg side-seg" role="group" aria-label="Choose side" data-testid={`${context}-side-row`}>
              <button
                type="button"
                className={sideChoice === 'B' ? 'on side-b-on' : ''}
                disabled={searching}
                aria-pressed={sideChoice === 'B'}
                data-testid="side-choice-bird"
                onClick={() => {
                  playUiTabSelect();
                  onSelectSideChoice('B');
                }}
              >
                <span className="seg-icon-inline">
                  <BirdSilhouetteSvg className="seg-sil-svg" />
                  Birds
                </span>
              </button>
              <button
                type="button"
                className={sideChoice === 'P' ? 'on side-p-on' : ''}
                disabled={searching}
                aria-pressed={sideChoice === 'P'}
                data-testid="side-choice-pig"
                onClick={() => {
                  playUiTabSelect();
                  onSelectSideChoice('P');
                }}
              >
                <span className="seg-icon-inline">
                  <PigSilhouetteSvg className="seg-sil-svg" />
                  Pigs
                </span>
              </button>
              <button
                type="button"
                className={sideChoice === 'any' ? 'on' : ''}
                disabled={searching}
                aria-pressed={sideChoice === 'any'}
                data-testid="side-choice-random"
                onClick={() => {
                  playUiTabSelect();
                  onSelectSideChoice('any');
                }}
              >
                🎲 Random
              </button>
            </div>
            <div className="menu-draft-hint">
              25-card Singleton Evolution Draft · Upgrade between games
            </div>
          </>
        ) : (
          <>
            <div className="menu-deck-row" role="group" aria-label="Choose deck" data-testid="deck-row">
              {deckOptions.map((opt) => {
                const isSelected = sideChoice === opt.choice;
                return (
                  <button
                    key={opt.choice}
                    type="button"
                    className={`menu-deck-cardback-btn ${isSelected ? 'is-selected' : ''} ${opt.missing ? 'is-missing' : ''}`}
                    data-testid={opt.testId}
                    disabled={searching}
                    aria-pressed={isSelected}
                    aria-label={`${opt.label}${isSelected ? ' (selected)' : ''}`}
                    title={opt.label}
                    onClick={() => {
                      playUiTabSelect();
                      onSelectSideChoice(opt.choice);
                    }}
                  >
                    <CardBack side={opt.side} label={opt.label} />
                  </button>
                );
              })}
            </div>
            {activeIsSingleton && (
              <div className="menu-draft-hint">
                29–30 cards · max 1 copy of each card
              </div>
            )}
          </>
        )}
      </div>

      <button
        type="button"
        className="menu-btn menu-sub-collection-btn"
        data-testid={`btn-${context}-collection`}
        disabled={searching}
        onClick={onOpenCollection}
      >
        📚 Collection
      </button>
    </>
    );
  };

  return (
    <main
      id="main-menu"
      className={`${shrunk ? 'menu-shrunk' : ''} menu-view-${menuView}`}
      aria-hidden={shrunk}
    >
      {menuView !== 'home' && (
        <AudioIconButton onClick={onOpenAudio} className="menu-audio-btn" testId="btn-menu-audio" />
      )}

      {menuView === 'home' && (
        <div className="menu-home-shell">
          <div className="menu-top-bar">
            <div className="relative flex shrink-0 flex-col items-center">
              <button
                type="button"
                className="audio-icon-btn menu-announcements-btn"
                data-testid="btn-menu-announcements"
                aria-label="Announcements"
                title="Announcements"
                onClick={() => setAnnouncementsOpen(true)}
              >
                <MegaphoneSvg />
              </button>
              {isV4Preview && (
                <div className="pointer-events-none absolute bottom-0 left-1/2 z-10 -translate-x-1/2 translate-y-1/2">
                  <V4Badge active={isV4Preview} />
                </div>
              )}
            </div>

            <div className="menu-rejoin-slot">
              {rejoinInfo && !searching && (
                <button
                  type="button"
                  className="menu-rejoin-banner"
                  data-testid="btn-rejoin-banner"
                  onClick={onRejoin}
                >
                  <span className="rejoin-dot" aria-hidden="true" />
                  <span className="rejoin-text">{rejoinLabel}</span>
                  <span className="rejoin-chevron" aria-hidden="true">›</span>
                </button>
              )}
            </div>

            <AudioIconButton onClick={onOpenAudio} className="menu-audio-btn" testId="btn-menu-audio" />
          </div>

          <div className="menu-home-center">
            <h1 className="menu-logo-heading">
              <img
                src="/assets/aistudio/AB_BP_logo_6c673b7e.png"
                alt="Angry Birds & Bad Piggies"
                className="menu-logo"
              />
            </h1>

            <div className="menu-reloaded-stack">
              {/* Row 1: 2 slim side-by-side comic panels */}
              <div className="menu-row-2">
                <ReloadedButton
                  variant="tutorial"
                  testId="btn-tutorial"
                  ariaExpanded={showLevels}
                  onClick={() => {
                    playUiTabSelect();
                    setShowLevels((prev) => !prev);
                  }}
                >
                  <span className="reloaded-label-primary reloaded-label-slim">
                    TUTORIAL
                  </span>
                </ReloadedButton>

                <ReloadedButton
                  variant="load-replay"
                  testId="btn-load-replay"
                  onClick={() => {
                    playUiTabSelect();
                    onOpenLoadReplay();
                  }}
                >
                  <span className="reloaded-label-primary reloaded-label-slim">
                    LOAD REPLAY
                  </span>
                </ReloadedButton>
              </div>

              {showLevels && (
                <div className="tutorial-grid" data-testid="tutorial-level-picker">
                  <button
                    type="button"
                    className="tutorial-lvl-btn"
                    data-testid="tutorial-lvl-1"
                    onClick={() => {
                      playUiScreenIn();
                      onOpenTutorial(1);
                    }}
                  >
                    Level 1
                    <small>Getting Started</small>
                  </button>
                  <button
                    type="button"
                    className="tutorial-lvl-btn"
                    data-testid="tutorial-lvl-2"
                    onClick={() => {
                      playUiScreenIn();
                      onOpenTutorial(2);
                    }}
                  >
                    Level 2
                    <small>Resources &amp; Tools</small>
                  </button>
                  <button
                    type="button"
                    className="tutorial-lvl-btn"
                    data-testid="tutorial-lvl-3"
                    onClick={() => {
                      playUiScreenIn();
                      onOpenTutorial(3);
                    }}
                  >
                    Level 3
                    <small>Abilities &amp; Traits</small>
                  </button>
                  <button
                    type="button"
                    className="tutorial-lvl-btn"
                    data-testid="tutorial-lvl-4"
                    onClick={() => {
                      playUiScreenIn();
                      onOpenTutorial(4);
                    }}
                  >
                    Level 4
                    <small>React!</small>
                  </button>
                </div>
              )}

              {/* Row 2: 2 large square hero comic panels */}
              <div className="menu-row-2">
                <ReloadedButton
                  variant="vs-bot"
                  testId="nav-pve"
                  onClick={() => setMenuView('pve')}
                >
                  <span className="reloaded-label-primary reloaded-label-hero">
                    <span className="reloaded-hero-top">VS</span>
                    <span className="reloaded-hero-bottom">BOT</span>
                  </span>
                </ReloadedButton>

                <ReloadedButton
                  variant="vs-player"
                  testId="nav-pvp"
                  onClick={() => setMenuView('pvp')}
                >
                  <span className="reloaded-label-primary reloaded-label-hero">
                    <span className="reloaded-hero-top">VS</span>
                    <span className="reloaded-hero-bottom">PLAYER</span>
                  </span>
                </ReloadedButton>
              </div>

              {/* Row 3: Full-width Collection banner with Chuck peeking over top-left */}
              <ReloadedButton
                variant="collection"
                testId="btn-collection"
                onClick={onOpenCollection}
                peeking={
                  <img
                    src="/Home%20screen%20Chuck.png"
                    alt=""
                    aria-hidden="true"
                    className="reloaded-peek-chuck"
                  />
                }
              >
                <span className="reloaded-label-primary reloaded-label-collection">
                  COLLECTION
                </span>
              </ReloadedButton>

              {/* Row 4: Full-width Pack Simulator banner with Helmet Pig peeking over top-right */}
              <ReloadedButton
                variant="pack-simulator"
                testId="btn-pack-simulator"
                onClick={onOpenPackSimulator}
                peeking={
                  <img
                    src="/Home%20screen%20Helmet%20pig.webp"
                    alt=""
                    aria-hidden="true"
                    className="reloaded-peek-helmet-pig"
                  />
                }
              >
                <span className="reloaded-label-primary reloaded-label-pack">
                  PACK SIMULATOR
                </span>
              </ReloadedButton>

              {/* Row 5: Compact 2x2 grid of smaller utility panels */}
              <div className="menu-row-utility">
                <ReloadedButton
                  variant="tabletop"
                  testId="btn-hp-tracker"
                  onClick={onOpenHpTracker}
                >
                  <span className="reloaded-label-utility">Tabletop Mode</span>
                </ReloadedButton>

                <ReloadedButton
                  variant="card-designer"
                  testId="btn-card-designer"
                  onClick={onOpenCardDesigner}
                >
                  <span className="reloaded-label-utility">Card Designer</span>
                </ReloadedButton>

                <ReloadedButton
                  variant="instructions"
                  href={EXTERNAL_LINKS.instructions}
                  target="_blank"
                  rel="noopener noreferrer"
                  testId="link-instructions"
                >
                  <span className="reloaded-label-utility">Instructions</span>
                </ReloadedButton>

                <ReloadedButton
                  variant="database"
                  href={EXTERNAL_LINKS.database}
                  target="_blank"
                  rel="noopener noreferrer"
                  testId="link-card-database"
                >
                  <span className="reloaded-label-utility">Database</span>
                </ReloadedButton>
              </div>
            </div>

            {status && (
              <div id="menu-status" aria-live="polite">
                {status}
              </div>
            )}
          </div>

          <p className="menu-disclaimer" data-testid="menu-disclaimer">
            Unofficial, non-commercial fan project since May 2017. Not affiliated with or endorsed by Rovio Entertainment.
          </p>
        </div>
      )}

      {menuView === 'pve' && (
        <div className="menu-sub-shell" data-testid="screen-pve">
          <div className="menu-sub-header">
            <button
              type="button"
              className="menu-back-btn"
              data-testid="btn-pve-back"
              onClick={() => setMenuView('home')}
            >
              ‹ Back
            </button>
            <h2 className="menu-sub-title flex items-center justify-center gap-2">
              Player vs. Bot
              <V4Badge active={isV4Preview} />
            </h2>
            <span className="menu-sub-spacer" aria-hidden="true" />
          </div>

          <div className="menu-sub-card">
            {renderModeAndSideSelectors('pve')}

            <button
              type="button"
              className="menu-btn bot-btn menu-start-btn"
              data-start="true"
              data-testid="btn-start-pve"
              onClick={() => {
                playUiTabSelect();
                onPlayBot();
              }}
            >
              {isDraft ? `Start Draft (First to ${draftTargetWins})` : 'Start Match vs. Bot'}
            </button>

            {status && (
              <div id="menu-status" aria-live="polite">
                {status}
              </div>
            )}
          </div>
        </div>
      )}

      {menuView === 'pvp' && (
        <div className="menu-sub-shell" data-testid="screen-pvp">
          <div className="menu-sub-header">
            <button
              type="button"
              className="menu-back-btn"
              data-testid="btn-pvp-back"
              onClick={() => {
                if (searching) onCancelSearch();
                setMenuView('home');
              }}
            >
              ‹ Back
            </button>
            <h2 className="menu-sub-title flex items-center justify-center gap-2">
              Player vs. Player
              <V4Badge active={isV4Preview} />
            </h2>
            <span className="menu-sub-spacer" aria-hidden="true" />
          </div>

          <div className="menu-sub-card">
            <div className="menu-section">
              <div className="menu-name-label-row">
                <label className="menu-section-label" htmlFor="name-input">
                  Your Name <span className="menu-required-mark" aria-hidden="true">*</span>
                </label>
                <span className="menu-name-count" aria-live="polite">
                  {name.length}/16
                </span>
              </div>
              <input
                ref={nameInputRef}
                id="name-input"
                className={nameError && !hasValidName ? 'is-invalid' : undefined}
                aria-label="Your name"
                aria-required="true"
                aria-invalid={nameError && !hasValidName}
                placeholder="Enter your name (required)"
                maxLength={16}
                autoComplete="off"
                value={name}
                disabled={searching}
                onChange={(e) => {
                  const val = e.target.value.slice(0, 16);
                  onNameChange(val);
                  if (val.trim().length > 0) setNameError(false);
                }}
              />
              {nameError && !hasValidName && (
                <div className="menu-field-error" role="alert">
                  Please enter a name (1–16 characters) to play PvP.
                </div>
              )}
            </div>

            {renderModeAndSideSelectors('pvp')}

            <div className="menu-pvp-actions">
              {searching ? (
                <button
                  type="button"
                  className="menu-btn red"
                  data-testid="btn-cancel-search"
                  onClick={() => {
                    playUiTabSelect();
                    onCancelSearch();
                  }}
                >
                  Cancel Search
                </button>
              ) : (
                <button
                  type="button"
                  className="menu-btn"
                  data-testid="btn-find-match"
                  onClick={() => {
                    const missingSingleton =
                      isSingleton &&
                      ((sideChoice === 'B' && !birdSingletonDeck) ||
                        (sideChoice === 'P' && !pigSingletonDeck) ||
                        (sideChoice === 'any' && (!birdSingletonDeck || !pigSingletonDeck)));
                    guardPvpAction(onQuickMatch, missingSingleton);
                  }}
                >
                  {isDraft
                    ? `⚔️ Find Draft Match (First to ${draftTargetWins})`
                    : isSingleton
                      ? '⚔️ Find Singleton Match'
                      : '⚔️ Find Match'}
                </button>
              )}

              <div className="menu-private-create-box" data-testid="private-create-box">
                <button
                  type="button"
                  className="menu-btn menu-btn-secondary"
                  data-testid="btn-create-private"
                  disabled={searching}
                  onClick={() => {
                    const missingSingleton =
                      isSingleton &&
                      ((sideChoice === 'B' && !birdSingletonDeck) ||
                        (sideChoice === 'P' && !pigSingletonDeck) ||
                        (sideChoice === 'any' && (!birdSingletonDeck || !pigSingletonDeck)));
                    guardPvpAction(() => onCreatePrivate(privateNoTimer), missingSingleton);
                  }}
                >
                  {isDraft
                    ? 'Create Private Draft Room'
                    : isSingleton
                      ? 'Create Private Singleton Room'
                      : 'Create Private Room'}
                </button>
                <label className="menu-private-option" data-testid="label-no-timer">
                  <input
                    type="checkbox"
                    data-testid="toggle-no-timer"
                    checked={privateNoTimer}
                    disabled={searching}
                    onChange={(e) => {
                      playUiTabSelect();
                      setPrivateNoTimer(e.target.checked);
                    }}
                  />
                  <span>Disable turn timers</span>
                </label>
              </div>

              <div className="join-row">
                <input
                  id="code-input"
                  aria-label="Room code"
                  placeholder="ROOM CODE"
                  maxLength={8}
                  autoComplete="off"
                  value={roomCodeInput}
                  onChange={(e) => onRoomCodeChange(e.target.value.toUpperCase())}
                  disabled={searching}
                />
                <button
                  type="button"
                  className="menu-btn"
                  data-testid="btn-join-private"
                  disabled={searching}
                  onClick={() => guardPvpAction(onJoinPrivate, roomCodeInput.trim().length < 3)}
                >
                  Join
                </button>
              </div>
            </div>

            {status && (
              <div id="menu-status" aria-live="polite">
                {status}
              </div>
            )}
          </div>
        </div>
      )}

      {announcementsOpen && (
        <AnnouncementsModal
          onClose={() => setAnnouncementsOpen(false)}
          onOpenV4Changes={() => setV4ChangesOpen(true)}
        />
      )}
      {v4ChangesOpen && <V4ChangesModal onClose={() => setV4ChangesOpen(false)} />}
    </main>
  );
}
