import {
  formatExtraCost,
  parseWardInput,
  type CardType,
  type PublicCard,
  type Rarity,
  type Side,
  type SigilType,
  type TraitKind,
} from '../game/cards';
import {
  DEFAULT_EXPANSION_YEAR,
  EXPANSION_YEARS,
  type ExpansionYear,
} from '../game/expansionYears';
import { isWardOneValue } from './cardText';

export interface CustomCardArtCrop {
  scale: number; // 0.5 .. 2.5
  x: number;     // -50 .. 50 (percent translate)
  y: number;     // -50 .. 50 (percent translate)
  bg: string;    // hex background behind artwork
}

export interface CustomCardRecord {
  id: string;
  name: string;
  side: Side;
  type: CardType;
  rarity: Rarity;
  expansionYear: ExpansionYear;
  token: boolean;
  cost: number;
  atk: number | null;
  hp: number | null;
  sigilType: SigilType;
  countdown: number | '∞';
  charges: number;
  traits: TraitKind[];
  wardCost?: string;
  text: string;
  artMode: 'emoji' | 'image';
  emoji: string;
  imageDataUrl: string | null;
  artCrop: CustomCardArtCrop;
  updatedAt: number;
}

export const DEFAULT_ART_CROP: CustomCardArtCrop = {
  scale: 1,
  x: 0,
  y: 0,
  bg: 'transparent',
};

const STORAGE_KEY = 'abbp_custom_cards_v1';
const CODE_PREFIX = 'ABBP-CARD-1:';
const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export interface InsertSnippet {
  label: string;
  insert: string;
  tone:
    | 'purple'
    | 'trigger'
    | 'action'
    | 'green'
    | 'trait-piercing'
    | 'trait-guard'
    | 'trait-repel'
    | 'trait-shielded'
    | 'trait-bubble'
    | 'trait-lifesteal'
    | 'trait-ward'
    | 'atk'
    | 'hp'
    | 'pair'
    | 'egg'
    | 'snout';
  description: string;
}

export const ABILITY_INSERT_SNIPPETS: InsertSnippet[] = [
  { label: 'Play:', insert: 'Play: ', tone: 'purple', description: 'Single-use effect when played (purple)' },
  { label: 'Boost', insert: 'Boost 2 eggs: ', tone: 'purple', description: 'Optional extra cost on play (purple)' },
  { label: 'Surge', insert: 'Surge 6 eggs: ', tone: 'purple', description: 'Triggers on play if round peak reached X (purple)' },
  { label: 'Scout:', insert: 'Scout: ', tone: 'purple', description: 'Triggers on play if first card this round (purple)' },
  { label: 'Chain:', insert: 'Chain: ', tone: 'purple', description: 'Triggers on play if not first card this round (purple)' },
  { label: 'Rally:', insert: 'Rally: ', tone: 'trigger', description: 'Triggered rally ability (deep teal)' },
  { label: 'Finale:', insert: 'Finale: ', tone: 'trigger', description: 'Effect when destroyed before leaving play (deep teal)' },
  { label: 'Before combat:', insert: 'Before combat: ', tone: 'trigger', description: 'Triggers before lane combat (deep teal)' },
  { label: 'Auto-use:', insert: 'Auto-use: ', tone: 'trigger', description: 'Automatic charge sigil effect (deep teal)' },
  { label: 'Use:', insert: 'Use: ', tone: 'trigger', description: 'Activated charge sigil effect (deep teal)' },
  { label: 'Summon', insert: 'summon ', tone: 'action', description: 'Summon action keyword (burnt orange)' },
  { label: 'Bonus attack', insert: 'bonus attack', tone: 'action', description: 'Bonus attack action keyword (burnt orange)' },
  { label: 'Stun', insert: 'stun ', tone: 'action', description: 'Stun action keyword (burnt orange)' },
  { label: 'Recall', insert: 'recall ', tone: 'action', description: 'Recall action keyword (burnt orange)' },
  { label: 'Siphon', insert: 'Siphon 2 hp from ', tone: 'action', description: 'Deal damage and heal base up to starting Hp (burnt orange)' },
  { label: 'Quest:', insert: 'Quest: ', tone: 'green', description: 'Quest condition (green)' },
  { label: 'Reward:', insert: 'Reward: ', tone: 'green', description: 'Quest reward (green)' },
];

