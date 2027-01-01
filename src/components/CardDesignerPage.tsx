import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  Check,
  Copy,
  Download,
  FolderOpen,
  ImagePlus,
  Library,
  Minus,
  Plus,
  RotateCcw,
  Save,
  Search,
  Share2,
  Smile,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  publicCards,
  type CardType,
  type Rarity,
  type Side,
  type SigilType,
  type TraitKind,
} from '../game/cards';
import { EXPANSION_YEARS, type ExpansionYear } from '../game/expansionYears';
import {
  BirdEggSvg,
  BirdSilhouetteSvg,
  FullCard,
  InlineAtkIcon,
  InlineHpIcon,
  MiniCard,
  PigSilhouetteSvg,
  PigSnoutSvg,
  TraitIcon,
} from './CardVisuals';
import { isWardOneValue } from '../utils/cardText';
import {
  ABILITY_INSERT_SNIPPETS,
  CARD_EMOJI_CATEGORIES,
  CARD_TEXT_MAX_LENGTH,
  DEFAULT_ART_CROP,
  SYMBOL_INSERT_SNIPPETS,
  TRAIT_INSERT_SNIPPETS,
  compressUploadedImage,
  createBlankCustomCard,
  createCustomCardFromCatalog,
  customCardToPublicCard,
  decodeCustomCardCode,
  encodeCustomCardCode,
  getCardTypeLabel,
  loadCustomCards,
  makeCustomCardId,
  saveCustomCards,
  type CustomCardRecord,
} from '../utils/customCardUtils';
import {
  playUiError,
  playUiPopupEnter,
  playUiPopupLeave,
  playUiTabSelect,
} from '../utils/audio';

interface CardDesignerPageProps {
  visible: boolean;
  onClose: () => void;
  onNotify?: (msg: string) => void;
}

const ALL_TRAITS: { kind: Exclude<TraitKind, 'ward'>; label: string }[] = [
  { kind: 'piercing', label: 'Piercing' },
  { kind: 'guard', label: 'Guard' },
  { kind: 'repel', label: 'Repel' },
  { kind: 'shielded', label: 'Shielded' },
  { kind: 'bubble', label: 'Bubble' },
  { kind: 'lifesteal', label: 'Lifesteal' },
];

const ART_BG_SWATCHES = [
  { label: 'None (Transparent)', hex: 'transparent' },
  { label: 'White', hex: '#ffffff' },
  { label: 'Warm Cream', hex: '#fff9ed' },
  { label: 'Sky Mist', hex: '#e8f6ff' },
  { label: 'Meadow Tint', hex: '#edf8ee' },
  { label: 'Twilight', hex: '#1e293b' },
];

const CATALOG_MAP = publicCards();
const CATALOG_LIST = Object.entries(CATALOG_MAP)
  .filter(([, c]) => !c.token)
  .sort((a, b) => a[1].name.localeCompare(b[1].name));

interface StatStepperInputProps {
  id: string;
  value: number;
  min: number;
  max?: number;
  disabled?: boolean;
  ariaLabel: string;
  testId?: string;
  resetKey: string;
  onChange: (nextValue: number) => void;
}

function StatStepperInput({
  id,
  value,
  min,
  max = 99,
  disabled = false,
  ariaLabel,
  testId,
  resetKey,
  onChange,
}: StatStepperInputProps) {
  const [isEmpty, setIsEmpty] = useState(false);
  const lastCommittedRef = useRef(value);

  useEffect(() => {
    setIsEmpty(false);
    lastCommittedRef.current = value;
  }, [resetKey]);

  useEffect(() => {
    if (disabled) {
      setIsEmpty(false);
      lastCommittedRef.current = value;
      return;
    }
    if (value !== lastCommittedRef.current) {
      setIsEmpty(false);
      lastCommittedRef.current = value;
    }
  }, [value, disabled]);

  const effectiveVal = isEmpty ? min : value;

  const stepBy = (delta: number) => {
    if (disabled) return;
    const next = Math.max(min, Math.min(max, effectiveVal + delta));
    if (next === effectiveVal && !isEmpty) return;
    playUiTabSelect();
    setIsEmpty(false);
    lastCommittedRef.current = next;
    onChange(next);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    const digits = e.target.value.replace(/\D/g, '');
    if (digits === '') {
      setIsEmpty(true);
      lastCommittedRef.current = min;
      if (value !== min) onChange(min);
      return;
    }
    const parsed = parseInt(digits, 10);
    if (!Number.isFinite(parsed) || parsed < min) {
      setIsEmpty(true);
      lastCommittedRef.current = min;
      if (value !== min) onChange(min);
      return;
    }
    const clamped = Math.max(min, Math.min(max, parsed));
    setIsEmpty(false);
    lastCommittedRef.current = clamped;
    onChange(clamped);
  };

  return (
    <div className={`cd-stepper ${disabled ? 'is-disabled' : ''}`}>
      <button
        type="button"
        className="cd-stepper-btn"
        aria-label={`Decrease ${ariaLabel}`}
        disabled={disabled || effectiveVal <= min}
        onClick={() => stepBy(-1)}
      >
        <Minus size={14} strokeWidth={2.75} />
      </button>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        className="cd-stepper-input"
        aria-label={ariaLabel}
        disabled={disabled}
        value={disabled ? String(value) : isEmpty ? '' : String(value)}
        placeholder={String(min)}
        data-testid={testId}
        onChange={handleInputChange}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            stepBy(1);
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            stepBy(-1);
          }
        }}
      />
      <button
        type="button"
        className="cd-stepper-btn"
        aria-label={`Increase ${ariaLabel}`}
        disabled={disabled || effectiveVal >= max}
        onClick={() => stepBy(1)}
      >
        <Plus size={14} strokeWidth={2.75} />
      </button>
    </div>
  );
}

