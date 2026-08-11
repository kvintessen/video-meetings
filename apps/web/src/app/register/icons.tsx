/**
 * Иконки страницы регистрации. Инлайн-SVG, чтобы не тащить отдельный
 * пакет с иконками ради пяти глифов.
 */

type IconProps = {
  className?: string;
};

const baseProps = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  viewBox: '0 0 24 24',
  'aria-hidden': true,
} as const;

export function EnvelopeIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg className={className} {...baseProps}>
      <rect height="14" rx="2" width="18" x="3" y="5" />
      <path d="m3.5 7 7.4 5.3a2 2 0 0 0 2.2 0L20.5 7" />
    </svg>
  );
}

export function LockIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg className={className} {...baseProps}>
      <rect height="10" rx="2" width="15" x="4.5" y="11" />
      <path d="M8 11V8a4 4 0 1 1 8 0v3" />
    </svg>
  );
}

export function EyeIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg className={className} {...baseProps}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function EyeOffIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg className={className} {...baseProps}>
      <path d="M9.9 5.8A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3.3 4.1M6.6 7.6A17 17 0 0 0 2.5 12S6 18.5 12 18.5c1.4 0 2.6-.3 3.7-.8" />
      <path d="M10 10a2.8 2.8 0 0 0 4 4" />
      <path d="m3.5 3.5 17 17" />
    </svg>
  );
}

export function CheckIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg className={className} {...baseProps}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

export function VideoIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg className={className} {...baseProps}>
      <rect height="12" rx="2.5" width="14" x="2.5" y="6" />
      <path d="m16.5 13 5 3V8l-5 3z" />
    </svg>
  );
}