export const TRAIT_INSERT_SNIPPETS: InsertSnippet[] = [
  { label: 'Piercing', insert: 'Piercing', tone: 'trait-piercing', description: 'Inline Piercing icon + label' },
  { label: 'Guard', insert: 'Guard', tone: 'trait-guard', description: 'Inline Guard icon + label' },
  { label: 'Repel', insert: 'Repel', tone: 'trait-repel', description: 'Inline Repel icon + label' },
  { label: 'Shielded', insert: 'Shielded', tone: 'trait-shielded', description: 'Inline Shielded icon + label' },
  { label: 'Bubble', insert: 'Bubble', tone: 'trait-bubble', description: 'Inline Sky-blue Bubble icon + label' },
  { label: 'Lifesteal', insert: 'Lifesteal', tone: 'trait-lifesteal', description: 'Inline Crimson Lifesteal icon + label' },
  { label: 'Ward', insert: 'Ward 1', tone: 'trait-ward', description: 'Plain solid golden hexagon inline Ward icon + label' },
];

export const CARD_TEXT_MAX_LENGTH = 120;

export function getCardTypeLabel(type: CardType, side: Side): string {
  if (type === 'unit') return side === 'B' ? 'Bird' : 'Pig';
  if (type === 'trick') return 'Trick';
  return 'Sigil';
}

export const SYMBOL_INSERT_SNIPPETS: InsertSnippet[] = [
  { label: '+Atk', insert: '+1 Atk', tone: 'atk', description: 'Inline green Atk house symbol' },
  { label: '-Hp', insert: '-2 hp', tone: 'hp', description: 'Inline red HP damage symbol (e.g. Deal -2 hp)' },
  { label: '+Hp', insert: '+1 hp', tone: 'hp', description: 'Inline red HP health symbol' },
  { label: 'Atk|Hp', insert: '+1|+1', tone: 'pair', description: 'Inline Atk|Hp stat pair' },
  { label: 'Bare Atk|Hp', insert: 'Atk|Hp', tone: 'pair', description: 'Standalone Atk|Hp symbol pair' },
  { label: 'Egg', insert: '1 egg', tone: 'egg', description: 'Inline Bird Egg symbol' },
  { label: 'Snout', insert: '1 snout', tone: 'snout', description: 'Inline Pig Snout symbol' },
];

export const CARD_EMOJI_CATEGORIES: { label: string; emojis: string[] }[] = [
  {
    label: 'Birds',
    emojis: ['🐦', '🐤', '🐥', '🦅', '🦉', '🦜', '🦆', '🦩', '🦢', '🐓', '🪹', '🥚', '🪶', '⚡', '🔥', '💨'],
  },
  {
    label: 'Pigs',
    emojis: ['🐷', '🐖', '🐗', '👑', '🏰', '🎩', '🪖', '🧪', '⚙️', '🛠️', '🏗️', '🧱', '💰', '🥓', '😈', '🤡'],
  },
  {
    label: 'Tricks & Gear',
    emojis: ['💣', '🧨', '💥', '✨', '🪄', '🏹', '🎯', '🛡️', '⚔️', '🌀', '❄️', '🌩️', '☄️', '🚀', '🎈', '🧪'],
  },
  {
    label: 'Sigils & World',
    emojis: ['⏳', '🪙', '🚩', '🔮', '📜', '🌟', '🌈', '🌴', '🌋', '🏔️', '🌊', '🌪️', '🌙', '☀️', '🎪', '🗿'],
  },
];

