export const NOTIF_CUTOUT_HEIGHT = 102;
export const NOTIF_CUTOUT_DEPTH = 20;
export const NOTIF_CUTOUT_GAP = 6;

export interface NotifCutoutMetrics {
  tabW: number;
  cutW: number;
  cutH: number;
}

export function computeNotifCutoutMetrics(width: number): NotifCutoutMetrics {
  const safeW = Math.max(240, Math.round(width));
  const tabW = Math.round(Math.min(120, Math.max(102, safeW * 0.26)));
  const cutW = Math.min(safeW - 60, tabW + NOTIF_CUTOUT_GAP);
  return { tabW, cutW, cutH: NOTIF_CUTOUT_DEPTH };
}

/**
 * Builds the SVG path for the cyan notification box with a smooth rounded folder cut-out
 * at the bottom-left corner whose vertical, corner-arc, and horizontal gaps around the
 * opponent hand folder tab are all an identical 6px.
 */
export function buildCyanNotchPath(
  width: number,
  height: number = NOTIF_CUTOUT_HEIGHT,
  cutW?: number,
  cutH: number = NOTIF_CUTOUT_DEPTH,
): string {
  const w = Math.max(240, Math.round(width));
  const h = Math.max(72, Math.round(height));
  const metrics = computeNotifCutoutMetrics(w);
  const cw = Math.max(60, Math.min(w - 50, Math.round(cutW ?? metrics.cutW)));
  const ch = Math.max(16, Math.min(Math.floor(h * 0.4), Math.round(cutH)));
  const r = Math.min(22, Math.floor(h / 2), Math.floor((w - cw) / 2));
  // Tab top-right radius is 8px -> concentric concave inner radius is 8 + 6 = 14px, bottom convex radius is 6px
  const rOut = Math.min(6, Math.floor(ch / 2));
  const rIn = Math.min(14, ch - rOut);
  const rLeft = Math.min(14, Math.max(6, h - ch - r - 2));

  return [
    `M 0 ${r}`,
    `A ${r} ${r} 0 0 1 ${r} 0`,
    `L ${w - r} 0`,
    `A ${r} ${r} 0 0 1 ${w} ${r}`,
    `L ${w} ${h - r}`,
    `A ${r} ${r} 0 0 1 ${w - r} ${h}`,
    `L ${cw + rOut} ${h}`,
    `A ${rOut} ${rOut} 0 0 1 ${cw} ${h - rOut}`,
    `L ${cw} ${h - ch + rIn}`,
    `A ${rIn} ${rIn} 0 0 0 ${cw - rIn} ${h - ch}`,
    `L ${rLeft} ${h - ch}`,
    `A ${rLeft} ${rLeft} 0 0 1 0 ${h - ch - rLeft}`,
    `Z`,
  ].join(' ');
}
