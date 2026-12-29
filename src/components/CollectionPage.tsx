import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type CardType, type PublicCard, type Rarity, type Side } from '../game/cards';
import { DEFAULT_EXPANSION_YEAR, getExpansionYear } from '../game/expansionYears';
import {
  getActivePublicCards,
  getDisplayPublicCards,
  isCardRemovedInPreview,
  isPreviewOnlyCard,
} from '../data/v4PreviewOverrides';
import { getPreReleaseUpdates, subscribePreReleaseUpdates } from '../utils/preRelease';
import {
  addCardToDeck,
  cleanDeckName,
  COST_FILTER_VALUES,
  createDeckId,
  filterCollectionCards,
  getDeckFormat,
  getDeckRules,
  getStarterSavedDecks,
  normalizeDeckList,
  paginateDecks,
  removeCardFromDeck,
  toggleDeckFormatWithBackup,
  validateDeckList,
  type CardFilterState,
  type DeckFormat,
  type SavedDeck,
} from '../game/deckUtils';
import { BirdEggSvg, CardBack, FullCard, MiniCard, PigSnoutSvg } from './CardVisuals';
import { AudioIconButton } from './AudioControlsModal';
import { CostCurveChart, DeckImportModal, DeckShareModal, RarityGlyph } from './DeckShareModals';
import { ZoomModal } from './Modals';
import {
  playUiError,
  playUiPopupEnter,
  playUiPopupLeave,
  playUiScreenIn,
  playUiScreenOut,
  playUiTabSelect,
} from '../utils/audio';

export interface DeckEditorSnapshot {
  name: string;
  list: [string, number][];
  format?: DeckFormat;
}

function serializeDeckListForDirty(list: [string, number][]): string {
  return [...list]
    .filter(([, q]) => q > 0)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([k, q]) => `${k}:${q}`)
    .join('|');
}

export function isDeckEditorDirty(
  current: DeckEditorSnapshot | null,
  saved: DeckEditorSnapshot | null,
): boolean {
  if (!current || !saved) return false;
  if (current.name.trim() !== saved.name.trim()) return true;
  if (getDeckFormat(current) !== getDeckFormat(saved)) return true;
  return serializeDeckListForDirty(current.list) !== serializeDeckListForDirty(saved.list);
}

type OpenDrawer = 'type' | 'rarity' | 'cost' | 'set' | null;
type CardViewMode = 'simple' | 'full';

function FormatCardIcon({ count }: { count: 3 | 1 }) {
  return (
    <svg className="builder-strip-icon builder-format-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="2.2" width="16" height="19.6" rx="2.8" stroke="currentColor" strokeWidth="2.1" />
      <text
        x="12"
        y="16.2"
        textAnchor="middle"
        fill="currentColor"
        fontSize="12.5"
        fontWeight="900"
        fontFamily="system-ui, -apple-system, sans-serif"
      >
        {count}
      </text>
    </svg>
  );
}

function DeckStackIcon() {
  return (
    <svg
      className="builder-strip-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5.5 17H4.2a2 2 0 0 1-2-2V4.8a2 2 0 0 1 2-2h7.6a2 2 0 0 1 2 2v1.2" />
      <rect x="8.2" y="6" width="12.8" height="15" rx="2.2" />
    </svg>
  );
}

function BarGraphIcon() {
  return (
    <svg
      className="builder-strip-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 20h18" />
      <rect x="4.5" y="11" width="3.6" height="9" rx="0.9" fill="currentColor" stroke="none" />
      <rect x="10.2" y="5" width="3.6" height="15" rx="0.9" fill="currentColor" stroke="none" />
      <rect x="15.9" y="8" width="3.6" height="12" rx="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

function SimpleViewIcon() {
  return (
    <svg
      className="builder-strip-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2.5" y="4" width="8" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="8" height="6.5" rx="1.5" />
      <rect x="2.5" y="13.5" width="8" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="8" height="6.5" rx="1.5" />
    </svg>
  );
}

function FullViewIcon() {
  return (
    <svg
      className="builder-strip-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="4.5" width="20" height="15" rx="2.4" />
      <line x1="6.5" y1="4.5" x2="6.5" y2="19.5" />
      <line x1="17.5" y1="4.5" x2="17.5" y2="19.5" />
      <line x1="9.2" y1="14.5" x2="14.8" y2="14.5" />
      <circle cx="12" cy="9.8" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

interface ViewportObserverHub {
  observe: (el: Element, cb: (visible: boolean) => void) => () => void;
}

function useViewportObserver(scrollRoot: HTMLDivElement | null, enabled: boolean): ViewportObserverHub {
  const callbacksRef = useRef<Map<Element, (visible: boolean) => void>>(new Map());
  const observerRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    if (!enabled || typeof IntersectionObserver === 'undefined') {
      observerRef.current?.disconnect();
      observerRef.current = null;
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          callbacksRef.current.get(entry.target)?.(entry.isIntersecting);
        }
      },
      {
        root: scrollRoot,
        rootMargin: '1500px 0px',
        threshold: 0,
      }
    );
    observerRef.current = io;
    for (const el of callbacksRef.current.keys()) {
      io.observe(el);
    }
    return () => {
      io.disconnect();
      if (observerRef.current === io) {
        observerRef.current = null;
      }
    };
  }, [scrollRoot, enabled]);

  const observe = useCallback((el: Element, cb: (visible: boolean) => void) => {
    callbacksRef.current.set(el, cb);
    observerRef.current?.observe(el);
    return () => {
      callbacksRef.current.delete(el);
      observerRef.current?.unobserve(el);
    };
  }, []);

  return useMemo(() => ({ observe }), [observe]);
}

function useIsLandscapeSplit(): boolean {
  const query = '(orientation: landscape) and (min-width: 720px)';
  const [matches, setMatches] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia(query);
    const onChange = (e: MediaQueryListEvent) => setMatches(e.matches);
    setMatches(mq.matches);
    if (mq.addEventListener) {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  return matches;
}

const VirtualFullCard = React.memo(function VirtualFullCard({
  card,
  hub,
  initialVisible,
}: {
  card: PublicCard;
  hub: ViewportObserverHub;
  initialVisible: boolean;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(
    () => initialVisible || typeof IntersectionObserver === 'undefined'
  );

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    return hub.observe(el, (visible) => {
      setInView((prev) => (prev === visible ? prev : visible));
    });
  }, [hub]);

  return (
    <div ref={hostRef} className="virtual-full-card-host">
      {inView ? (
        <FullCard card={card} autoFit="grid" />
      ) : (
        <div
          className={`full-card-placeholder ${card.side === 'P' ? 'pig-card' : ''}`}
          aria-hidden="true"
        />
      )}
    </div>
  );
});

const STARTER_DECKS = getStarterSavedDecks();

const EMPTY_FILTERS: CardFilterState = {
  query: '',
  types: [],
  rarities: [],
  costs: [],
  sets: [],
};

interface CollectionPageProps {
  visible: boolean;
  initialSide: Side;
  userDecks: SavedDeck[];
  equippedDeckIds: { B: string; P: string };
  equippedSingletonDeckIds?: { B: string | null; P: string | null };
  initialImportCode?: string | null;
  onClearInitialImport?: () => void;
  onSaveUserDeck: (deck: SavedDeck) => void;
  onDeleteUserDeck: (deckId: string) => void;
  onEquipDeck: (deckId: string) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
  backLabel?: string;
  backAriaLabel?: string;
  onEditingSideChange?: (side: Side | null) => void;
  onOpenAudio?: () => void;
}

function toggleInList<T>(arr: T[], item: T): T[] {
  return arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];
}