export function makeCustomCardId(): string {
  if (typeof window !== 'undefined' && window.crypto?.randomUUID) {
    return `cc_${window.crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  return `cc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createBlankCustomCard(side: Side = 'B', type: CardType = 'unit'): CustomCardRecord {
  const isPig = side === 'P';
  return {
    id: makeCustomCardId(),
    name: isPig ? 'Iron Helmet Pig' : 'Sky Striker Red',
    side,
    type,
    rarity: 'R',
    expansionYear: DEFAULT_EXPANSION_YEAR,
    token: false,
    cost: 3,
    atk: type === 'unit' ? 3 : null,
    hp: type === 'unit' ? 3 : null,
    sigilType: 'countdown',
    countdown: 3,
    charges: 2,
    traits: type === 'unit' ? (isPig ? ['shielded'] : ['piercing']) : [],
    text:
      type === 'unit'
        ? isPig
          ? 'Play: gain +1 snout. Finale: give an ally Pig +1|+2.'
          : 'Play: Deal -2 hp to any target. Rally: gain +1 Atk.'
        : type === 'trick'
          ? isPig
            ? 'Play: give a Pig +2|+2 and Shielded.'
            : 'Play: Deal -3 hp to any target and draw 1 card.'
          : isPig
            ? 'Rally: gain +1 snout and give a Pig +1|+1.'
            : 'Rally: gain +1 egg and give a Bird +1|+1.',
    artMode: 'emoji',
    emoji: isPig ? '🐷' : '🐦',
    imageDataUrl: null,
    artCrop: { ...DEFAULT_ART_CROP },
    updatedAt: Date.now(),
  };
}

export function createCustomCardFromCatalog(card: PublicCard): CustomCardRecord {
  return {
    id: makeCustomCardId(),
    name: card.name,
    side: card.side,
    type: card.type,
    rarity: card.rarity,
    expansionYear:
      card.expansionYear && EXPANSION_YEARS.includes(card.expansionYear as ExpansionYear)
        ? (card.expansionYear as ExpansionYear)
        : DEFAULT_EXPANSION_YEAR,
    token: card.token,
    cost: card.cost,
    atk: card.atk,
    hp: card.hp,
    sigilType: card.sigilType ?? 'countdown',
    countdown: card.countdown ?? 3,
    charges: card.charges ?? 2,
    traits: [...card.traits],
    wardCost: card.ward ? formatExtraCost(card.ward) : card.wardText || '1',
    text: card.text,
    artMode: 'emoji',
    emoji: card.emoji || (card.side === 'P' ? '🐷' : '🐦'),
    imageDataUrl: null,
    artCrop: { ...DEFAULT_ART_CROP },
    updatedAt: Date.now(),
  };
}

export function customCardToPublicCard(rec: CustomCardRecord): PublicCard {
  const hasWard = rec.type === 'unit' && rec.traits.includes('ward');
  const rawWardCost = (rec.wardCost || '1').trim();
  const isSpecial = rawWardCost.toLowerCase() === 'special';
  const isOne = isWardOneValue(rawWardCost);
  const parsedWard = hasWard ? (isSpecial ? null : parseWardInput(rawWardCost)) : null;
  return {
    name: rec.name.trim() || 'Untitled Card',
    side: rec.side,
    type: rec.type,
    cost: Math.max(0, Math.min(99, Number.isFinite(rec.cost) ? Math.round(rec.cost) : 0)),
    rarity: rec.rarity,
    expansionYear: rec.token ? undefined : (rec.expansionYear || DEFAULT_EXPANSION_YEAR),
    atk: rec.type === 'unit' ? rec.atk : null,
    hp: rec.type === 'unit' ? (rec.hp ?? 1) : null,
    emoji: rec.emoji || (rec.side === 'P' ? '🐷' : '🐦'),
    text: rec.text,
    sigilType: rec.type === 'sigil' ? rec.sigilType : null,
    countdown: rec.type === 'sigil' && rec.sigilType === 'countdown' ? rec.countdown : null,
    charges: rec.type === 'sigil' && rec.sigilType === 'charge' ? rec.charges : null,
    traits: rec.type === 'unit' ? rec.traits : [],
    ward: parsedWard,
    wardText: hasWard ? (isOne ? '1' : isSpecial ? 'special' : rawWardCost) : null,
    token: rec.token,
  };
}

function sanitizeCardRecord(raw: unknown): CustomCardRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const side: Side = o.side === 'P' ? 'P' : 'B';
  const type: CardType = o.type === 'trick' || o.type === 'sigil' ? o.type : 'unit';
  const rarity: Rarity = o.rarity === 'R' || o.rarity === 'L' ? o.rarity : 'C';
  const sigilType: SigilType =
    o.sigilType === 'charge' || o.sigilType === 'quest' ? o.sigilType : 'countdown';
  const validTraits: TraitKind[] = ['piercing', 'guard', 'repel', 'shielded', 'bubble', 'lifesteal', 'ward'];
  const traits = Array.isArray(o.traits)
    ? (o.traits.filter((t): t is TraitKind => typeof t === 'string' && validTraits.includes(t as TraitKind)))
    : [];
  const cropRaw = (o.artCrop && typeof o.artCrop === 'object' ? o.artCrop : {}) as Record<string, unknown>;
  const artCrop: CustomCardArtCrop = {
    scale: typeof cropRaw.scale === 'number' && Number.isFinite(cropRaw.scale) ? Math.max(0.5, Math.min(2.5, cropRaw.scale)) : 1,
    x: typeof cropRaw.x === 'number' && Number.isFinite(cropRaw.x) ? Math.max(-50, Math.min(50, cropRaw.x)) : 0,
    y: typeof cropRaw.y === 'number' && Number.isFinite(cropRaw.y) ? Math.max(-50, Math.min(50, cropRaw.y)) : 0,
    bg: typeof cropRaw.bg === 'string' && cropRaw.bg.trim() ? cropRaw.bg : 'transparent',
  };
  const countdown: number | '∞' =
    o.countdown === '∞'
      ? '∞'
      : typeof o.countdown === 'number' && Number.isFinite(o.countdown)
        ? Math.max(1, Math.min(99, Math.round(o.countdown)))
        : 3;

  return {
    id: typeof o.id === 'string' && o.id.trim() ? o.id : makeCustomCardId(),
    name: typeof o.name === 'string' ? o.name.slice(0, 36) : 'Untitled Card',
    side,
    type,
    rarity,
    expansionYear:
      typeof o.expansionYear === 'string' && EXPANSION_YEARS.includes(o.expansionYear as ExpansionYear)
        ? (o.expansionYear as ExpansionYear)
        : DEFAULT_EXPANSION_YEAR,
    token: !!o.token,
    cost: typeof o.cost === 'number' && Number.isFinite(o.cost) ? Math.max(0, Math.min(99, Math.round(o.cost))) : 0,
    atk:
      o.atk === null || o.atk === undefined
        ? null
        : typeof o.atk === 'number' && Number.isFinite(o.atk)
          ? Math.max(0, Math.min(99, Math.round(o.atk)))
          : 0,
    hp:
      o.hp === null || o.hp === undefined
        ? type === 'unit'
          ? 1
          : null
        : typeof o.hp === 'number' && Number.isFinite(o.hp)
          ? Math.max(0, Math.min(99, Math.round(o.hp)))
          : 1,
    sigilType,
    countdown,
    charges:
      typeof o.charges === 'number' && Number.isFinite(o.charges)
        ? Math.max(1, Math.min(99, Math.round(o.charges)))
        : 2,
    traits,
    wardCost: typeof o.wardCost === 'string' && o.wardCost.trim() ? o.wardCost.trim().slice(0, 32) : '1',
    text: typeof o.text === 'string' ? o.text.slice(0, CARD_TEXT_MAX_LENGTH) : '',
    artMode: o.artMode === 'image' && typeof o.imageDataUrl === 'string' && o.imageDataUrl.startsWith('data:image/') ? 'image' : 'emoji',
    emoji: typeof o.emoji === 'string' && o.emoji.trim() ? o.emoji.slice(0, 8) : side === 'P' ? '🐷' : '🐦',
    imageDataUrl:
      typeof o.imageDataUrl === 'string' && o.imageDataUrl.startsWith('data:image/') ? o.imageDataUrl : null,
    artCrop,
    updatedAt: typeof o.updatedAt === 'number' && Number.isFinite(o.updatedAt) ? o.updatedAt : Date.now(),
  };
}

export function loadCustomCards(): CustomCardRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeCardRecord)
      .filter((c): c is CustomCardRecord => c !== null)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function saveCustomCards(cards: CustomCardRecord[]): { ok: boolean; error?: string } {
  if (typeof window === 'undefined') return { ok: true };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cards));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Local storage is full. Try deleting an older image card or exporting as PNG.',
    };
  }
}

