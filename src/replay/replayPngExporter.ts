import { formatReplayResultSummary, formatReplayText } from './replayRecorder';
import type { ReplayData } from './replayTypes';

interface RenderedLine {
  kind: 'section' | 'combat' | 'outcome' | 'normal' | 'blank';
  text: string;
}

function wrapLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  font: string
): string[] {
  ctx.font = font;
  if (!text) return [''];
  if (ctx.measureText(text).width <= maxWidth) return [text];

  const indentMatch = /^(\s*)/.exec(text);
  const indent = indentMatch ? indentMatch[1] : '';
  const body = text.slice(indent.length);
  if (!body) return [text];

  const words = body.split(' ');
  const lines: string[] = [];
  let current = indent;

  for (const word of words) {
    const candidate = current === indent ? `${indent}${word}` : `${current} ${word}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
      continue;
    }
    if (current !== indent) {
      lines.push(current);
      current = indent;
    }
    // Hard-break a single long token if needed
    if (ctx.measureText(`${indent}${word}`).width <= maxWidth) {
      current = `${indent}${word}`;
    } else {
      let chunk = indent;
      for (const ch of word) {
        if (ctx.measureText(chunk + ch).width > maxWidth && chunk !== indent) {
          lines.push(chunk);
          chunk = indent + ch;
        } else {
          chunk += ch;
        }
      }
      current = chunk;
    }
  }
  if (current !== indent || lines.length === 0) lines.push(current);
  return lines;
}

function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export async function renderReplayToPngBlob(replay: ReplayData): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;

  const fullText = formatReplayText(replay);
  const rawLines = fullText.split('\n');

  // Skip the 3 plain header lines since the canvas draws a styled header banner
  const bodyLines =
    rawLines.length >= 3 && rawLines[0].startsWith('===')
      ? rawLines.slice(3).join('\n').replace(/^\n+/, '').split('\n')
      : rawLines;

  const width = 860;
  const outerPad = 24;
  const cardPadX = 28;
  const contentWidth = width - outerPad * 2 - cardPadX * 2;

  const titleFont = '800 22px system-ui, -apple-system, "Segoe UI", sans-serif';
  const subtitleFont = '700 15px system-ui, -apple-system, "Segoe UI", sans-serif';
  const metaFont = '600 13px system-ui, -apple-system, "Segoe UI", sans-serif';
  const sectionFont = '800 15px system-ui, -apple-system, "Segoe UI", sans-serif';
  const bodyFont = '600 14px system-ui, -apple-system, "Segoe UI", sans-serif';
  const combatFont = '700 14px system-ui, -apple-system, "Segoe UI", sans-serif';

  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) return null;

  const layoutLines: RenderedLine[] = [];
  let inCombatBlock = false;
  for (const raw of bodyLines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      inCombatBlock = false;
      layoutLines.push({ kind: 'blank', text: '' });
      continue;
    }
    if (trimmed.startsWith('=') && trimmed.endsWith('=')) {
      inCombatBlock = false;
      const cleanSection = trimmed.slice(1, -1).trim();
      for (const wrapped of wrapLine(mctx, cleanSection, contentWidth - 20, sectionFont)) {
        layoutLines.push({ kind: 'section', text: wrapped });
      }
      continue;
    }
    const isIndentedSubLine = /^\s{2,}/.test(raw);
    if (!isIndentedSubLine) {
      inCombatBlock = /^L\d+:/.test(trimmed);
    }
    const isCombat =
      /^L\d+:/.test(trimmed) ||
      trimmed.endsWith('FIGHT!') ||
      (isIndentedSubLine && inCombatBlock);
    const isOutcome =
      trimmed.endsWith('wins!') ||
      trimmed.startsWith('Conceded —') ||
      trimmed.startsWith('Timed out —') ||
      trimmed.startsWith('Decked out —') ||
      trimmed.startsWith('Quest complete —') ||
      trimmed.includes('concedes ·') ||
      trimmed.includes('timed out ·') ||
      trimmed.includes('limit reached — Draw!') ||
      trimmed.startsWith('Draw!');
    const font = isCombat ? combatFont : bodyFont;
    for (const wrapped of wrapLine(mctx, raw, contentWidth - 16, font)) {
      layoutLines.push({
        kind: isOutcome ? 'outcome' : isCombat ? 'combat' : 'normal',
        text: wrapped,
      });
    }
  }

  const headerH = 124;
  const bodyTopPad = 20;
  const bodyBottomPad = 24;
  const footerH = 34;

  let bodyH = 0;
  for (const line of layoutLines) {
    if (line.kind === 'blank') bodyH += 10;
    else if (line.kind === 'section') bodyH += 34;
    else if (line.kind === 'outcome') bodyH += 30;
    else bodyH += 23;
  }

  const totalHeight = outerPad * 2 + headerH + bodyTopPad + bodyH + bodyBottomPad + footerH;

  // Respect browser canvas max pixel dimensions while maximizing sharpness
  const dpr = totalHeight * 2 <= 15000 ? 2 : 1;
  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = totalHeight * dpr;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(dpr, dpr);

  // Outer backdrop
  ctx.fillStyle = '#e7edf4';
  ctx.fillRect(0, 0, width, totalHeight);

  // Warm cardstock sheet
  const cardX = outerPad;
  const cardY = outerPad;
  const cardW = width - outerPad * 2;
  const cardH = totalHeight - outerPad * 2;

  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  fillRoundedRect(ctx, cardX, cardY, cardW, cardH, 18);
  ctx.fillStyle = '#fffdf7';
  ctx.fill();
  ctx.restore();

  ctx.save();
  fillRoundedRect(ctx, cardX, cardY, cardW, cardH, 18);
  ctx.strokeStyle = '#d6c6a5';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Header banner
  ctx.save();
  fillRoundedRect(ctx, cardX, cardY, cardW, headerH, 18);
  ctx.clip();
  const grad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + headerH);
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(cardX, cardY, cardW, headerH);

  // Gold accent bottom bar on header
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(cardX, cardY + headerH - 4, cardW, 4);
  ctx.restore();

  // Header copy
  const textX = cardX + cardPadX;
  ctx.fillStyle = '#fbbf24';
  ctx.font = titleFont;
  ctx.textBaseline = 'top';
  ctx.fillText('Angry Birds & Bad Piggies — Replay', textX, cardY + 22);

  ctx.fillStyle = '#f8fafc';
  ctx.font = subtitleFont;
  ctx.fillText(`${replay.pigPlayerName} (Pigs) vs. ${replay.birdPlayerName} (Birds)`, textX, cardY + 56);

  const resultText = formatReplayResultSummary(replay);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = metaFont;
  ctx.fillText(`Mode: ${replay.mode}  ·  Result: ${resultText}`, textX, cardY + 84);

  // Body lines
  let y = cardY + headerH + bodyTopPad;
  for (const line of layoutLines) {
    if (line.kind === 'blank') {
      y += 10;
      continue;
    }

    if (line.kind === 'section') {
      fillRoundedRect(ctx, textX, y + 2, contentWidth, 26, 8);
      ctx.fillStyle = '#f1ebd8';
      ctx.fill();
      ctx.strokeStyle = '#dfd2b4';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#3e2723';
      ctx.font = sectionFont;
      ctx.fillText(line.text, textX + 10, y + 7);
      y += 34;
      continue;
    }

    if (line.kind === 'outcome') {
      fillRoundedRect(ctx, textX, y + 1, contentWidth, 25, 8);
      ctx.fillStyle = '#ecfdf5';
      ctx.fill();
      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#065f46';
      ctx.font = combatFont;
      ctx.fillText(line.text, textX + 10, y + 6);
      y += 30;
      continue;
    }

    if (line.kind === 'combat') {
      ctx.fillStyle = '#991b1b';
      ctx.font = combatFont;
      ctx.fillText(line.text, textX + 8, y + 3);
      y += 23;
      continue;
    }

    ctx.fillStyle = '#1e293b';
    ctx.font = bodyFont;
    ctx.fillText(line.text, textX + 8, y + 3);
    y += 23;
  }

  // Footer date line
  const dateLabel = replay.date ? replay.date.slice(0, 10) : '';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 11.5px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(`Recorded ${dateLabel} · ${replay.steps.length} steps`, textX + 4, cardY + cardH - footerH + 8);

  return await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}