export function CollectionPage({
  visible,
  initialSide,
  userDecks,
  equippedDeckIds,
  equippedSingletonDeckIds = { B: null, P: null },
  initialImportCode,
  onClearInitialImport,
  onSaveUserDeck,
  onDeleteUserDeck,
  onEquipDeck,
  onNotify,
  onClose,
  backLabel = '‹ Menu',
  backAriaLabel,
  onEditingSideChange,
  onOpenAudio,
}: CollectionPageProps) {
  const [isV4Preview, setIsV4Preview] = useState<boolean>(() => getPreReleaseUpdates());
  useEffect(() => subscribePreReleaseUpdates(setIsV4Preview), []);
  const activeCards = useMemo<Record<string, PublicCard>>(
    () => getActivePublicCards(isV4Preview),
    [isV4Preview]
  );
  const displayCards = useMemo<Record<string, PublicCard>>(
    () => getDisplayPublicCards(isV4Preview),
    [isV4Preview]
  );
  const [side, setSide] = useState<Side>(initialSide);
  const [filters, setFilters] = useState<CardFilterState>(EMPTY_FILTERS);
  const [openDrawer, setOpenDrawer] = useState<OpenDrawer>(null);

  // Deckbuilder state (null = Collection Browse mode)
  const [editingDeck, setEditingDeck] = useState<{
    id: string;
    name: string;
    side: Side;
    list: [string, number][];
    format: DeckFormat;
    builtIn?: boolean;
    isNew?: boolean;
  } | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState<DeckEditorSnapshot | null>(null);
  const [savedStandardList, setSavedStandardList] = useState<[string, number][] | null>(null);
  const [unsavedPromptOpen, setUnsavedPromptOpen] = useState(false);
  const [hideGraph, setHideGraph] = useState(false);
  const [hideDeck, setHideDeck] = useState(false);
  const [cardViewMode, setCardViewMode] = useState<CardViewMode>('simple');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [browseScrollEl, setBrowseScrollEl] = useState<HTMLDivElement | null>(null);
  const [browseRightEl, setBrowseRightEl] = useState<HTMLDivElement | null>(null);
  const [builderScrollEl, setBuilderScrollEl] = useState<HTMLDivElement | null>(null);
  const [decksListEl, setDecksListEl] = useState<HTMLDivElement | null>(null);
  const [decksCanScrollUp, setDecksCanScrollUp] = useState(false);
  const [decksCanScrollDown, setDecksCanScrollDown] = useState(false);
  const [deckPage, setDeckPage] = useState(0);
  const isLandscapeSplit = useIsLandscapeSplit();

  const updateDecksScrollState = useCallback(() => {
    const el = decksListEl;
    if (!el) {
      setDecksCanScrollUp(false);
      setDecksCanScrollDown(false);
      return;
    }
    setDecksCanScrollUp(el.scrollTop > 2);
    setDecksCanScrollDown(el.scrollTop + el.clientHeight < el.scrollHeight - 2);
  }, [decksListEl]);

  const scrollDecksBy = useCallback(
    (dir: -1 | 1) => {
      const el = decksListEl;
      if (!el) return;
      playUiTabSelect();
      const step = Math.max(140, Math.round(el.clientHeight * 0.75));
      el.scrollBy({ top: dir * step, behavior: 'smooth' });
    },
    [decksListEl]
  );

  const browseViewportHub = useViewportObserver(
    isLandscapeSplit ? browseRightEl : browseScrollEl,
    visible && !editingDeck && cardViewMode === 'full'
  );
  const builderViewportHub = useViewportObserver(
    builderScrollEl,
    visible && !!editingDeck && cardViewMode === 'full'
  );

  // Modals
  const [zoomKey, setZoomKey] = useState<string | null>(null);
  const [shareTarget, setShareTarget] = useState<{ name: string; side: Side; list: [string, number][]; format?: DeckFormat } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importPrefill, setImportPrefill] = useState('');

  // Long-press zoom support inside deckbuilder
  const lpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lpFiredRef = useRef(false);
  const lpDownAtRef = useRef(0);
  const maxCardErrTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (maxCardErrTimerRef.current) clearTimeout(maxCardErrTimerRef.current);
    };
  }, []);

  // Sync side when opening from menu (only when not editing)
  useEffect(() => {
    if (visible && !editingDeck) {
      setSide(initialSide);
      setDeckPage(0);
      if (decksListEl) decksListEl.scrollTop = 0;
    }
  }, [visible, initialSide, decksListEl]);

  // Open import modal automatically if launched from ?importDeck=...
  useEffect(() => {
    if (visible && initialImportCode) {
      setImportPrefill(initialImportCode);
      setImportOpen(true);
      onClearInitialImport?.();
    }
  }, [visible, initialImportCode, onClearInitialImport]);

  const activeSide: Side = editingDeck ? editingDeck.side : side;

  // Report active Deckbuilder side to parent for side-themed music (silent when browsing Collection)
  useEffect(() => {
    onEditingSideChange?.(visible && editingDeck ? editingDeck.side : null);
  }, [visible, editingDeck?.side, editingDeck, onEditingSideChange]);

  const isDirty = useMemo(
    () => isDeckEditorDirty(editingDeck, savedSnapshot),
    [editingDeck, savedSnapshot]
  );

  const sideDecks = useMemo(() => {
    const starter = STARTER_DECKS.filter((d) => d.side === side);
    const custom = userDecks.filter((d) => d.side === side);
    return [...starter, ...custom];
  }, [side, userDecks]);

  const deckCarousel = useMemo(
    () => paginateDecks(sideDecks, deckPage),
    [sideDecks, deckPage]
  );

  useEffect(() => {
    const el = decksListEl;
    if (!el || !visible || editingDeck || !isLandscapeSplit) return;
    const raf = requestAnimationFrame(updateDecksScrollState);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateDecksScrollState);
      ro.observe(el);
    }
    window.addEventListener('resize', updateDecksScrollState);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', updateDecksScrollState);
    };
  }, [decksListEl, visible, editingDeck, isLandscapeSplit, sideDecks.length, side, updateDecksScrollState]);

  const deckCountMap = useMemo(() => {
    const m = new Map<string, number>();
    if (editingDeck) {
      for (const [k, q] of editingDeck.list) m.set(k, q);
    }
    return m;
  }, [editingDeck]);

  const normalizedEditingList = useMemo(
    () => (editingDeck ? normalizeDeckList(editingDeck.list, editingDeck.side, displayCards, editingDeck.format) : []),
    [displayCards, editingDeck]
  );

  const filteredCards = useMemo(() => {
    return filterCollectionCards(activeCards, activeSide, filters);
  }, [activeCards, activeSide, filters]);

  const selectedSets = filters.sets ?? [];

  const availableSets = useMemo(() => {
    const years = new Set<string>();
    for (const [key, card] of Object.entries(activeCards)) {
      if (!card || card.token) continue;
      years.add(card.expansionYear || getExpansionYear(card, key) || DEFAULT_EXPANSION_YEAR);
    }
    return [...years].sort((a, b) => a.localeCompare(b));
  }, [activeCards]);

  const activeFilterCount =
    filters.types.length +
    filters.rarities.length +
    filters.costs.length +
    selectedSets.length +
    (filters.query.trim() ? 1 : 0);

  const zoomIndex = useMemo(
    () => (zoomKey ? filteredCards.findIndex((item) => item.key === zoomKey) : -1),
    [filteredCards, zoomKey]
  );

  // Escape handling for Unsaved / Share / Import modals (ZoomModal handles its own Escape & Arrow keys)
  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (zoomKey) return;
      if (confirmDelete && e.key === 'Escape') {
        setConfirmDelete(false);
        return;
      }
      if (unsavedPromptOpen && e.key === 'Escape') {
        setUnsavedPromptOpen(false);
        return;
      }
      if (shareTarget && e.key === 'Escape') {
        setShareTarget(null);
        return;
      }
      if (importOpen && e.key === 'Escape') {
        setImportOpen(false);
        return;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, zoomKey, confirmDelete, unsavedPromptOpen, shareTarget, importOpen]);

  const clearMaxCardErrTimer = () => {
    if (maxCardErrTimerRef.current) {
      clearTimeout(maxCardErrTimerRef.current);
      maxCardErrTimerRef.current = null;
    }
  };

  const clearLongPress = () => {
    if (lpTimerRef.current) clearTimeout(lpTimerRef.current);
    lpTimerRef.current = null;
  };

  const startLongPress = (key: string) => {
    clearMaxCardErrTimer();
    lpDownAtRef.current = Date.now();
    lpFiredRef.current = false;
    clearLongPress();
    lpTimerRef.current = setTimeout(() => {
      lpFiredRef.current = true;
      clearMaxCardErrTimer();
      setZoomKey(key);
    }, 400);
  };

  const openNewDeck = () => {
    playUiScreenIn();
    const existingCount = userDecks.filter((d) => d.side === side).length;
    const defaultName = `${side === 'B' ? 'Bird' : 'Pig'} Deck ${existingCount + 1}`;
    setEditingDeck({
      id: createDeckId(),
      name: defaultName,
      side,
      list: [],
      format: 'normal',
      builtIn: false,
      isNew: true,
    });
    setSavedSnapshot({ name: defaultName, list: [], format: 'normal' });
    setSavedStandardList(null);
    setUnsavedPromptOpen(false);
    setConfirmDelete(false);
    setOpenDrawer(null);
  };

  const openExistingDeck = (deck: SavedDeck) => {
    playUiScreenIn();
    const format = getDeckFormat(deck);
    const clonedList: [string, number][] = deck.list.map(([k, q]) => [k, q]);
    setEditingDeck({
      id: deck.id,
      name: deck.name,
      side: deck.side,
      list: clonedList,
      format,
      builtIn: deck.builtIn,
      isNew: false,
    });
    setSavedSnapshot({ name: deck.name, list: clonedList, format });
    setSavedStandardList(null);
    setUnsavedPromptOpen(false);
    setConfirmDelete(false);
    setOpenDrawer(null);
  };

  const exitDeckEditorNow = () => {
    playUiScreenOut();
    setEditingDeck(null);
    setSavedSnapshot(null);
    setSavedStandardList(null);
    setUnsavedPromptOpen(false);
    setConfirmDelete(false);
    setOpenDrawer(null);
  };

  const handleRequestExitDeckEditor = () => {
    if (isDirty) {
      playUiPopupEnter();
      setUnsavedPromptOpen(true);
    } else {
      exitDeckEditorNow();
    }
  };

  const handleConvertEditingFormat = (targetFormat: DeckFormat) => {
    if (!editingDeck || editingDeck.format === targetFormat) return;
    playUiTabSelect();
    const res = toggleDeckFormatWithBackup(
      {
        side: editingDeck.side,
        format: editingDeck.format,
        list: editingDeck.list,
        savedStandardList,
      },
      targetFormat,
      displayCards
    );
    setSavedStandardList(res.savedStandardList);
    setEditingDeck((prev) => (prev ? { ...prev, format: res.format, list: res.list } : null));
    if (targetFormat === 'singleton') {
      onNotify(
        res.trimmedCopies > 0
          ? `Converted to Singleton — trimmed ${res.trimmedCopies} duplicate ${res.trimmedCopies === 1 ? 'copy' : 'copies'} to ×1.`
          : 'Switched to Singleton (29–30 cards, max 1 copy each).'
      );
    } else if (res.reverted) {
      onNotify(
        res.restoredCopies > 0
          ? `Reverted to Standard — restored ${res.restoredCopies} duplicate ${res.restoredCopies === 1 ? 'copy' : 'copies'}.`
          : 'Reverted to Standard — restored your original deck.'
      );
    } else {
      onNotify('Switched to Standard (39–41 cards, max 3 copies each).');
    }
  };

  const handleSaveCurrentDeck = (asCopy = false) => {
    if (!editingDeck) return;
    const isCopy = asCopy || !!editingDeck.builtIn;
    const nextId = isCopy ? createDeckId() : editingDeck.id;
    const baseName = cleanDeckName(editingDeck.name, editingDeck.side === 'B' ? 'Bird Deck' : 'Pig Deck');
    const nextName =
      isCopy && editingDeck.builtIn && baseName === (editingDeck.side === 'B' ? 'Bird Starter' : 'Pig Starter')
        ? `${baseName} Copy`
        : baseName;
    const nextFormat = editingDeck.format;

    const saved: SavedDeck = {
      id: nextId,
      name: nextName,
      side: editingDeck.side,
      list: normalizeDeckList(editingDeck.list, editingDeck.side, displayCards, nextFormat),
      format: nextFormat,
      builtIn: false,
      updatedAt: Date.now(),
    };
    onSaveUserDeck(saved);
    setEditingDeck({
      id: saved.id,
      name: saved.name,
      side: saved.side,
      list: saved.list,
      format: nextFormat,
      builtIn: false,
      isNew: false,
    });
    setSavedSnapshot({ name: saved.name, list: saved.list, format: nextFormat });
    setSavedStandardList(null);
    const val = validateDeckList(saved.side, saved.list, activeCards, nextFormat, { isV4Preview });
    const fmtLabel = nextFormat === 'singleton' ? ' Singleton' : '';
    onNotify(
      val.valid
        ? `Saved "${saved.name}" (${val.total} cards${fmtLabel})!`
        : `Saved draft "${saved.name}" (${val.total} cards${fmtLabel} — ${val.statusLabel}).`
    );
  };

  const handleImportLoaded = (imported: { name: string; side: Side; list: [string, number][]; format?: DeckFormat }) => {
    const format = getDeckFormat(imported);
    setImportOpen(false);
    setImportPrefill('');
    setSide(imported.side);
    setEditingDeck({
      id: createDeckId(),
      name: imported.name,
      side: imported.side,
      list: imported.list,
      format,
      builtIn: false,
      isNew: true,
    });
    // Newly imported deck has not been saved yet -> mark dirty until user clicks Save
    setSavedSnapshot({ name: '', list: [], format });
    setSavedStandardList(null);
    setUnsavedPromptOpen(false);
    setHideDeck(false);
    setConfirmDelete(false);
    onNotify(`Loaded "${imported.name}" — tap Save to keep it!`);
  };

  const editingRules = useMemo(
    () => getDeckRules(editingDeck?.format ?? 'normal'),
    [editingDeck?.format]
  );

  const editingVal = useMemo(() => {
    if (!editingDeck) return null;
    return validateDeckList(editingDeck.side, editingDeck.list, activeCards, editingDeck.format, { isV4Preview });
  }, [activeCards, editingDeck, isV4Preview]);

  const unitTypeLabel = activeSide === 'B' ? 'Birds' : 'Pigs';

  const typeButtonLabel =
    filters.types.length === 0 ? 'Type' : `Type (${filters.types.length})`;
  const rarityButtonLabel =
    filters.rarities.length === 0 ? 'Rarity' : `Rarity (${filters.rarities.length})`;
  const costButtonLabel =
    filters.costs.length === 0 ? 'Cost' : `Cost (${filters.costs.length})`;
  const setButtonLabel =
    selectedSets.length === 0 ? 'Set' : `Set (${selectedSets.length})`;

  const renderFilterDrawer = () => (
    <div
      className={`col-drawer-collapse ${openDrawer ? 'is-open' : ''}`}
      aria-hidden={!openDrawer}
    >
      <div className="col-drawer-inner">
        {openDrawer === 'type' && (
          <div className="col-drawer-panel" data-testid="filter-drawer-type">
            <div className="col-drawer-row type-grid">
              {(
                [
                  { id: 'unit' as CardType, label: unitTypeLabel },
                  { id: 'trick' as CardType, label: 'Tricks' },
                  { id: 'sigil' as CardType, label: 'Sigils' },
                ] as const
              ).map((opt) => {
                const active = filters.types.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`col-opt-btn ${active ? 'active' : ''}`}
                    data-testid={`opt-type-${opt.id}`}
                    aria-pressed={active}
                    onClick={() => {
                      playUiTabSelect();
                      setFilters((f) => ({ ...f, types: toggleInList(f.types, opt.id) }));
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {openDrawer === 'rarity' && (
          <div className="col-drawer-panel" data-testid="filter-drawer-rarity">
            <div className="col-drawer-row rarity-grid">
              {(
                [
                  { id: 'C' as Rarity, label: 'Common' },
                  { id: 'R' as Rarity, label: 'Rare' },
                  { id: 'L' as Rarity, label: 'Legendary' },
                ] as const
              ).map((opt) => {
                const active = filters.rarities.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`col-opt-btn rarity-opt ${active ? 'active' : ''}`}
                    data-testid={`opt-rarity-${opt.id}`}
                    aria-pressed={active}
                    onClick={() => {
                      playUiTabSelect();
                      setFilters((f) => ({ ...f, rarities: toggleInList(f.rarities, opt.id) }));
                    }}
                  >
                    <RarityGlyph rarity={opt.id} className="col-opt-rarity-svg" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {openDrawer === 'cost' && (
          <div className="col-drawer-panel" data-testid="filter-drawer-cost">
            <div className="col-drawer-row cost-grid-5x2">
              {COST_FILTER_VALUES.map((val) => {
                const active = filters.costs.includes(val);
                return (
                  <button
                    key={val}
                    type="button"
                    className={`col-opt-btn cost-opt ${activeSide === 'P' ? 'side-p' : 'side-b'} ${active ? 'active' : ''}`}
                    data-testid={`opt-cost-${val}`}
                    aria-pressed={active}
                    onClick={() => {
                      playUiTabSelect();
                      setFilters((f) => ({ ...f, costs: toggleInList(f.costs, val) }));
                    }}
                  >
                    <span className="cost-opt-icon" aria-hidden="true">
                      {activeSide === 'P' ? (
                        <PigSnoutSvg className="cost-opt-svg" />
                      ) : (
                        <BirdEggSvg className="cost-opt-svg" />
                      )}
                    </span>
                    <span className="cost-opt-num">{val}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {openDrawer === 'set' && (
          <div className="col-drawer-panel" data-testid="filter-drawer-set">
            <div className="col-drawer-row cost-grid-5x2">
              {availableSets.map((yr) => {
                const active = selectedSets.includes(yr);
                return (
                  <button
                    key={yr}
                    type="button"
                    className={`col-opt-btn ${active ? 'active' : ''}`}
                    data-testid={`opt-set-${yr.replace(/[^0-9a-z]/gi, '')}`}
                    aria-pressed={active}
                    onClick={() => {
                      playUiTabSelect();
                      setFilters((f) => ({ ...f, sets: toggleInList(f.sets ?? [], yr) }));
                    }}
                  >
                    {yr}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const renderFilterBar = (stacked: boolean, showClearInline = true) => (
    <div className={`col-filter-bar ${stacked ? 'is-stacked' : ''}`}>
      <input
        type="search"
        className="col-search-input"
        data-testid="collection-search"
        aria-label="Search cards"
        placeholder="Search name, text, trait..."
        value={filters.query}
        onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
      />

      <div className="col-filter-triggers">
        <button
          type="button"
          className={`col-filter-btn ${openDrawer === 'type' ? 'open' : ''} ${filters.types.length > 0 ? 'has-val' : ''}`}
          data-testid="filter-btn-type"
          aria-expanded={openDrawer === 'type'}
          onClick={() => {
            playUiTabSelect();
            setOpenDrawer((d) => (d === 'type' ? null : 'type'));
          }}
        >
          <span>{typeButtonLabel}</span>
          <span className="col-caret" aria-hidden="true">▾</span>
        </button>

        <button
          type="button"
          className={`col-filter-btn ${openDrawer === 'rarity' ? 'open' : ''} ${filters.rarities.length > 0 ? 'has-val' : ''}`}
          data-testid="filter-btn-rarity"
          aria-expanded={openDrawer === 'rarity'}
          onClick={() => {
            playUiTabSelect();
            setOpenDrawer((d) => (d === 'rarity' ? null : 'rarity'));
          }}
        >
          <span>{rarityButtonLabel}</span>
          <span className="col-caret" aria-hidden="true">▾</span>
        </button>

        <button
          type="button"
          className={`col-filter-btn ${openDrawer === 'cost' ? 'open' : ''} ${filters.costs.length > 0 ? 'has-val' : ''}`}
          data-testid="filter-btn-cost"
          aria-expanded={openDrawer === 'cost'}
          onClick={() => {
            playUiTabSelect();
            setOpenDrawer((d) => (d === 'cost' ? null : 'cost'));
          }}
        >
          <span>{costButtonLabel}</span>
          <span className="col-caret" aria-hidden="true">▾</span>
        </button>

        <button
          type="button"
          className={`col-filter-btn ${openDrawer === 'set' ? 'open' : ''} ${selectedSets.length > 0 ? 'has-val' : ''}`}
          data-testid="filter-btn-set"
          aria-expanded={openDrawer === 'set'}
          onClick={() => {
            playUiTabSelect();
            setOpenDrawer((d) => (d === 'set' ? null : 'set'));
          }}
        >
          <span>{setButtonLabel}</span>
          <span className="col-caret" aria-hidden="true">▾</span>
        </button>

        {showClearInline && activeFilterCount > 0 && (
          <button
            type="button"
            className="col-clear-btn"
            data-testid="filter-btn-clear"
            onClick={() => {
              playUiTabSelect();
              setFilters(EMPTY_FILTERS);
            }}
          >
            Clear
          </button>
        )}
      </div>
    </div>
  );

  const renderFilterSection = () => (
    <div className="col-filter-block">
      {renderFilterBar(false, true)}
      {renderFilterDrawer()}
    </div>
  );

  const renderCardViewToggle = (testIdPrefix: string) => (
    <div
      className="card-view-seg"
      role="group"
      aria-label="Card display view"
      data-testid={`${testIdPrefix}-view-toggle`}
    >
      <button
        type="button"
        className={`card-view-btn ${cardViewMode === 'simple' ? 'is-active' : ''}`}
        data-testid={`${testIdPrefix}-view-simple`}
        aria-pressed={cardViewMode === 'simple'}
        aria-label="Simple view"
        title="Simple view"
        onClick={() => {
          if (cardViewMode === 'simple') return;
          playUiTabSelect();
          setCardViewMode('simple');
        }}
      >
        <SimpleViewIcon />
        <span className="builder-strip-label">Simple</span>
      </button>
      <button
        type="button"
        className={`card-view-btn ${cardViewMode === 'full' ? 'is-active' : ''}`}
        data-testid={`${testIdPrefix}-view-full`}
        aria-pressed={cardViewMode === 'full'}
        aria-label="Full view (2 cards per row)"
        title="Full view"
        onClick={() => {
          if (cardViewMode === 'full') return;
          playUiTabSelect();
          setCardViewMode('full');
        }}
      >
        <FullViewIcon />
        <span className="builder-strip-label">Full</span>
      </button>
    </div>
  );

  return (
    <section
      id="collection-page"
      data-testid="collection-page"
      aria-label="Card Collection and Deckbuilder"
      aria-hidden={!visible}
      className={`collection-page ${visible ? 'is-visible' : ''} ${activeSide === 'P' ? 'theme-pigs' : 'theme-birds'}`}
    >
      {!editingDeck ? (
        /* ==============================================================
           COLLECTION BROWSE VIEW
           ============================================================== */
        <div className="col-shell">
          <header className="col-topbar">
            <button
              type="button"
              className="col-back-btn"
              data-testid="btn-collection-back"
              aria-label={backAriaLabel}
              onClick={onClose}
            >
              {backLabel}
            </button>
            <h1 className="col-page-title">Collection</h1>
            <div className="col-topbar-right">
              <button
                type="button"
                className="col-top-action-btn import-btn"
                data-testid="btn-open-import"
                onClick={() => {
                  setImportPrefill('');
                  setImportOpen(true);
                }}
              >
                Import Deck
              </button>
              {onOpenAudio && (
                <AudioIconButton onClick={onOpenAudio} className="col-audio-btn" testId="btn-collection-audio" />
              )}
            </div>
          </header>

          <div ref={setBrowseScrollEl} className="col-scroll-body col-browse-layout" data-testid="collection-scroll-body">
            <aside className="col-left-pane">
              {/* 1. Bird Cards / Pig Cards toggle */}
              <div className="col-side-toggle" role="tablist" aria-label="Choose card side">
              <button
                type="button"
                role="tab"
                data-testid="side-toggle-birds"
                aria-selected={side === 'B'}
                className={`col-side-btn birds ${side === 'B' ? 'active' : ''}`}
                onClick={() => {
                  playUiTabSelect();
                  setSide('B');
                  setDeckPage(0);
                  if (decksListEl) decksListEl.scrollTop = 0;
                }}
              >
                <BirdEggSvg className="col-side-svg" />
                <span>Bird Cards</span>
              </button>
              <button
                type="button"
                role="tab"
                data-testid="side-toggle-pigs"
                aria-selected={side === 'P'}
                className={`col-side-btn pigs ${side === 'P' ? 'active' : ''}`}
                onClick={() => {
                  playUiTabSelect();
                  setSide('P');
                  setDeckPage(0);
                  if (decksListEl) decksListEl.scrollTop = 0;
                }}
              >
                <PigSnoutSvg className="col-side-svg" />
                <span>Pig Cards</span>
              </button>
            </div>

            {/* 2. Decks: vertical scrolling column on landscape split screens; 3x2 carousel on mobile/portrait */}
            <section className="col-decks-section" aria-label="Your decks">
              <div className="col-section-head">
                <h2 className="col-section-title">
                  {side === 'B' ? 'Bird Decks' : 'Pig Decks'}
                </h2>
                <span className="col-section-meta">
                  {!isLandscapeSplit && deckCarousel.totalPages > 1
                    ? `Page ${deckCarousel.page + 1} / ${deckCarousel.totalPages}`
                    : `${sideDecks.length} ${sideDecks.length === 1 ? 'deck' : 'decks'}`}
                </span>
              </div>

              {isLandscapeSplit ? (
                <div className="col-decks-column">
                  <button
                    type="button"
                    className="col-scroll-arrow col-scroll-arrow-up"
                    data-testid="decks-prev-page"
                    aria-label="Scroll decks up"
                    disabled={!decksCanScrollUp}
                    onClick={() => scrollDecksBy(-1)}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <polyline points="6 15 12 9 18 15" />
                    </svg>
                  </button>

                  <div
                    ref={setDecksListEl}
                    className="col-decks-list"
                    data-testid="decks-list"
                    onScroll={updateDecksScrollState}
                  >
                    {sideDecks.map((d) => {
                      const dFormat = getDeckFormat(d);
                      const val = validateDeckList(d.side, d.list, activeCards, dFormat, { isV4Preview });
                      const isEquipped =
                        dFormat === 'singleton'
                          ? equippedSingletonDeckIds[d.side] === d.id
                          : equippedDeckIds[d.side] === d.id;
                      return (
                        <div
                          key={d.id}
                          className={`col-deck-tile col-deck-row ${d.side === 'P' ? 'side-p' : 'side-b'} ${dFormat === 'singleton' ? 'is-singleton' : ''} ${isEquipped ? 'is-equipped' : ''}`}
                          data-testid={`deck-tile-${d.id}`}
                        >
                          <button
                            type="button"
                            className="col-deck-tile-main"
                            onClick={() => openExistingDeck(d)}
                            aria-label={`Open deck ${d.name}, ${val.total} cards${dFormat === 'singleton' ? ', Singleton' : ''}`}
                          >
                            <div className="col-deck-mini-back">
                              <CardBack side={d.side} />
                            </div>
                            <div className="col-deck-info">
                              <div className="col-deck-name" title={d.name}>
                                {d.name}
                              </div>
                              <div className="col-deck-sub">
                                <span>{val.total} cards</span>
                                {dFormat === 'singleton' && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>Singleton</span>
                                  </>
                                )}
                                {!d.builtIn && !val.valid && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    {val.removedCards?.length ? (
                                      <span className="status-draft text-amber-300 font-bold" data-testid={`deck-removed-badge-${d.id}`}>
                                        Removed card
                                      </span>
                                    ) : val.previewOnlyCards?.length ? (
                                      <span className="status-draft text-amber-300 font-bold" data-testid={`deck-preview-only-badge-${d.id}`}>
                                        Pre-Release only
                                      </span>
                                    ) : (
                                      <span className="status-draft">Draft</span>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          </button>
                          {val.valid && (
                            <button
                              type="button"
                              className={`col-deck-micro-btn col-deck-equip-btn ${isEquipped ? 'is-active' : ''}`}
                              onClick={() => {
                                playUiTabSelect();
                                onEquipDeck(d.id);
                                const sideName = d.side === 'B' ? 'Birds' : 'Pigs';
                                onNotify(
                                  dFormat === 'singleton'
                                    ? `Equipped "${d.name}" for Singleton ${sideName}.`
                                    : `Equipped "${d.name}" for ${sideName}.`
                                );
                              }}
                            >
                              {isEquipped ? 'Equipped' : 'Equip'}
                            </button>
                          )}
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      className="col-deck-new-btn col-deck-new-row"
                      data-testid="btn-new-deck"
                      onClick={openNewDeck}
                    >
                      <span className="col-deck-new-plus" aria-hidden="true">+</span>
                      <span className="col-deck-new-label">New deck</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    className="col-scroll-arrow col-scroll-arrow-down"
                    data-testid="decks-next-page"
                    aria-label="Scroll decks down"
                    disabled={!decksCanScrollDown}
                    onClick={() => scrollDecksBy(1)}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>
                </div>
              ) : (
                <div className="col-decks-carousel">
                  <button
                    type="button"
                    className="col-page-arrow"
                    data-testid="decks-prev-page"
                    aria-label="Previous decks page"
                    disabled={deckCarousel.page === 0}
                    onClick={() => {
                      playUiTabSelect();
                      setDeckPage((p) => Math.max(0, p - 1));
                    }}
                  >
                    ‹
                  </button>

                  <div className="col-decks-grid-3x2">
                    {deckCarousel.slots.map((slot, idx) => {
                      if (slot.kind === 'empty') {
                        return <div key={`empty-${idx}`} className="col-deck-empty-slot" aria-hidden="true" />;
                      }
                      if (slot.kind === 'new') {
                        return (
                          <button
                            key="new-deck"
                            type="button"
                            className="col-deck-new-btn"
                            data-testid="btn-new-deck"
                            onClick={openNewDeck}
                          >
                            <span className="col-deck-new-plus" aria-hidden="true">+</span>
                            <span className="col-deck-new-label">New deck</span>
                          </button>
                        );
                      }
                      const d = slot.deck;
                      const dFormat = getDeckFormat(d);
                      const val = validateDeckList(d.side, d.list, activeCards, dFormat, { isV4Preview });
                      const isEquipped =
                        dFormat === 'singleton'
                          ? equippedSingletonDeckIds[d.side] === d.id
                          : equippedDeckIds[d.side] === d.id;
                      return (
                        <div
                          key={d.id}
                          className={`col-deck-tile ${d.side === 'P' ? 'side-p' : 'side-b'} ${dFormat === 'singleton' ? 'is-singleton' : ''} ${isEquipped ? 'is-equipped' : ''}`}
                          data-testid={`deck-tile-${d.id}`}
                        >
                          <button
                            type="button"
                            className="col-deck-tile-main"
                            onClick={() => openExistingDeck(d)}
                            aria-label={`Open deck ${d.name}, ${val.total} cards${dFormat === 'singleton' ? ', Singleton' : ''}`}
                          >
                            <div className="col-deck-mini-back">
                              <CardBack side={d.side} />
                            </div>
                            <div className="col-deck-info">
                              <div className="col-deck-name" title={d.name}>
                                {d.name}
                              </div>
                              <div className="col-deck-sub">
                                <span>{val.total} cards</span>
                                {dFormat === 'singleton' && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>Singleton</span>
                                  </>
                                )}
                                {!d.builtIn && !val.valid && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    {val.removedCards?.length ? (
                                      <span className="status-draft text-amber-300 font-bold" data-testid={`deck-removed-badge-${d.id}`}>
                                        Removed card
                                      </span>
                                    ) : val.previewOnlyCards?.length ? (
                                      <span className="status-draft text-amber-300 font-bold" data-testid={`deck-preview-only-badge-${d.id}`}>
                                        Pre-Release only
                                      </span>
                                    ) : (
                                      <span className="status-draft">Draft</span>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          </button>
                          {val.valid && (
                            <div className="col-deck-tile-actions">
                              <button
                                type="button"
                                className={`col-deck-micro-btn col-deck-equip-btn ${isEquipped ? 'is-active' : ''}`}
                                onClick={() => {
                                  playUiTabSelect();
                                  onEquipDeck(d.id);
                                  const sideName = d.side === 'B' ? 'Birds' : 'Pigs';
                                  onNotify(
                                    dFormat === 'singleton'
                                      ? `Equipped "${d.name}" for Singleton ${sideName}.`
                                      : `Equipped "${d.name}" for ${sideName}.`
                                  );
                                }}
                              >
                                {isEquipped ? 'Equipped' : 'Equip'}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    className="col-page-arrow"
                    data-testid="decks-next-page"
                    aria-label="Next decks page"
                    disabled={deckCarousel.page >= deckCarousel.totalPages - 1}
                    onClick={() => {
                      playUiTabSelect();
                      setDeckPage((p) => Math.min(deckCarousel.totalPages - 1, p + 1));
                    }}
                  >
                    ›
                  </button>
                </div>
              )}
            </section>
            </aside>

            <div ref={setBrowseRightEl} className="col-right-pane">
              {/* 3. Filter controls + collapsible multi-select drawer */}
              {renderFilterSection()}

              {/* 4. Standard card list (4-wide simple view or 2-wide full view) */}
              <div className="col-list-meta">
              <span data-testid="collection-count">
                {filteredCards.length} {filteredCards.length === 1 ? 'card' : 'cards'}
              </span>
              {renderCardViewToggle('collection')}
            </div>

            <div
              className={cardViewMode === 'full' ? 'col-cards-grid-2' : 'col-cards-grid-4'}
              data-testid="collection-grid"
              data-view-mode={cardViewMode}
            >
              {filteredCards.length === 0 ? (
                <div className="collection-empty">No cards match your current filters.</div>
              ) : (
                filteredCards.map(({ key, card }, idx) => (
                  <button
                    key={key}
                    type="button"
                    className={`col-card-slot ${cardViewMode === 'full' ? 'is-full-view' : ''}`}
                    data-card-key={key}
                    aria-label={`Inspect ${card.name}`}
                    onClick={() => setZoomKey(key)}
                  >
                    {cardViewMode === 'full' ? (
                      <VirtualFullCard
                        card={card}
                        hub={browseViewportHub}
                        initialVisible={idx < 24}
                      />
                    ) : (
                      <MiniCard card={card} />
                    )}
                  </button>
                ))
              )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ==============================================================
           DECKBUILDER VIEW
           ============================================================== */
        <div className="col-shell builder-mode" data-testid="deckbuilder-view">
          <header className="col-topbar builder-topbar">
            <button
              type="button"
              className="col-back-btn"
              data-testid="btn-builder-back"
              onClick={handleRequestExitDeckEditor}
            >
              ‹ Decks
            </button>

            <div className="builder-name-wrap">
              <input
                type="text"
                className="builder-name-input"
                data-testid="deck-name-input"
                aria-label="Deck name"
                maxLength={28}
                placeholder="Name your deck..."
                value={editingDeck.name}
                onChange={(e) =>
                  setEditingDeck((prev) => (prev ? { ...prev, name: e.target.value } : null))
                }
              />
            </div>

            <div className="builder-top-actions">
              <button
                type="button"
                className="col-top-action-btn builder-icon-btn save-btn"
                data-testid="btn-save-deck"
                aria-label={editingDeck.builtIn ? 'Save copy of deck' : 'Save deck'}
                title={editingDeck.builtIn ? 'Save Copy' : 'Save'}
                onClick={() => {
                  playUiTabSelect();
                  handleSaveCurrentDeck(false);
                }}
              >
                <svg className="builder-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                  <polyline points="17 21 17 13 7 13 7 21" />
                  <polyline points="7 3 7 8 15 8" />
                </svg>
                <span className="builder-action-label">{editingDeck.builtIn ? 'Save Copy' : 'Save'}</span>
              </button>
              <button
                type="button"
                className="col-top-action-btn builder-icon-btn"
                data-testid="btn-share-deck"
                aria-label="Share deck"
                title="Share deck"
                onClick={() =>
                  setShareTarget({
                    name: editingDeck.name,
                    side: editingDeck.side,
                    list: editingDeck.list,
                    format: editingDeck.format,
                  })
                }
              >
                <svg className="builder-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="18" cy="5" r="3" />
                  <circle cx="6" cy="12" r="3" />
                  <circle cx="18" cy="19" r="3" />
                  <path d="m8.6 13.5 6.8 4" />
                  <path d="m15.4 6.5-6.8 4" />
                </svg>
                <span className="builder-action-label">Share</span>
              </button>
              <button
                type="button"
                className="col-top-action-btn builder-icon-btn delete-btn"
                data-testid="btn-delete-deck"
                disabled={!!editingDeck.builtIn || !!editingDeck.isNew}
                aria-label="Delete deck"
                title={
                  editingDeck.builtIn
                    ? 'Starter decks cannot be deleted'
                    : editingDeck.isNew
                      ? 'Save deck before deleting'
                      : 'Delete deck'
                }
                onClick={() => {
                  if (editingDeck.builtIn || editingDeck.isNew) return;
                  playUiPopupEnter();
                  setConfirmDelete(true);
                }}
              >
                <svg className="builder-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6" />
                  <path d="M14 11v6" />
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                </svg>
                <span className="builder-action-label">Delete</span>
              </button>
              {onOpenAudio && (
                <AudioIconButton onClick={onOpenAudio} className="col-audio-btn" testId="btn-builder-audio" />
              )}
            </div>
          </header>

          <div
            className={`builder-workspace ${!hideGraph ? 'has-graph' : 'no-graph'} ${!hideDeck ? 'has-deck' : 'no-deck'}`}
            data-testid="builder-workspace"
          >
            {/* Decorative portrait-only full-bleed backdrops */}
            <div className="builder-deck-backdrop" aria-hidden="true" />
            <div className="builder-mid-backdrop" aria-hidden="true" />

            {/* Left pane on landscape (36-37% width); flattened into portrait grid via display: contents */}
            <div className="builder-frozen-zone builder-left-pane" data-testid="builder-frozen-zone">
              <div className="builder-status-strip">
              <div className="builder-counter-group">
                <div
                  className="builder-format-seg"
                  role="group"
                  aria-label="Deck format"
                  data-testid="builder-format-toggle"
                >
                  <button
                    type="button"
                    className={`builder-format-btn ${editingDeck.format === 'normal' ? 'is-active' : ''}`}
                    data-testid="builder-format-normal"
                    aria-pressed={editingDeck.format === 'normal'}
                    aria-label="Standard format (max 3 copies)"
                    title="Standard (39–41 cards, max 3 copies)"
                    onClick={() => handleConvertEditingFormat('normal')}
                  >
                    <FormatCardIcon count={3} />
                    <span className="builder-strip-label">Standard</span>
                  </button>
                  <button
                    type="button"
                    className={`builder-format-btn ${editingDeck.format === 'singleton' ? 'is-active' : ''}`}
                    data-testid="builder-format-singleton"
                    aria-pressed={editingDeck.format === 'singleton'}
                    aria-label="Singleton format (max 1 copy)"
                    title="Singleton (29–30 cards, max 1 copy)"
                    onClick={() => handleConvertEditingFormat('singleton')}
                  >
                    <FormatCardIcon count={1} />
                    <span className="builder-strip-label">Singleton</span>
                  </button>
                </div>
                <span
                  className={`builder-count-value ${editingVal?.valid ? 'is-valid' : editingVal && editingVal.total > editingRules.maxSize ? 'is-over' : 'is-under'}`}
                  data-testid="builder-card-count"
                >
                  {editingVal?.total ?? 0}/{editingRules.minSize}–{editingRules.maxSize}
                </span>
              </div>

              <div className="builder-strip-controls">
                <button
                  type="button"
                  className={`builder-toggle-btn builder-strip-icon-btn ${hideDeck ? 'is-off' : 'is-on'}`}
                  data-testid="btn-toggle-deck"
                  aria-expanded={!hideDeck}
                  aria-label={hideDeck ? 'Show deck' : 'Hide deck'}
                  title={hideDeck ? 'Show deck' : 'Hide deck'}
                  onClick={() => {
                    playUiTabSelect();
                    setHideDeck((h) => !h);
                  }}
                >
                  <DeckStackIcon />
                  <span className="builder-strip-label">{hideDeck ? 'Show deck' : 'Hide deck'}</span>
                </button>

                <button
                  type="button"
                  className={`builder-toggle-btn builder-strip-icon-btn ${hideGraph ? 'is-off' : 'is-on'}`}
                  data-testid="btn-toggle-graph"
                  aria-expanded={!hideGraph}
                  aria-label={hideGraph ? 'Show graph' : 'Hide graph'}
                  title={hideGraph ? 'Show graph' : 'Hide graph'}
                  onClick={() => {
                    playUiTabSelect();
                    setHideGraph((h) => !h);
                  }}
                >
                  <BarGraphIcon />
                  <span className="builder-strip-label">{hideGraph ? 'Show graph' : 'Hide graph'}</span>
                </button>

                {renderCardViewToggle('builder')}
              </div>
            </div>

            {/* Current Deck tray (full width, minimum 2 card rows tall) */}
            {!hideDeck && (
              <div className="builder-deck-row">
                <div
                  className={`builder-deck-tray ${editingDeck.side === 'P' ? 'side-p' : 'side-b'}`}
                  data-testid="builder-deck-tray"
                  aria-label="Current cards in deck"
                >
                  {editingVal && (editingVal.removedCards?.length || editingVal.previewOnlyCards?.length) ? (
                    <div
                      className="mb-2 rounded-lg border border-amber-400/60 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-100"
                      role="alert"
                      data-testid="deck-ruleset-warning"
                    >
                      {editingVal.errors[0]}
                    </div>
                  ) : null}
                  {normalizedEditingList.length === 0 ? (
                    <div className="builder-deck-empty" data-testid="builder-deck-empty">
                      Build your deck — tap cards below to add.
                    </div>
                  ) : (
                    <div className="builder-deck-tray-grid">
                      {normalizedEditingList.map(([key, qty]) => {
                        const card = displayCards[key];
                        if (!card) return null;
                        const flaggedRemoved = isCardRemovedInPreview(key, isV4Preview);
                        const flaggedPreviewOnly = !isV4Preview && isPreviewOnlyCard(key);
                        const flaggedLabel = flaggedRemoved
                          ? 'Removed'
                          : flaggedPreviewOnly
                            ? 'Pre-Release only'
                            : null;
                        return (
                          <button
                            key={key}
                            type="button"
                            className={`builder-tray-card ${flaggedLabel ? 'ring-2 ring-amber-400 rounded-md' : ''}`.trim()}
                            data-testid={`tray-card-${key}`}
                            aria-label={`${card.name} ×${qty}${flaggedLabel ? ` (${flaggedLabel})` : ''}. Tap to remove one copy.`}
                            title={`${card.name} (×${qty})${flaggedLabel ? ` — ${flaggedLabel}` : ''} — tap to remove 1`}
                            onPointerDown={() => startLongPress(key)}
                            onPointerUp={clearLongPress}
                            onPointerCancel={clearLongPress}
                            onPointerLeave={clearLongPress}
                            onClick={() => {
                              if (lpFiredRef.current) {
                                lpFiredRef.current = false;
                                return;
                              }
                              setSavedStandardList(null);
                              setEditingDeck((prev) =>
                                prev
                                  ? { ...prev, list: removeCardFromDeck(prev.list, key, prev.side, displayCards, prev.format) }
                                  : null
                              );
                            }}
                          >
                            <div className="builder-tray-mini">
                              <MiniCard card={card} />
                            </div>
                            {flaggedLabel && (
                              <span
                                className="absolute -top-1 left-0 right-0 z-10 truncate rounded bg-amber-500/95 px-1 py-0.5 text-[9px] font-extrabold uppercase tracking-tight text-slate-950 shadow"
                                data-testid={`tray-card-flag-${key}`}
                              >
                                {flaggedLabel}
                              </span>
                            )}
                            <span className="builder-tray-qty">×{qty}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

              {/* Cost Curve Graph */}
              {!hideGraph && (
                <div
                  className={`builder-graph-card builder-graph-frozen ${editingDeck.side === 'P' ? 'side-p' : 'side-b'}`}
                  data-testid="builder-cost-graph"
                >
                  <CostCurveChart list={editingDeck.list} cards={displayCards} side={editingDeck.side} compact showTypeCounts />
                </div>
              )}
            </div>

            {/* Right pane on landscape (~63% width): pinned filters + scrolling card grid */}
            <div className="builder-right-pane">
              <div className={`builder-collection-bar ${!hideGraph ? 'has-graph' : 'no-graph'}`}>
                <div className={`builder-col-controls ${!hideGraph ? 'is-stacked' : 'is-compact'}`}>
                  <div className="builder-collection-heading">
                    <span className="builder-collection-label">Collection</span>
                    <div className="builder-collection-meta-right">
                      {!hideGraph && activeFilterCount > 0 && (
                        <button
                          type="button"
                          className="col-clear-btn is-heading-clear"
                          data-testid="filter-btn-clear"
                          onClick={() => setFilters(EMPTY_FILTERS)}
                        >
                          Clear
                        </button>
                      )}
                      <span className="builder-collection-count" data-testid="collection-count">
                        {filteredCards.length} {filteredCards.length === 1 ? 'card' : 'cards'}
                      </span>
                    </div>
                  </div>

                  {renderFilterBar(!hideGraph, hideGraph)}
                </div>

                {/* Slide-down multi-select drawer beneath the filter bar */}
                <div className="builder-drawer-slot">
                  {renderFilterDrawer()}
                </div>
              </div>

              {/* Independently scrolling Collection card list */}
              <div ref={setBuilderScrollEl} className="col-scroll-body builder-cards-scroll" data-testid="builder-cards-scroll">
                <div
                  className={cardViewMode === 'full' ? 'col-cards-grid-2 builder-grid-2' : 'col-cards-grid-4 builder-grid-4'}
                  data-testid="builder-card-grid"
                  data-view-mode={cardViewMode}
                >
              {filteredCards.length === 0 ? (
                <div className="collection-empty">
                  No cards match your current filters.
                </div>
              ) : (
                filteredCards.map(({ key, card }, idx) => {
                  const qty = deckCountMap.get(key) || 0;
                  const maxCopies = editingRules.maxCopies;
                  const atMax = qty >= maxCopies;
                  return (
                    <div
                      key={key}
                      className={`builder-card-cell ${cardViewMode === 'full' ? 'is-full-view' : ''} ${qty > 0 ? 'in-deck' : ''} ${atMax ? 'at-max' : ''}`}
                      data-card-key={key}
                    >
                      <button
                        type="button"
                        className={`col-card-slot builder-card-tap ${cardViewMode === 'full' ? 'is-full-view' : ''}`}
                        aria-label={`Add ${card.name} (${qty} of ${maxCopies} in deck)`}
                        onPointerDown={() => startLongPress(key)}
                        onPointerUp={clearLongPress}
                        onPointerCancel={clearLongPress}
                        onPointerLeave={clearLongPress}
                        onClick={() => {
                          if (lpFiredRef.current) {
                            lpFiredRef.current = false;
                            return;
                          }
                          if (atMax) {
                            const holdMs = lpDownAtRef.current > 0 ? Date.now() - lpDownAtRef.current : 0;
                            if (holdMs >= 260) return;
                            clearMaxCardErrTimer();
                            const msg =
                              maxCopies === 1
                                ? `Max 1 copy of ${card.name} in Singleton.`
                                : `Max ${maxCopies} copies of ${card.name}.`;
                            maxCardErrTimerRef.current = setTimeout(() => {
                              maxCardErrTimerRef.current = null;
                              playUiError();
                              onNotify(msg);
                            }, 160);
                            return;
                          }
                          clearMaxCardErrTimer();
                          setSavedStandardList(null);
                          setEditingDeck((prev) =>
                            prev
                              ? { ...prev, list: addCardToDeck(prev.list, key, prev.side, activeCards, prev.format) }
                              : null
                          );
                        }}
                      >
                        {cardViewMode === 'full' ? (
                          <VirtualFullCard
                            card={card}
                            hub={builderViewportHub}
                            initialVisible={idx < 24}
                          />
                        ) : (
                          <MiniCard card={card} />
                        )}
                        {qty > 0 && (
                          <span className="builder-qty-badge" data-testid={`qty-${key}`}>
                            ×{qty}
                          </span>
                        )}
                      </button>

                      <div className="builder-card-controls">
                        <button
                          type="button"
                          className="builder-step-btn"
                          data-testid={`dec-${key}`}
                          aria-label={`Remove one ${card.name}`}
                          disabled={qty <= 0}
                          onClick={() => {
                            setSavedStandardList(null);
                            setEditingDeck((prev) =>
                              prev
                                ? { ...prev, list: removeCardFromDeck(prev.list, key, prev.side, displayCards, prev.format) }
                                : null
                            );
                          }}
                        >
                          −
                        </button>
                        <span className="builder-step-count">
                          {qty}/{maxCopies}
                        </span>
                        <button
                          type="button"
                          className="builder-step-btn"
                          data-testid={`inc-${key}`}
                          aria-label={`Add one ${card.name}`}
                          disabled={atMax}
                          onClick={() => {
                            setSavedStandardList(null);
                            setEditingDeck((prev) =>
                              prev
                                ? { ...prev, list: addCardToDeck(prev.list, key, prev.side, activeCards, prev.format) }
                                : null
                            );
                          }}
                        >
                          +
                        </button>
                        <button
                          type="button"
                          className="builder-info-btn"
                          aria-label={`Inspect ${card.name}`}
                          title="Inspect full card"
                          onClick={() => setZoomKey(key)}
                        >
                          i
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FullCard Zoom Modal with glossary & bottom < / > navigation */}
      {zoomKey && displayCards[zoomKey] && (
        <ZoomModal
          cardKey={zoomKey}
          cards={displayCards}
          zIndex={410}
          canPrev={zoomIndex > 0}
          canNext={zoomIndex >= 0 && zoomIndex < filteredCards.length - 1}
          onPrev={() => {
            if (zoomIndex > 0) setZoomKey(filteredCards[zoomIndex - 1].key);
          }}
          onNext={() => {
            if (zoomIndex >= 0 && zoomIndex < filteredCards.length - 1) {
              setZoomKey(filteredCards[zoomIndex + 1].key);
            }
          }}
          contextLabel={zoomIndex >= 0 ? `${zoomIndex + 1} / ${filteredCards.length}` : undefined}
          onClose={() => setZoomKey(null)}
        />
      )}

      {/* Share Deck Modal */}
      {shareTarget && (
        <DeckShareModal
          deck={shareTarget}
          cards={displayCards}
          onClose={() => setShareTarget(null)}
          onNotify={onNotify}
        />
      )}

      {/* Import Deck Modal */}
      {importOpen && (
        <DeckImportModal
          initialText={importPrefill}
          cards={displayCards}
          onImport={handleImportLoaded}
          onClose={() => {
            setImportOpen(false);
            setImportPrefill('');
          }}
        />
      )}
      {/* Unsaved Changes Confirmation Modal */}
      {unsavedPromptOpen && editingDeck && (
        <div
          className="modal-backdrop audio-modal-backdrop"
          style={{ zIndex: 430 }}
          role="dialog"
          aria-modal="true"
          aria-label="Unsaved deck changes"
          data-testid="unsaved-changes-modal"
          onClick={() => {
            playUiPopupLeave();
            setUnsavedPromptOpen(false);
          }}
        >
          <div className="match-menu-box unsaved-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="match-menu-head">
              <h2>Unsaved Changes</h2>
            </div>
            <p className="match-menu-confirm-copy">
              You have unsaved changes to <strong>{editingDeck.name || 'this deck'}</strong>. Save them before leaving?
            </p>
            <div className="match-menu-actions">
              <button
                type="button"
                className="match-menu-btn is-primary"
                data-testid="btn-unsaved-save"
                onClick={() => {
                  playUiPopupLeave();
                  handleSaveCurrentDeck(false);
                  exitDeckEditorNow();
                }}
              >
                {editingDeck.builtIn ? 'Save Copy' : 'Save Changes'}
              </button>
              <button
                type="button"
                className="match-menu-btn is-danger"
                data-testid="btn-unsaved-discard"
                onClick={() => {
                  playUiPopupLeave();
                  exitDeckEditorNow();
                }}
              >
                Discard
              </button>
              <button
                type="button"
                className="match-menu-btn is-secondary"
                data-testid="btn-unsaved-cancel"
                onClick={() => {
                  playUiPopupLeave();
                  setUnsavedPromptOpen(false);
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Deck Confirmation Modal */}
      {confirmDelete && editingDeck && !editingDeck.builtIn && !editingDeck.isNew && (
        <div
          className="modal-backdrop audio-modal-backdrop"
          style={{ zIndex: 430 }}
          role="dialog"
          aria-modal="true"
          aria-label="Delete deck confirmation"
          data-testid="delete-deck-modal"
          onClick={() => {
            playUiPopupLeave();
            setConfirmDelete(false);
          }}
        >
          <div className="match-menu-box unsaved-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="match-menu-head">
              <h2>Delete Deck</h2>
            </div>
            <p className="match-menu-confirm-copy">
              Delete <strong>{editingDeck.name || 'this deck'}</strong> permanently?
            </p>
            <div className="match-menu-actions">
              <button
                type="button"
                className="match-menu-btn is-danger"
                data-testid="btn-confirm-delete-deck"
                onClick={() => {
                  playUiPopupLeave();
                  onDeleteUserDeck(editingDeck.id);
                  exitDeckEditorNow();
                  onNotify('Deck deleted.');
                }}
              >
                Delete Deck
              </button>
              <button
                type="button"
                className="match-menu-btn is-secondary"
                onClick={() => {
                  playUiPopupLeave();
                  setConfirmDelete(false);
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