function utf8ToBytes(str: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let cp = str.charCodeAt(i);
    if (cp >= 0xd800 && cp <= 0xdbff && i + 1 < str.length) {
      const lo = str.charCodeAt(++i);
      cp = 0x10000 + ((cp - 0xd800) << 10) + (lo - 0xdc00);
    }
    if (cp < 0x80) {
      bytes.push(cp);
    } else if (cp < 0x800) {
      bytes.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    } else if (cp < 0x10000) {
      bytes.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    } else {
      bytes.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f)
      );
    }
  }
  return bytes;
}

function bytesToUtf8(bytes: number[]): string {
  let out = '';
  for (let i = 0; i < bytes.length; ) {
    const b0 = bytes[i++];
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
    } else if ((b0 & 0xe0) === 0xc0) {
      const b1 = bytes[i++] ?? 0;
      out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));
    } else if ((b0 & 0xf0) === 0xe0) {
      const b1 = bytes[i++] ?? 0;
      const b2 = bytes[i++] ?? 0;
      out += String.fromCharCode(((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f));
    } else {
      const b1 = bytes[i++] ?? 0;
      const b2 = bytes[i++] ?? 0;
      const b3 = bytes[i++] ?? 0;
      const cp = (((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f)) - 0x10000;
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
    }
  }
  return out;
}

