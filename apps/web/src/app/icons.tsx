/**
 * Общие иконки приложения. Инлайн-SVG, чтобы не тащить отдельный пакет
 * с иконками ради полутора десятков глифов.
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

export function LogOutIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg className={className} {...baseProps}>
      <path d="M9 21H5.5A2.5 2.5 0 0 1 3 18.5v-13A2.5 2.5 0 0 1 5.5 3H9" />
      <path d="m15.5 8 4 4-4 4" />
      <path d="M19.25 12h-11" />
    </svg>
  );
}

export function CalendarIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg className={className} {...baseProps}>
      <rect height="16.5" rx="2.5" width="17" x="3.5" y="5" />
      <path d="M3.5 9.5h17" />
      <path d="M8 3v3.5" />
      <path d="M16 3v3.5" />
    </svg>
  );
}

export function UsersIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg className={className} {...baseProps}>
      <circle cx="9" cy="8" r="3.25" />
      <path d="M3.5 19.5c0-3.2 2.5-5.5 5.5-5.5s5.5 2.3 5.5 5.5" />
      <path d="M15.5 5.6a3.25 3.25 0 0 1 0 6.3" />
      <path d="M17.5 14.3c2.4.5 3.9 2.5 3.9 5.2" />
    </svg>
  );
}

export function PlusIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg className={className} {...baseProps}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

export function ArrowLeftIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg className={className} {...baseProps}>
      <path d="M19 12H5" />
      <path d="m11 18-6-6 6-6" />
    </svg>
  );
}

export function DownloadIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg className={className} {...baseProps}>
      <path d="M12 3v12" />
      <path d="m7.5 11 4.5 4.5 4.5-4.5" />
      <path d="M4.5 19.5h15" />
    </svg>
  );
}

export function TrashIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg className={className} {...baseProps}>
      <path d="M4.5 7h15" />
      <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
      <path d="M6.5 7l1 12.5a2 2 0 0 0 2 1.8h5a2 2 0 0 0 2-1.8L17.5 7" />
      <path d="M10.5 11v6" />
      <path d="M13.5 11v6" />
    </svg>
  );
}

export function FileIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg className={className} {...baseProps}>
      <path d="M7 3.5h6.5L18 8v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1Z" />
      <path d="M13.5 3.5V8H18" />
    </svg>
  );
}

export function UploadIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg className={className} {...baseProps}>
      <path d="M12 16V4" />
      <path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
      <path d="M4.5 15.5V18a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-2.5" />
    </svg>
  );
}
