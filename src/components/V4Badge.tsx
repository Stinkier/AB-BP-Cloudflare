import { PRE_RELEASE_BADGE_LABEL, PRE_RELEASE_NAME } from '../utils/preRelease';

interface V4BadgeProps {
  active?: boolean;
  className?: string;
}

/**
 * Compact, non-intrusive "V4" ruleset indicator pill shown in menus and
 * the in-match HUD whenever Version 4 Pre-Release is active.
 */
export function V4Badge({ active = true, className = '' }: V4BadgeProps) {
  if (!active) return null;
  return (
    <span
      className={`inline-flex items-center justify-center rounded-md border border-amber-400/70 bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200 shadow-sm backdrop-blur-sm select-none pointer-events-none leading-none ${className}`.trim()}
      data-testid="v4-preview-badge"
      title={PRE_RELEASE_NAME}
      aria-label={PRE_RELEASE_NAME}
    >
      {PRE_RELEASE_BADGE_LABEL}
    </span>
  );
}