function toBase64Url(str: string): string {
  const bytes = utf8ToBytes(str);
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += B64_CHARS[a >> 2];
    out += B64_CHARS[((a & 3) << 4) | (b >> 4)];
    if (i + 1 < bytes.length) out += B64_CHARS[((b & 15) << 2) | (c >> 6)];
    if (i + 2 < bytes.length) out += B64_CHARS[c & 63];
  }
  return out;
}

function fromBase64Url(str: string): string | null {
  const clean = str.replace(/=+$/, '').trim();
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = B64_CHARS.indexOf(clean[i]);
    const c1 = B64_CHARS.indexOf(clean[i + 1] ?? '');
    if (c0 < 0 || c1 < 0) return null;
    bytes.push((c0 << 2) | (c1 >> 4));
    if (i + 2 < clean.length) {
      const c2 = B64_CHARS.indexOf(clean[i + 2]);
      if (c2 < 0) return null;
      bytes.push(((c1 & 15) << 4) | (c2 >> 2));
      if (i + 3 < clean.length) {
        const c3 = B64_CHARS.indexOf(clean[i + 3]);
        if (c3 < 0) return null;
        bytes.push(((c2 & 3) << 6) | c3);
      }
    }
  }
  try {
    return bytesToUtf8(bytes);
  } catch {
    return null;
  }
}

export function encodeCustomCardCode(rec: CustomCardRecord): { code: string; omittedImage: boolean } {
  const payload = {
    n: rec.name,
    s: rec.side,
    t: rec.type,
    r: rec.rarity,
    ey: rec.expansionYear,
    k: rec.token ? 1 : 0,
    c: rec.cost,
    a: rec.type === 'unit' ? rec.atk : null,
    h: rec.type === 'unit' ? rec.hp : null,
    st: rec.type === 'sigil' ? rec.sigilType : undefined,
    cd: rec.type === 'sigil' && rec.sigilType === 'countdown' ? rec.countdown : undefined,
    ch: rec.type === 'sigil' && rec.sigilType === 'charge' ? rec.charges : undefined,
    tr: rec.traits,
    wc: rec.traits.includes('ward') && rec.wardCost ? rec.wardCost : undefined,
    tx: rec.text,
    e: rec.emoji,
    bg: rec.artCrop.bg !== 'transparent' ? rec.artCrop.bg : undefined,
  };
  return {
    code: `${CODE_PREFIX}${toBase64Url(JSON.stringify(payload))}`,
    omittedImage: rec.artMode === 'image' && !!rec.imageDataUrl,
  };
}

export function decodeCustomCardCode(raw: string): { ok: boolean; card?: CustomCardRecord; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: 'Paste a card code first.' };
  const payloadStr = trimmed.startsWith(CODE_PREFIX) ? trimmed.slice(CODE_PREFIX.length) : trimmed;
  const decoded = fromBase64Url(payloadStr);
  if (!decoded) return { ok: false, error: 'Invalid card share code format.' };
  try {
    const p = JSON.parse(decoded) as Record<string, unknown>;
    const card = sanitizeCardRecord({
      id: makeCustomCardId(),
      name: p.n,
      side: p.s,
      type: p.t,
      rarity: p.r,
      expansionYear: p.ey,
      token: !!p.k,
      cost: p.c,
      atk: p.a,
      hp: p.h,
      sigilType: p.st,
      countdown: p.cd,
      charges: p.ch,
      traits: p.tr,
      wardCost: p.wc,
      text: p.tx,
      artMode: 'emoji',
      emoji: p.e,
      imageDataUrl: null,
      artCrop: { ...DEFAULT_ART_CROP, bg: typeof p.bg === 'string' ? p.bg : 'transparent' },
      updatedAt: Date.now(),
    });
    if (!card) return { ok: false, error: 'Card code could not be parsed.' };
    return { ok: true, card };
  } catch {
    return { ok: false, error: 'Card code data is corrupted.' };
  }
}

export async function compressUploadedImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (PNG, JPG, WebP, or GIF).');
  }
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });

  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 720;
      const ratio = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
      const w = Math.max(1, Math.round(img.width * ratio));
      const h = Math.max(1, Math.round(img.height * ratio));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawUrl);
        return;
      }
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const keepAlpha = file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/svg+xml';
      const out = keepAlpha ? canvas.toDataURL('image/webp', 0.88) : canvas.toDataURL('image/jpeg', 0.86);
      resolve(out.startsWith('data:image/') ? out : rawUrl);
    };
    img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
    img.src = rawUrl;
  });
}
