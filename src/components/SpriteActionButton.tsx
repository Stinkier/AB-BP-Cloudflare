import type { MouseEventHandler } from 'react';

export type SpriteTooltipPlacement = 'top' | 'bottom' | 'left';

interface SpriteActionButtonProps {
  src: string;
  label: string;
  onClick: MouseEventHandler<HTMLButtonElement>;
  disabled?: boolean;
  testId?: string;
  className?: string;
  imgClassName?: string;
  tooltipPlacement?: SpriteTooltipPlacement;
}

export function SpriteActionButton({
  src,
  label,
  onClick,
  disabled = false,
  testId,
  className = '',
  imgClassName = '',
  tooltipPlacement = 'top',
}: SpriteActionButtonProps) {
  return (
    <button
      type="button"
      className={`sprite-action-btn ${className}`.trim()}
      data-testid={testId}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      <img
        src={src}
        alt=""
        aria-hidden="true"
        draggable={false}
        className={`sprite-action-img ${imgClassName}`.trim()}
      />
      <span
        className={`sprite-action-tooltip is-${tooltipPlacement}`}
        aria-hidden="true"
      >
        {label}
      </span>
    </button>
  );
}
