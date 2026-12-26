import { useEffect, useMemo, useState } from 'react';
import { playUiPopupEnter, playUiPopupLeave, playUiTabSelect } from '../utils/audio';
import { getHideV4ChangelogAuto, setHideV4ChangelogAuto } from '../utils/preRelease';
import {
  buildV4ChangelogEntries,
  filterV4ChangelogEntries,
  getV4ChangelogTabCounts,
  hasV4NewCards,
  type V4ChangelogCategory,
  type V4ChangelogEntry,
  type V4ChangelogTab,
  type V4SideFilter,
} from '../utils/v4Changelog';
import { FullCard, MiniCard } from './CardVisuals';

interface V4ChangesModalProps {
  onClose: () => void;
}

const BASE_TABS: { id: V4ChangelogTab; label: string }[] = [
  { id: 'balance', label: 'Balance' },
  { id: 'all', label: 'All' },
  { id: 'buff', label: 'Buffs' },
  { id: 'nerf', label: 'Nerfs' },
  { id: 'rework', label: 'Reworks' },
  { id: 'text', label: 'Text' },
];

const SIDE_FILTERS: { id: V4SideFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'B', label: 'Birds' },
  { id: 'P', label: 'Pigs' },
];

function getDiffBadgeTone(category: V4ChangelogCategory): string {
  switch (category) {
    case 'buff':
      return 'is-buff';
    case 'nerf':
    case 'removed':
      return 'is-nerf';
    case 'rework':
      return 'is-rework';
    case 'new':
      return 'is-new';
    case 'text':
    default:
      return 'is-text';
  }
}