export function CardDesignerPage({ visible, onClose, onNotify }: CardDesignerPageProps) {
  const [gallery, setGallery] = useState<CustomCardRecord[]>(() => loadCustomCards());
  const [draft, setDraft] = useState<CustomCardRecord>(() => {
    const saved = loadCustomCards();
    return saved[0] ? { ...saved[0] } : createBlankCustomCard('B', 'unit');
  });

  const [previewMode, setPreviewMode] = useState<'full' | 'mini'>('full');
  const [emojiCatIdx, setEmojiCatIdx] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragOverUpload, setDragOverUpload] = useState(false);

  // Modals
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [cloneOpen, setCloneOpen] = useState(false);
  const [cloneQuery, setCloneQuery] = useState('');
  const [importCodeText, setImportCodeText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const exportCardRef = useRef<HTMLDivElement | null>(null);
  const panDragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    stageW: number;
    stageH: number;
  } | null>(null);

  const publicPreview = useMemo(() => customCardToPublicCard(draft), [draft]);
  const activeCustomImage = draft.artMode === 'image' ? draft.imageDataUrl : null;
  const shareBundle = useMemo(() => encodeCustomCardCode(draft), [draft]);

  const isSavedInGallery = useMemo(
    () => gallery.some((c) => c.id === draft.id),
    [gallery, draft.id]
  );

  const filteredCatalog = useMemo(() => {
    const q = cloneQuery.trim().toLowerCase();
    if (!q) return CATALOG_LIST.slice(0, 48);
    return CATALOG_LIST.filter(
      ([, c]) => c.name.toLowerCase().includes(q) || c.text.toLowerCase().includes(q)
    ).slice(0, 60);
  }, [cloneQuery]);

  const updateDraft = useCallback(
    <K extends keyof CustomCardRecord>(key: K, value: CustomCardRecord[K]) => {
      setDraft((prev) => ({ ...prev, [key]: value, updatedAt: Date.now() }));
    },
    []
  );

  const updateCrop = useCallback(
    (patch: Partial<CustomCardRecord['artCrop']>) => {
      setDraft((prev) => ({
        ...prev,
        artCrop: { ...prev.artCrop, ...patch },
        updatedAt: Date.now(),
      }));
    },
    []
  );

  const handleToggleTrait = useCallback((trait: Exclude<TraitKind, 'ward'>) => {
    playUiTabSelect();
    setDraft((prev) => {
      const has = prev.traits.includes(trait);
      const next = has ? prev.traits.filter((t) => t !== trait) : [...prev.traits, trait];
      return { ...prev, traits: next, updatedAt: Date.now() };
    });
  }, []);

  const handleSetWardMode = useCallback((mode: '1' | 'special') => {
    playUiTabSelect();
    setDraft((prev) => {
      const hasWard = prev.traits.includes('ward');
      const curIsOne = hasWard && isWardOneValue(prev.wardCost);
      const curMode: 'off' | '1' | 'special' = !hasWard ? 'off' : curIsOne ? '1' : 'special';
      if (curMode === mode) {
        return {
          ...prev,
          traits: prev.traits.filter((t) => t !== 'ward'),
          wardCost: undefined,
          updatedAt: Date.now(),
        };
      }
      const nextTraits = hasWard ? prev.traits : [...prev.traits, 'ward' as TraitKind];
      const nextWardCost =
        mode === '1'
          ? '1'
          : prev.wardCost?.trim() && !isWardOneValue(prev.wardCost)
            ? prev.wardCost
            : 'special';
      return { ...prev, traits: nextTraits, wardCost: nextWardCost, updatedAt: Date.now() };
    });
  }, []);

  const handleSideChange = useCallback((nextSide: Side) => {
    playUiTabSelect();
    setDraft((prev) => {
      const swapDefaultEmoji =
        (prev.emoji === '🐦' && nextSide === 'P') || (prev.emoji === '🐷' && nextSide === 'B');
      return {
        ...prev,
        side: nextSide,
        emoji: swapDefaultEmoji ? (nextSide === 'P' ? '🐷' : '🐦') : prev.emoji,
        updatedAt: Date.now(),
      };
    });
  }, []);

  const handleTypeChange = useCallback((nextType: CardType) => {
    playUiTabSelect();
    setDraft((prev) => ({
      ...prev,
      type: nextType,
      atk: nextType === 'unit' ? (prev.atk ?? 2) : null,
      hp: nextType === 'unit' ? (prev.hp ?? 2) : null,
      traits: nextType === 'unit' ? prev.traits : [],
      updatedAt: Date.now(),
    }));
  }, []);

  // Insert abilities, traits, or inline symbols directly at the textarea cursor
  const insertAtCursor = useCallback((snippet: string) => {
    playUiTabSelect();
    const el = textareaRef.current;
    setDraft((prev) => {
      const text = prev.text;
      const start = el ? el.selectionStart ?? text.length : text.length;
      const end = el ? el.selectionEnd ?? text.length : text.length;
      const before = text.slice(0, start);
      const after = text.slice(end);
      const needsLeadSpace = before.length > 0 && !/[\s(\["']$/.test(before);
      const needsTrailSpace =
        after.length > 0 && !/^[\s.,!?;:)\]"']/.test(after) && !snippet.endsWith(' ');
      const inserted = `${needsLeadSpace ? ' ' : ''}${snippet}${needsTrailSpace ? ' ' : ''}`;
      const nextText = `${before}${inserted}${after}`.slice(0, CARD_TEXT_MAX_LENGTH);
      const nextPos = Math.min(nextText.length, start + inserted.length);

      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
          textareaRef.current.setSelectionRange(nextPos, nextPos);
        }
      });

      return { ...prev, text: nextText, updatedAt: Date.now() };
    });
  }, []);

  // Interactive drag-to-pan directly on the FullCard art frame
  const handleArtPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (draft.artMode !== 'image' || !draft.imageDataUrl) return;
      e.preventDefault();
      const rect = e.currentTarget.getBoundingClientRect();
      panDragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        origX: draft.artCrop.x,
        origY: draft.artCrop.y,
        stageW: Math.max(rect.width, 60),
        stageH: Math.max(rect.height, 60),
      };
    },
    [draft.artCrop.x, draft.artCrop.y, draft.artMode, draft.imageDataUrl]
  );

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = panDragRef.current;
      if (!drag) return;
      const dxPct = ((e.clientX - drag.startX) / drag.stageW) * 100;
      const dyPct = ((e.clientY - drag.startY) / drag.stageH) * 100;
      const nextX = Math.max(-50, Math.min(50, Math.round(drag.origX + dxPct)));
      const nextY = Math.max(-50, Math.min(50, Math.round(drag.origY + dyPct)));
      setDraft((prev) => ({
        ...prev,
        artCrop: { ...prev.artCrop, x: nextX, y: nextY },
      }));
    };
    const onUp = () => {
      panDragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  const handleImageFile = useCallback(
    async (file: File | null | undefined) => {
      if (!file) return;
      setUploadError(null);
      try {
        const dataUrl = await compressUploadedImage(file);
        setDraft((prev) => ({
          ...prev,
          artMode: 'image',
          imageDataUrl: dataUrl,
          artCrop: { ...prev.artCrop, scale: 1, x: 0, y: 0 },
          updatedAt: Date.now(),
        }));
        onNotify?.('Artwork uploaded — drag card art or use sliders to crop');
      } catch (err) {
        playUiError();
        setUploadError(err instanceof Error ? err.message : 'Failed to load image.');
      }
    },
    [onNotify]
  );

  const handleSaveToGallery = useCallback(() => {
    const stamped: CustomCardRecord = { ...draft, updatedAt: Date.now() };
    const nextList = [stamped, ...gallery.filter((c) => c.id !== stamped.id)];
    const res = saveCustomCards(nextList);
    if (!res.ok) {
      playUiError();
      onNotify?.(res.error || 'Could not save card locally');
      return;
    }
    playUiTabSelect();
    setGallery(nextList);
    setDraft(stamped);
    onNotify?.(`Saved "${stamped.name || 'Untitled Card'}" to My Cards`);
  }, [draft, gallery, onNotify]);

  const handleDeleteFromGallery = useCallback(
    (id: string) => {
      playUiTabSelect();
      const nextList = gallery.filter((c) => c.id !== id);
      saveCustomCards(nextList);
      setGallery(nextList);
      onNotify?.('Card deleted from gallery');
    },
    [gallery, onNotify]
  );

  const handleDuplicateCard = useCallback(
    (card: CustomCardRecord) => {
      const copy: CustomCardRecord = {
        ...card,
        id: makeCustomCardId(),
        name: `${card.name} Copy`.slice(0, 36),
        updatedAt: Date.now(),
      };
      const nextList = [copy, ...gallery];
      const res = saveCustomCards(nextList);
      if (res.ok) {
        playUiPopupLeave();
        setGallery(nextList);
        setDraft(copy);
        setGalleryOpen(false);
        onNotify?.(`Duplicated "${card.name}"`);
      } else {
        playUiError();
        onNotify?.(res.error || 'Storage full');
      }
    },
    [gallery, onNotify]
  );

  const handleExportPng = useCallback(async () => {
    if (!exportCardRef.current || exporting) return;
    playUiTabSelect();
    setExporting(true);
    try {
      const dataUrl = await toPng(exportCardRef.current, {
        cacheBust: true,
        pixelRatio: 3,
        backgroundColor: 'transparent',
      });
      const slug = (draft.name.trim() || 'custom-card')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const suffix = previewMode === 'mini' ? '-mini' : '';
      const a = document.createElement('a');
      a.download = `${slug || 'custom-card'}${suffix}.png`;
      a.href = dataUrl;
      a.click();
      onNotify?.(`Exported ${slug || 'custom-card'}${suffix}.png`);
    } catch {
      playUiError();
      onNotify?.('Could not export PNG — please try again');
    } finally {
      setExporting(false);
    }
  }, [draft.name, exporting, onNotify, previewMode]);

  const handleCopyShareCode = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(shareBundle.code);
      playUiTabSelect();
      setCopiedCode(true);
      onNotify?.('Card share code copied');
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      playUiError();
      onNotify?.('Select and copy the code manually');
    }
  }, [onNotify, shareBundle.code]);

  const handleImportCode = useCallback(() => {
    setImportError(null);
    const res = decodeCustomCardCode(importCodeText);
    if (!res.ok || !res.card) {
      playUiError();
      setImportError(res.error || 'Invalid card code.');
      return;
    }
    playUiPopupLeave();
    setDraft(res.card);
    setImportCodeText('');
    setShareOpen(false);
    onNotify?.(`Loaded "${res.card.name}" from share code`);
  }, [importCodeText, onNotify]);

  return (
    <section
      className={`cd-page ${visible ? 'is-visible' : ''} ${draft.side === 'P' ? 'theme-pigs' : ''}`.trim()}
      data-testid="card-designer-page"
      aria-label="Card Designer"
      aria-hidden={!visible}
    >
      {/* Top Bar */}
      <header className="cd-topbar">
        <button
          type="button"
          className="col-back-btn"
          data-testid="cd-btn-back"
          onClick={onClose}
        >
          ‹ Menu
        </button>
        <h1 className="col-page-title">Card Designer</h1>
        <button
          type="button"
          className="col-top-action-btn"
          data-testid="cd-btn-gallery"
          onClick={() => {
            playUiPopupEnter();
            setGalleryOpen(true);
          }}
        >
          <FolderOpen size={15} className="cd-btn-ico" />
          My Cards ({gallery.length})
        </button>
      </header>

      {/* Main Responsive Two-Column Studio */}
      <div className="cd-workspace">
        {/* Left: Anchored Standard-Template Preview Stage */}
        <aside className="cd-preview-pane">
          <div className="cd-preview-head">
            <div className="cd-preview-meta">
              <span>{draft.side === 'B' ? 'Birds' : 'Pigs'}</span>
              <span aria-hidden="true">·</span>
              <span>{getCardTypeLabel(draft.type, draft.side)}</span>
              <span aria-hidden="true">·</span>
              <span>{draft.token ? 'Token' : draft.rarity === 'L' ? 'Legendary' : draft.rarity === 'R' ? 'Rare' : 'Common'}</span>
            </div>

            <div className="cd-seg-mini" role="group" aria-label="Preview size">
              <button
                type="button"
                className={previewMode === 'full' ? 'is-on' : ''}
                data-testid="cd-preview-full"
                onClick={() => {
                  playUiTabSelect();
                  setPreviewMode('full');
                }}
              >
                Full Card
              </button>
              <button
                type="button"
                className={previewMode === 'mini' ? 'is-on' : ''}
                data-testid="cd-preview-mini"
                onClick={() => {
                  playUiTabSelect();
                  setPreviewMode('mini');
                }}
              >
                Simple View
              </button>
            </div>
          </div>

          <div className="cd-preview-mat">
            {previewMode === 'full' ? (
              <div className="cd-full-card-frame" data-testid="cd-live-full-card">
                <FullCard
                  card={publicPreview}
                  customImage={activeCustomImage}
                  artCrop={draft.artCrop}
                  artDraggable={draft.artMode === 'image' && !!draft.imageDataUrl}
                  onArtPointerDown={handleArtPointerDown}
                />
              </div>
            ) : (
              <div className="cd-mini-card-frame" data-testid="cd-live-mini-card">
                <MiniCard
                  card={publicPreview}
                  noCost={draft.token}
                  customImage={activeCustomImage}
                  artCrop={draft.artCrop}
                />
              </div>
            )}

            {previewMode === 'full' && draft.artMode === 'image' && draft.imageDataUrl && (
              <div className="cd-drag-tip">Drag directly on the card artwork to reposition</div>
            )}
          </div>

          {/* Primary Actions */}
          <div className="cd-action-grid">
            <button
              type="button"
              className="cd-action-btn is-primary"
              data-testid="cd-btn-save"
              onClick={handleSaveToGallery}
            >
              <Save size={16} />
              {isSavedInGallery ? 'Update Saved' : 'Save Card'}
            </button>

            <button
              type="button"
              className="cd-action-btn is-export"
              data-testid="cd-btn-export-png"
              disabled={exporting}
              onClick={() => void handleExportPng()}
            >
              <Download size={16} />
              {exporting ? 'Exporting…' : 'Export PNG'}
            </button>

            <button
              type="button"
              className="cd-action-btn"
              data-testid="cd-btn-share"
              onClick={() => {
                playUiPopupEnter();
                setImportError(null);
                setShareOpen(true);
              }}
            >
              <Share2 size={16} />
              Share / Import
            </button>

            <button
              type="button"
              className="cd-action-btn"
              data-testid="cd-btn-clone"
              onClick={() => {
                playUiPopupEnter();
                setCloneQuery('');
                setCloneOpen(true);
              }}
            >
              <Library size={16} />
              Clone Official
            </button>

            <button
              type="button"
              className="cd-action-btn cd-action-span"
              data-testid="cd-btn-new"
              onClick={() => {
                playUiTabSelect();
                setDraft(createBlankCustomCard(draft.side, 'unit'));
                onNotify?.('Started a fresh custom card');
              }}
            >
              <Plus size={16} />
              New Blank Card
            </button>
          </div>
        </aside>

        {/* Right: Structured Card Editor Panel */}
        <div className="cd-editor-pane">
          {/* Section 1: Identity & Dropdowns */}
          <div className="cd-section">
            <div className="cd-section-head">
              <h2>Card Identity</h2>
              <label className="cd-inline-check">
                <input
                  type="checkbox"
                  checked={draft.token}
                  data-testid="cd-check-token"
                  onChange={(e) => {
                    playUiTabSelect();
                    updateDraft('token', e.target.checked);
                  }}
                />
                <span>Token Card</span>
              </label>
            </div>

            <div className="cd-side-row" role="group" aria-label="Faction side">
              <button
                type="button"
                className={`cd-side-btn ${draft.side === 'B' ? 'is-on is-bird' : ''}`}
                data-testid="cd-side-birds"
                onClick={() => handleSideChange('B')}
              >
                <BirdSilhouetteSvg className="cd-side-sil" />
                <span>Birds (Eggs)</span>
              </button>
              <button
                type="button"
                className={`cd-side-btn ${draft.side === 'P' ? 'is-on is-pig' : ''}`}
                data-testid="cd-side-pigs"
                onClick={() => handleSideChange('P')}
              >
                <PigSilhouetteSvg className="cd-side-sil" />
                <span>Pigs (Snouts)</span>
              </button>
            </div>

            <div className="cd-form-grid">
              <label className="cd-field cd-field-full">
                <span>Card Name</span>
                <input
                  type="text"
                  maxLength={36}
                  value={draft.name}
                  data-testid="cd-input-name"
                  placeholder="Enter card name"
                  onChange={(e) => updateDraft('name', e.target.value)}
                />
              </label>

              <label className="cd-field">
                <span>Rarity</span>
                <select
                  value={draft.rarity}
                  disabled={draft.token}
                  data-testid="cd-select-rarity"
                  onChange={(e) => {
                    playUiTabSelect();
                    updateDraft('rarity', e.target.value as Rarity);
                  }}
                >
                  <option value="C">Common</option>
                  <option value="R">Rare</option>
                  <option value="L">Legendary</option>
                </select>
              </label>

              <label className="cd-field">
                <span>Card Type</span>
                <select
                  value={draft.type}
                  data-testid="cd-select-type"
                  onChange={(e) => handleTypeChange(e.target.value as CardType)}
                >
                  <option value="unit">{draft.side === 'B' ? 'Bird' : 'Pig'}</option>
                  <option value="trick">Trick</option>
                  <option value="sigil">Sigil</option>
                </select>
              </label>

              <label className="cd-field cd-field-full">
                <span>Expansion Year</span>
                <select
                  value={draft.expansionYear}
                  disabled={draft.token}
                  data-testid="cd-select-expansion-year"
                  onChange={(e) => {
                    playUiTabSelect();
                    updateDraft('expansionYear', e.target.value as ExpansionYear);
                  }}
                >
                  {EXPANSION_YEARS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* Section 2: Cost & Stats */}
          <div className="cd-section">
            <div className="cd-section-head">
              <h2>Cost &amp; Stats</h2>
            </div>

            <div className={`cd-stats-grid ${draft.type === 'sigil' ? 'is-sigil' : ''}`.trim()}>
              <div className="cd-field">
                <label htmlFor="cd-input-cost" className="cd-field-label-ico">
                  {draft.side === 'B' ? (
                    <BirdEggSvg className="cd-lbl-egg" />
                  ) : (
                    <PigSnoutSvg className="cd-lbl-snout" />
                  )}
                  {draft.side === 'B' ? 'Egg Cost' : 'Snout Cost'}
                </label>
                <StatStepperInput
                  id="cd-input-cost"
                  min={0}
                  max={99}
                  disabled={draft.token}
                  value={draft.cost}
                  ariaLabel={draft.side === 'B' ? 'Egg Cost' : 'Snout Cost'}
                  testId="cd-input-cost"
                  resetKey={draft.id}
                  onChange={(next) => updateDraft('cost', next)}
                />
              </div>

              {draft.type === 'unit' && (
                <>
                  <div className="cd-field">
                    <label htmlFor="cd-input-atk" className="cd-field-label-ico">
                      <InlineAtkIcon className="cd-lbl-stat" />
                      Attack (Atk)
                    </label>
                    <StatStepperInput
                      id="cd-input-atk"
                      min={0}
                      max={99}
                      disabled={draft.atk === null}
                      value={draft.atk ?? 0}
                      ariaLabel="Attack (Atk)"
                      testId="cd-input-atk"
                      resetKey={draft.id}
                      onChange={(next) => updateDraft('atk', next)}
                    />
                  </div>

                  <div className="cd-field">
                    <label htmlFor="cd-input-hp" className="cd-field-label-ico">
                      <InlineHpIcon className="cd-lbl-stat" />
                      Health (Hp)
                    </label>
                    <StatStepperInput
                      id="cd-input-hp"
                      min={1}
                      max={99}
                      value={draft.hp ?? 1}
                      ariaLabel="Health (Hp)"
                      testId="cd-input-hp"
                      resetKey={draft.id}
                      onChange={(next) => updateDraft('hp', next)}
                    />
                  </div>
                </>
              )}

              {draft.type === 'sigil' && (
                <>
                  <label className="cd-field">
                    <span>Sigil Style</span>
                    <select
                      value={draft.sigilType}
                      data-testid="cd-select-sigil-type"
                      onChange={(e) => {
                        playUiTabSelect();
                        updateDraft('sigilType', e.target.value as SigilType);
                      }}
                    >
                      <option value="countdown">Countdown</option>
                      <option value="charge">Charge</option>
                      <option value="quest">Quest</option>
                    </select>
                  </label>

                  {draft.sigilType === 'countdown' && (
                    <div className="cd-field cd-sigil-val-field">
                      <label htmlFor="cd-input-countdown">Countdown</label>
                      <div className="cd-cd-row">
                        <StatStepperInput
                          id="cd-input-countdown"
                          min={1}
                          max={99}
                          disabled={draft.countdown === '∞'}
                          value={draft.countdown === '∞' ? 3 : draft.countdown}
                          ariaLabel="Countdown"
                          testId="cd-input-countdown"
                          resetKey={draft.id}
                          onChange={(next) => updateDraft('countdown', next)}
                        />
                        <button
                          type="button"
                          className={`cd-inf-btn ${draft.countdown === '∞' ? 'is-on' : ''}`}
                          title="Infinite countdown"
                          onClick={() => {
                            playUiTabSelect();
                            updateDraft('countdown', draft.countdown === '∞' ? 3 : '∞');
                          }}
                        >
                          ∞
                        </button>
                      </div>
                    </div>
                  )}

                  {draft.sigilType === 'charge' && (
                    <div className="cd-field cd-sigil-val-field">
                      <label htmlFor="cd-input-charges">Charges</label>
                      <StatStepperInput
                        id="cd-input-charges"
                        min={1}
                        max={99}
                        value={draft.charges}
                        ariaLabel="Charges"
                        testId="cd-input-charges"
                        resetKey={draft.id}
                        onChange={(next) => updateDraft('charges', next)}
                      />
                    </div>
                  )}
                </>
              )}
            </div>

            {draft.type === 'unit' && (
              <div className="cd-unit-extras">
                <label className="cd-inline-check">
                  <input
                    type="checkbox"
                    checked={draft.atk === null}
                    data-testid="cd-check-no-atk"
                    onChange={(e) => {
                      playUiTabSelect();
                      updateDraft('atk', e.target.checked ? null : 2);
                    }}
                  />
                  <span>HP-only {draft.side === 'B' ? 'Bird' : 'Pig'} (hide Atk badge)</span>
                </label>

                <div className="cd-traits-picker">
                  <span className="cd-sub-label">Card Frame Traits</span>
                  <div className="cd-trait-btn-row">
                    {ALL_TRAITS.map((tr) => {
                      const active = draft.traits.includes(tr.kind);
                      return (
                        <button
                          key={tr.kind}
                          type="button"
                          className={`cd-trait-toggle is-${tr.kind} ${active ? 'is-on' : ''}`}
                          aria-pressed={active}
                          data-testid={`cd-trait-${tr.kind}`}
                          onClick={() => handleToggleTrait(tr.kind)}
                        >
                          <TraitIcon trait={tr.kind} inline className="cd-trait-mini-ico" />
                          <span>{tr.label}</span>
                        </button>
                      );
                    })}
                    {(() => {
                      const hasWard = draft.traits.includes('ward');
                      const wardOneActive = hasWard && isWardOneValue(draft.wardCost);
                      const wardSpecialActive = hasWard && !wardOneActive;
                      return (
                        <>
                          <button
                            type="button"
                            className={`cd-trait-toggle is-ward ${wardOneActive ? 'is-on' : ''}`}
                            aria-pressed={wardOneActive}
                            data-testid="cd-trait-ward-1"
                            onClick={() => handleSetWardMode('1')}
                          >
                            <TraitIcon trait="ward" wardBadge="1" className="cd-trait-mini-ico" />
                            <span>Ward 1</span>
                          </button>
                          <button
                            type="button"
                            className={`cd-trait-toggle is-ward ${wardSpecialActive ? 'is-on' : ''}`}
                            aria-pressed={wardSpecialActive}
                            data-testid="cd-trait-ward-special"
                            onClick={() => handleSetWardMode('special')}
                          >
                            <TraitIcon trait="ward" wardBadge="special" className="cd-trait-mini-ico" />
                            <span>Ward ✦</span>
                          </button>
                        </>
                      );
                    })()}
                  </div>
                  {draft.traits.includes('ward') && !isWardOneValue(draft.wardCost) && (
                    <label className="cd-field cd-ward-cost-field">
                      <span>Custom Ward cost (also write it in Card Text, e.g. Ward 2. or Ward—discard a card.)</span>
                      <input
                        type="text"
                        maxLength={28}
                        value={draft.wardCost === 'special' ? '' : (draft.wardCost ?? '')}
                        data-testid="cd-input-ward-cost"
                        placeholder="Optional label (e.g. 2, discard a card, -2 hp)"
                        onChange={(e) => updateDraft('wardCost', e.target.value.trim() ? e.target.value : 'special')}
                      />
                    </label>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Section 3: Card Text & Rich Token Insertion Toolbar */}
          <div className="cd-section">
            <div className="cd-section-head">
              <h2>Card Text &amp; Symbols</h2>
              <span className="cd-char-count">
                {draft.text.length}/{CARD_TEXT_MAX_LENGTH}
              </span>
            </div>

            <textarea
              ref={textareaRef}
              className="cd-textarea"
              rows={3}
              maxLength={CARD_TEXT_MAX_LENGTH}
              value={draft.text}
              data-testid="cd-input-text"
              placeholder={
                draft.side === 'B'
                  ? 'Example: Play: Deal -2 hp to any target. Finale: gain 1 egg.'
                  : 'Example: Play: Deal -2 hp to any target. Give a Pig +1|+2.'
              }
              onChange={(e) => updateDraft('text', e.target.value.slice(0, CARD_TEXT_MAX_LENGTH))}
            />

            <div className="cd-insert-groups">
              <div className="cd-insert-group">
                <span className="cd-insert-label">Inline Symbols</span>
                <div className="cd-insert-row">
                  {SYMBOL_INSERT_SNIPPETS.map((sn) => (
                    <button
                      key={sn.label}
                      type="button"
                      className={`cd-ins-btn tone-${sn.tone}`}
                      title={sn.description}
                      data-testid={`cd-ins-${sn.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                      onClick={() => insertAtCursor(sn.insert)}
                    >
                      {sn.tone === 'atk' && <InlineAtkIcon className="cd-ins-svg" />}
                      {sn.tone === 'hp' && <InlineHpIcon className="cd-ins-svg" />}
                      {sn.tone === 'pair' && (
                        <>
                          <InlineAtkIcon className="cd-ins-svg" />
                          <InlineHpIcon className="cd-ins-svg" />
                        </>
                      )}
                      {sn.tone === 'egg' && <BirdEggSvg className="cd-ins-egg" />}
                      {sn.tone === 'snout' && <PigSnoutSvg className="cd-ins-snout" />}
                      <span>{sn.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="cd-insert-group">
                <span className="cd-insert-label">Inline Traits</span>
                <div className="cd-insert-row">
                  {TRAIT_INSERT_SNIPPETS.map((sn) => {
                    const traitKey = sn.label.toLowerCase() as TraitKind;
                    return (
                      <button
                        key={sn.label}
                        type="button"
                        className={`cd-ins-btn tone-${sn.tone}`}
                        title={sn.description}
                        data-testid={`cd-ins-trait-${traitKey}`}
                        onClick={() => insertAtCursor(sn.insert)}
                      >
                        <TraitIcon trait={traitKey} inline className="cd-ins-svg" />
                        <span>{sn.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="cd-insert-group">
                <span className="cd-insert-label">Color-Coded Abilities</span>
                <div className="cd-insert-row">
                  {ABILITY_INSERT_SNIPPETS.map((sn) => (
                    <button
                      key={sn.label}
                      type="button"
                      className={`cd-ins-btn tone-${sn.tone}`}
                      title={sn.description}
                      data-testid={`cd-ins-ability-${sn.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                      onClick={() => insertAtCursor(sn.insert)}
                    >
                      {sn.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Section 4: Artwork Studio (Upload + Crop OR Emoji Picker) */}
          <div className="cd-section">
            <div className="cd-section-head">
              <h2>Card Artwork</h2>
              <div className="cd-seg-mini" role="group" aria-label="Artwork mode">
                <button
                  type="button"
                  className={draft.artMode === 'image' ? 'is-on' : ''}
                  data-testid="cd-art-mode-image"
                  onClick={() => {
                    playUiTabSelect();
                    updateDraft('artMode', 'image');
                  }}
                >
                  <ImagePlus size={14} />
                  Upload Image
                </button>
                <button
                  type="button"
                  className={draft.artMode === 'emoji' ? 'is-on' : ''}
                  data-testid="cd-art-mode-emoji"
                  onClick={() => {
                    playUiTabSelect();
                    updateDraft('artMode', 'emoji');
                  }}
                >
                  <Smile size={14} />
                  Emoji Art
                </button>
              </div>
            </div>

            {draft.artMode === 'image' ? (
              <div className="cd-upload-panel">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="cd-hidden-file"
                  data-testid="cd-file-input"
                  onChange={(e) => {
                    void handleImageFile(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <div
                  className={`cd-dropzone ${dragOverUpload ? 'is-drag' : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverUpload(true);
                  }}
                  onDragLeave={() => setDragOverUpload(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverUpload(false);
                    void handleImageFile(e.dataTransfer.files?.[0]);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={20} />
                  <div>
                    <strong>{draft.imageDataUrl ? 'Replace Card Artwork' : 'Upload Card Artwork'}</strong>
                    <span>Click to browse or drop a PNG, JPG, or WebP image</span>
                  </div>
                </div>

                {uploadError && <div className="cd-error-line">{uploadError}</div>}

                {draft.imageDataUrl && (
                  <div className="cd-crop-controls" data-testid="cd-crop-controls">
                    <label className="cd-slider-row">
                      <span>Zoom</span>
                      <input
                        type="range"
                        min={0.5}
                        max={2.5}
                        step={0.05}
                        value={draft.artCrop.scale}
                        data-testid="cd-crop-zoom"
                        onChange={(e) => updateCrop({ scale: parseFloat(e.target.value) })}
                      />
                      <strong>{Math.round(draft.artCrop.scale * 100)}%</strong>
                    </label>

                    <label className="cd-slider-row">
                      <span>Pan X</span>
                      <input
                        type="range"
                        min={-50}
                        max={50}
                        step={1}
                        value={draft.artCrop.x}
                        onChange={(e) => updateCrop({ x: parseInt(e.target.value, 10) })}
                      />
                      <strong>{draft.artCrop.x}%</strong>
                    </label>

                    <label className="cd-slider-row">
                      <span>Pan Y</span>
                      <input
                        type="range"
                        min={-50}
                        max={50}
                        step={1}
                        value={draft.artCrop.y}
                        onChange={(e) => updateCrop({ y: parseInt(e.target.value, 10) })}
                      />
                      <strong>{draft.artCrop.y}%</strong>
                    </label>

                    <div className="cd-crop-btns">
                      <button
                        type="button"
                        className="cd-small-btn"
                        onClick={() => {
                          playUiTabSelect();
                          updateCrop({ scale: 1, x: 0, y: 0 });
                        }}
                      >
                        <RotateCcw size={14} />
                        Reset Crop
                      </button>
                      <button
                        type="button"
                        className="cd-small-btn is-danger"
                        onClick={() => {
                          playUiTabSelect();
                          setDraft((prev) => ({
                            ...prev,
                            imageDataUrl: null,
                            artMode: 'emoji',
                            artCrop: { ...DEFAULT_ART_CROP },
                          }));
                        }}
                      >
                        <Trash2 size={14} />
                        Remove Image
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="cd-emoji-panel">
                <div className="cd-emoji-cat-tabs">
                  {CARD_EMOJI_CATEGORIES.map((cat, idx) => (
                    <button
                      key={cat.label}
                      type="button"
                      className={emojiCatIdx === idx ? 'is-on' : ''}
                      onClick={() => {
                        playUiTabSelect();
                        setEmojiCatIdx(idx);
                      }}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
                <div className="cd-emoji-grid">
                  {CARD_EMOJI_CATEGORIES[emojiCatIdx].emojis.map((em) => (
                    <button
                      key={em}
                      type="button"
                      className={`cd-emoji-cell ${draft.emoji === em ? 'is-on' : ''}`}
                      onClick={() => {
                        playUiTabSelect();
                        updateDraft('emoji', em);
                      }}
                    >
                      {em}
                    </button>
                  ))}
                </div>
                <label className="cd-field cd-custom-emoji-field">
                  <span>Or type any custom emoji</span>
                  <input
                    type="text"
                    maxLength={8}
                    value={draft.emoji}
                    data-testid="cd-input-emoji"
                    onChange={(e) => updateDraft('emoji', e.target.value)}
                  />
                </label>
              </div>
            )}

            <div className="cd-bg-row">
              <span className="cd-sub-label">Art Backdrop</span>
              <div className="cd-swatch-row">
                {ART_BG_SWATCHES.map((sw) => {
                  const isNone = sw.hex === 'transparent';
                  return (
                    <button
                      key={sw.hex}
                      type="button"
                      className={`cd-swatch-btn ${isNone ? 'is-none' : ''} ${draft.artCrop.bg === sw.hex ? 'is-on' : ''}`.trim()}
                      style={isNone ? undefined : { backgroundColor: sw.hex }}
                      title={sw.label}
                      aria-label={`Set artwork backdrop to ${sw.label}`}
                      aria-pressed={draft.artCrop.bg === sw.hex}
                      onClick={() => {
                        playUiTabSelect();
                        updateCrop({ bg: sw.hex });
                      }}
                    >
                      {isNone && (
                        <svg
                          viewBox="0 0 24 24"
                          width="18"
                          height="18"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          aria-hidden="true"
                        >
                          <line x1="6" y1="6" x2="18" y2="18" />
                          <line x1="18" y1="6" x2="6" y2="18" />
                        </svg>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Off-screen fixed-dimension stage for consistently razor-sharp 3x PNG exports */}
      <div className="cd-export-staging" aria-hidden="true">
        <div
          ref={exportCardRef}
          className={`cd-export-card-box ${previewMode === 'mini' ? 'is-mini' : ''}`.trim()}
        >
          {previewMode === 'mini' ? (
            <MiniCard
              card={publicPreview}
              noCost={draft.token}
              customImage={activeCustomImage}
              artCrop={draft.artCrop}
            />
          ) : (
            <FullCard
              card={publicPreview}
              customImage={activeCustomImage}
              artCrop={draft.artCrop}
            />
          )}
        </div>
      </div>

      {/* Saved Custom Cards Gallery Modal */}
      {galleryOpen && (
        <div
          className="hpt-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Saved custom cards gallery"
          onClick={() => {
            playUiPopupLeave();
            setGalleryOpen(false);
          }}
        >
          <div
            className="cd-modal-card cd-gallery-modal"
            data-testid="cd-gallery-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cd-modal-head">
              <h3>My Custom Cards ({gallery.length})</h3>
            </div>

            <div className="cd-gallery-body">
              {gallery.length === 0 ? (
                <div className="cd-empty-state">
                  <p>No custom cards saved yet.</p>
                  <span>Build a card in the editor and tap Save Card to keep it in your local gallery.</span>
                </div>
              ) : (
                <div className="cd-gallery-grid">
                  {gallery.map((item) => {
                    const pub = customCardToPublicCard(item);
                    const isCurrent = item.id === draft.id;
                    return (
                      <div
                        key={item.id}
                        className={`cd-gallery-item ${isCurrent ? 'is-current' : ''}`}
                        data-testid={`cd-gallery-item-${item.id}`}
                      >
                        <button
                          type="button"
                          className="cd-gallery-thumb-btn"
                          onClick={() => {
                            playUiPopupLeave();
                            setDraft({ ...item });
                            setGalleryOpen(false);
                            onNotify?.(`Loaded "${item.name}"`);
                          }}
                        >
                          <div className="cd-gallery-mini-wrap">
                            <MiniCard
                              card={pub}
                              noCost={item.token}
                              customImage={item.artMode === 'image' ? item.imageDataUrl : null}
                              artCrop={item.artCrop}
                            />
                          </div>
                        </button>
                        <div className="cd-gallery-meta">
                          <div className="cd-gallery-title">{item.name || 'Untitled Card'}</div>
                          <div className="cd-gallery-sub">
                            {item.side === 'B' ? 'Birds' : 'Pigs'} · {getCardTypeLabel(item.type, item.side)} · {item.token ? 'Token' : `${item.cost} cost`}
                          </div>
                          <div className="cd-gallery-actions">
                            <button
                              type="button"
                              onClick={() => {
                                playUiPopupLeave();
                                setDraft({ ...item });
                                setGalleryOpen(false);
                              }}
                            >
                              Edit
                            </button>
                            <button type="button" onClick={() => handleDuplicateCard(item)}>
                              Duplicate
                            </button>
                            <button
                              type="button"
                              className="is-danger"
                              onClick={() => handleDeleteFromGallery(item.id)}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="cd-modal-foot">
              <button
                type="button"
                className="cd-action-btn"
                onClick={() => {
                  playUiPopupLeave();
                  setGalleryOpen(false);
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share & Import Card Code Modal */}
      {shareOpen && (
        <div
          className="hpt-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Share or import custom card code"
          onClick={() => {
            playUiPopupLeave();
            setShareOpen(false);
          }}
        >
          <div
            className="cd-modal-card cd-share-modal"
            data-testid="cd-share-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cd-modal-head">
              <h3>Share &amp; Import Card</h3>
            </div>

            <div className="cd-share-body">
              <div className="cd-share-block">
                <label htmlFor="cd-share-code-out">Current Card Share Code</label>
                <textarea
                  id="cd-share-code-out"
                  readOnly
                  rows={3}
                  value={shareBundle.code}
                  data-testid="cd-share-code-output"
                  onFocus={(e) => e.currentTarget.select()}
                />
                {shareBundle.omittedImage && (
                  <p className="cd-share-note">
                    Share codes include all stats, traits, text, and emoji. Use Export PNG to share your uploaded artwork image.
                  </p>
                )}
                <button
                  type="button"
                  className="cd-action-btn is-primary"
                  data-testid="cd-btn-copy-code"
                  onClick={() => void handleCopyShareCode()}
                >
                  {copiedCode ? <Check size={16} /> : <Copy size={16} />}
                  {copiedCode ? 'Copied Code' : 'Copy Share Code'}
                </button>
              </div>

              <div className="cd-share-divider" />

              <div className="cd-share-block">
                <label htmlFor="cd-share-code-in">Import a Friend&apos;s Card Code</label>
                <textarea
                  id="cd-share-code-in"
                  rows={3}
                  value={importCodeText}
                  data-testid="cd-share-code-input"
                  placeholder="Paste ABBP-CARD-1:... code here"
                  onChange={(e) => {
                    setImportCodeText(e.target.value);
                    setImportError(null);
                  }}
                />
                {importError && <div className="cd-error-line">{importError}</div>}
                <button
                  type="button"
                  className="cd-action-btn is-export"
                  data-testid="cd-btn-import-code"
                  onClick={handleImportCode}
                >
                  Load Card Code
                </button>
              </div>
            </div>

            <div className="cd-modal-foot">
              <button
                type="button"
                className="cd-action-btn"
                onClick={() => {
                  playUiPopupLeave();
                  setShareOpen(false);
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clone Official Card Modal */}
      {cloneOpen && (
        <div
          className="hpt-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Clone an official card"
          onClick={() => {
            playUiPopupLeave();
            setCloneOpen(false);
          }}
        >
          <div
            className="cd-modal-card cd-clone-modal"
            data-testid="cd-clone-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cd-modal-head">
              <h3>Clone Official Card</h3>
            </div>

            <div className="cd-clone-search">
              <Search size={16} />
              <input
                type="text"
                value={cloneQuery}
                placeholder="Search 590 official cards by name or ability…"
                onChange={(e) => setCloneQuery(e.target.value)}
              />
            </div>

            <div className="cd-clone-list">
              {filteredCatalog.map(([key, card]) => (
                <button
                  key={key}
                  type="button"
                  className="cd-clone-row"
                  onClick={() => {
                    playUiPopupLeave();
                    setDraft(createCustomCardFromCatalog(card));
                    setCloneOpen(false);
                    onNotify?.(`Cloned "${card.name}" into editor`);
                  }}
                >
                  <span className="cd-clone-emoji">{card.emoji}</span>
                  <span className="cd-clone-info">
                    <strong>{card.name}</strong>
                    <small>
                      {card.side === 'B' ? 'Birds' : 'Pigs'} · {getCardTypeLabel(card.type, card.side)} · {card.cost} cost
                      {card.type === 'unit' ? ` · ${card.atk ?? 0}|${card.hp ?? 0}` : ''}
                    </small>
                  </span>
                </button>
              ))}
              {filteredCatalog.length === 0 && (
                <div className="cd-empty-state">
                  <p>No official cards match &ldquo;{cloneQuery}&rdquo;.</p>
                </div>
              )}
            </div>

            <div className="cd-modal-foot">
              <button
                type="button"
                className="cd-action-btn"
                onClick={() => {
                  playUiPopupLeave();
                  setCloneOpen(false);
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
