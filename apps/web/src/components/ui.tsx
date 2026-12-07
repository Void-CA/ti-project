import { Loader2, X } from 'lucide-react';
import {
  useEffect,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { cn } from '@/lib/cn';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

/**
 * Botones neumórficos: el primario se apoya en el color de marca y el resto
 * en el relieve del sustrato. Todos comparten el "press" físico (hundido).
 */
const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-brand-dark text-white shadow-neo-sm hover:bg-brand-deeper hover:shadow-neo-md',
  secondary:
    'border border-line/70 bg-canvas text-brand-deeper shadow-neo-sm hover:bg-surface hover:shadow-neo-md',
  ghost: 'bg-transparent text-ink-muted hover:bg-white/70 hover:text-ink',
  danger:
    'border border-danger-border/70 bg-danger-bg text-danger shadow-neo-xs hover:bg-danger-border/25',
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-8 gap-1 px-2.5 text-[12px]',
  md: 'h-10 gap-1.5 px-4 text-[13px]',
};

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        'focus-ring press inline-flex items-center justify-center rounded-lg font-sans tracking-wide transition-all duration-200 ease-soft',
        'hover:-translate-y-0.5 active:translate-y-0 active:shadow-neo-pressed',
        'disabled:pointer-events-none disabled:opacity-50',
        buttonVariants[variant],
        buttonSizes[size],
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
      {children}
    </button>
  );
}

export function Card({
  className,
  children,
  style,
}: {
  className?: string;
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <section className={cn('panel', className)} style={style}>
      {children}
    </section>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('panel-header', className)}>
      <div className="min-w-0">
        <h2 className="font-display text-[16px] leading-tight text-ink-strong">{title}</h2>
        {subtitle ? (
          <p className="mt-1 font-sans text-[13px] leading-snug text-ink-muted">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 animate-fade-up">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-2 inline-flex items-center gap-2 rounded border border-cream-border/70 bg-cream px-3 py-1 font-sans text-2xs uppercase tracking-eyebrow text-brand-deeper">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-dark" />
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-balance font-display text-[30px] leading-[1.08] tracking-tight text-ink-strong sm:text-[34px]">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-2 max-w-3xl font-sans text-[14px] leading-relaxed text-ink-muted">
            {subtitle}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function SectionHeader({
  index,
  title,
  description,
  action,
  className,
}: {
  index: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'mb-3 flex flex-wrap items-end justify-between gap-3 border-b border-line/80 pb-2.5',
        className,
      )}
    >
      <div className="flex min-w-0 items-baseline gap-2.5">
        <span className="shrink-0 rounded bg-cream px-2 py-0.5 font-sans text-2xs tabular-nums text-brand-deeper">
          {index}
        </span>
        <div className="min-w-0">
          <h2 className="font-sans text-[12px] uppercase tracking-eyebrow text-ink-strong">
            {title}
          </h2>
          {description ? (
            <p className="mt-1 font-sans text-[12px] leading-snug text-ink-muted">{description}</p>
          ) : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'h-10 w-full rounded-lg border border-line/60 bg-neo-sunken px-3 font-sans text-[13px] text-ink shadow-neo-inset-sm',
        'placeholder:text-ink-soft transition-all duration-200 ease-soft',
        'hover:shadow-neo-inset focus:border-brand-dark/50 focus:bg-neo-raised focus:shadow-neo-inset focus:ring-2 focus:ring-brand-dark/20',
        className,
      )}
      {...props}
    />
  );
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'select-field h-10 w-full rounded-lg border border-line/60 bg-neo-sunken font-sans text-[13px] text-ink shadow-neo-inset-sm',
        'transition-all duration-200 ease-soft',
        'hover:shadow-neo-inset focus:border-brand-dark/50 focus:bg-neo-raised focus:shadow-neo-inset focus:ring-2 focus:ring-brand-dark/20',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-sans text-2xs uppercase tracking-eyebrow text-ink-muted">
        {label}
      </span>
      {children}
      {hint ? (
        <span className="mt-1.5 block font-sans text-[11px] text-ink-soft">{hint}</span>
      ) : null}
    </label>
  );
}

export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return <Loader2 className={cn('animate-spin text-brand', className)} />;
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'animate-shimmer rounded-lg bg-[linear-gradient(100deg,#dee8ef_20%,#eef5f9_50%,#dee8ef_80%)] bg-[length:200%_100%]',
        className,
      )}
    />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center animate-fade-in">
      {icon ? (
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-surface text-brand-dark shadow-neo-sm">
          {icon}
        </div>
      ) : null}
      <h3 className="font-display text-[16px] text-ink-strong">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-md font-sans text-[13px] leading-relaxed text-ink-muted">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
    >
      <button
        type="button"
        aria-label="Cerrar"
        className="absolute inset-0 bg-ink-strong/35 backdrop-blur-[3px]"
        onClick={onClose}
      />
      <div className="panel relative w-full max-w-lg overflow-hidden rounded-2xl shadow-neo-xl animate-pop-in">
        <div className="flex items-start justify-between gap-4 px-5 py-4">
          <div>
            <h2 className="font-display text-[17px] text-ink-strong">{title}</h2>
            {description ? (
              <p className="mt-1 font-sans text-[13px] text-ink-muted">{description}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="focus-ring rounded-lg p-1.5 text-ink-muted transition-all duration-200 ease-soft hover:bg-white/70 hover:text-ink"
            aria-label="Cerrar ventana"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer ? (
          <div
            className="flex justify-end gap-2 px-5 py-3.5"
            style={{
              background: 'linear-gradient(to bottom, rgba(255,255,255,0.35), transparent)',
            }}
          >
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}