export function V4ChangesModal({ onClose }: V4ChangesModalProps) {
  const allEntries = useMemo(() => buildV4ChangelogEntries(), []);
  const tabCounts = useMemo(() => getV4ChangelogTabCounts(allEntries), [allEntries]);
  const showNewTab = useMemo(() => hasV4NewCards(allEntries), [allEntries]);

  const tabs = useMemo(
    () => (showNewTab ? [...BASE_TABS, { id: 'new' as V4ChangelogTab, label: 'New' }] : BASE_TABS),
    [showNewTab]
  );

  const [activeTab, setActiveTab] = useState<V4ChangelogTab>('balance');
  const [sideFilter, setSideFilter] = useState<V4SideFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [hideAuto, setHideAuto] = useState<boolean>(() => getHideV4ChangelogAuto());
  const [compareEntry, setCompareEntry] = useState<V4ChangelogEntry | null>(null);
  const [compareVersion, setCompareVersion] = useState<'v4' | 'v3'>('v4');

  const visibleEntries = useMemo(
    () =>
      filterV4ChangelogEntries(allEntries, {
        tab: activeTab,
        side: sideFilter,
        query: searchQuery,
      }),
    [allEntries, activeTab, sideFilter, searchQuery]
  );

  useEffect(() => {
    playUiPopupEnter();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (compareEntry) {
        playUiPopupLeave();
        setCompareEntry(null);
        return;
      }
      playUiPopupLeave();
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [compareEntry, onClose]);

  const handleClose = () => {
    playUiPopupLeave();
    onClose();
  };

  const handleOpenCompare = (entry: V4ChangelogEntry) => {
    playUiPopupEnter();
    setCompareVersion('v4');
    setCompareEntry(entry);
  };

  const handleCloseCompare = () => {
    playUiPopupLeave();
    setCompareEntry(null);
  };

  const handleToggleHideAuto = (checked: boolean) => {
    setHideAuto(checked);
    setHideV4ChangelogAuto(checked);
    playUiTabSelect();
  };

  const compareCard =
    compareEntry && compareVersion === 'v3' && compareEntry.v3Card
      ? compareEntry.v3Card
      : compareEntry?.v4Card ?? null;

  return (
    <>
      <div
        className="modal-backdrop v4c-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label="Version 4 Pre-Release Changes"
        data-testid="v4-changes-modal"
        onClick={handleClose}
      >
        <div className="v4c-box" onClick={(e) => e.stopPropagation()}>
          <div className="v4c-header">
            <div className="v4c-title-group">
              <h2>Version 4 Pre-Release Changes</h2>
              <span className="v4c-count" data-testid="v4-changes-count">
                {visibleEntries.length} / {allEntries.length}
              </span>
            </div>
            <button
              type="button"
              className="match-menu-close"
              aria-label="Close Version 4 changes"
              data-testid="btn-close-v4-changes"
              onClick={handleClose}
            >
              ✕
            </button>
          </div>

          <div className="v4c-filters">
            <div className="v4c-tab-row" role="tablist" aria-label="Change categories">
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`v4c-pill ${isActive ? 'is-active' : ''}`}
                    data-testid={`v4c-tab-${tab.id}`}
                    onClick={() => {
                      if (activeTab === tab.id) return;
                      playUiTabSelect();
                      setActiveTab(tab.id);
                    }}
                  >
                    <span>{tab.label}</span>
                    <span className="v4c-pill-count">{tabCounts[tab.id]}</span>
                  </button>
                );
              })}
            </div>

            <div className="v4c-secondary-row">
              <div className="v4c-side-group" role="group" aria-label="Filter by side">
                {SIDE_FILTERS.map((sf) => {
                  const isActive = sideFilter === sf.id;
                  return (
                    <button
                      key={sf.id}
                      type="button"
                      aria-pressed={isActive}
                      className={`v4c-side-pill ${isActive ? 'is-active' : ''} ${
                        sf.id === 'B' ? 'is-bird' : sf.id === 'P' ? 'is-pig' : ''
                      }`.trim()}
                      data-testid={`v4c-side-${sf.id}`}
                      onClick={() => {
                        if (sideFilter === sf.id) return;
                        playUiTabSelect();
                        setSideFilter(sf.id);
                      }}
                    >
                      {sf.label}
                    </button>
                  );
                })}
              </div>

              <div className="v4c-search-wrap">
                <input
                  type="text"
                  className="v4c-search-input"
                  placeholder="Search"
                  aria-label="Search V4 changes"
                  data-testid="v4c-search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="v4c-search-clear"
                    aria-label="Clear search"
                    onClick={() => setSearchQuery('')}
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="v4c-grid-scroll">
            {visibleEntries.length === 0 ? (
              <div className="v4c-empty" data-testid="v4c-empty">
                No changed cards match your current filters.
              </div>
            ) : (
              <div className="v4c-grid" data-testid="v4c-grid">
                {visibleEntries.map((entry) => {
                  const toneClass = getDiffBadgeTone(entry.category);
                  return (
                    <button
                      key={entry.key}
                      type="button"
                      className={`v4c-tile ${entry.removed ? 'is-removed' : ''}`.trim()}
                      data-testid={`v4c-tile-${entry.key}`}
                      data-category={entry.category}
                      aria-label={`Compare ${entry.name}: ${entry.diffLabel}`}
                      onClick={() => handleOpenCompare(entry)}
                    >
                      <div className="v4c-card-frame col-card-slot">
                        <MiniCard card={entry.v4Card} />
                        {entry.removed && (
                          <span className="v4c-removed-stamp" data-testid={`v4c-removed-${entry.key}`}>
                            REMOVED
                          </span>
                        )}
                      </div>
                      <span className="v4c-tile-name">{entry.name}</span>
                      <span className={`v4c-diff-pill ${toneClass}`} title={entry.diffLabel}>
                        {entry.diffLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="v4c-footer">
            <label className="v4c-hide-auto-label" data-testid="label-v4c-hide-auto">
              <input
                type="checkbox"
                data-testid="checkbox-v4c-hide-auto"
                checked={hideAuto}
                onChange={(e) => handleToggleHideAuto(e.target.checked)}
              />
              <span>Don&apos;t show automatically</span>
            </label>

            <button
              type="button"
              className="match-menu-btn is-secondary v4c-done-btn"
              onClick={handleClose}
            >
              Close
            </button>
          </div>
        </div>
      </div>

      {compareEntry && compareCard && (
        <div
          className="modal-backdrop v4c-compare-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Compare ${compareEntry.name}`}
          data-testid="v4c-compare-modal"
          onClick={handleCloseCompare}
        >
          <div className="v4c-compare-box" onClick={(e) => e.stopPropagation()}>
            <div className="v4c-compare-top">
              {compareEntry.v3Card ? (
                <div className="v4c-version-toggle" role="group" aria-label="Card version">
                  <button
                    type="button"
                    aria-pressed={compareVersion === 'v4'}
                    className={`v4c-version-btn ${compareVersion === 'v4' ? 'is-active is-v4' : ''}`}
                    data-testid="v4c-toggle-v4"
                    onClick={() => {
                      if (compareVersion === 'v4') return;
                      playUiTabSelect();
                      setCompareVersion('v4');
                    }}
                  >
                    V4 Preview
                  </button>
                  <button
                    type="button"
                    aria-pressed={compareVersion === 'v3'}
                    className={`v4c-version-btn ${compareVersion === 'v3' ? 'is-active is-v3' : ''}`}
                    data-testid="v4c-toggle-v3"
                    onClick={() => {
                      if (compareVersion === 'v3') return;
                      playUiTabSelect();
                      setCompareVersion('v3');
                    }}
                  >
                    Live V3
                  </button>
                </div>
              ) : (
                <span className="v4c-new-card-tag">New in V4 Preview</span>
              )}

              <button
                type="button"
                className="match-menu-close"
                aria-label="Close card comparison"
                data-testid="btn-close-v4c-compare"
                onClick={handleCloseCompare}
              >
                ✕
              </button>
            </div>

            <div className="v4c-compare-summary">
              <span className={`v4c-diff-pill is-large ${getDiffBadgeTone(compareEntry.category)}`}>
                {compareEntry.diffLabel}
              </span>
              {compareEntry.removed && compareVersion === 'v4' && (
                <span className="v4c-removed-inline">Removed from V4 card pools</span>
              )}
            </div>

            <div
              className={`v4c-compare-card-wrap ${
                compareEntry.removed && compareVersion === 'v4' ? 'is-removed' : ''
              }`.trim()}
              data-testid="v4c-compare-card"
              data-version={compareVersion}
            >
              <FullCard card={compareCard} autoFit="full" />
              {compareEntry.removed && compareVersion === 'v4' && (
                <span className="v4c-removed-stamp is-compare">REMOVED</span>
              )}
            </div>

            {compareEntry.note && (
              <p className="v4c-compare-note" data-testid="v4c-compare-note">
                {compareEntry.note}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
