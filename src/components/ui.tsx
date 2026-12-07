import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, Loader2, X } from 'lucide-react';
import type { Diet, OrderStatus } from '../lib/types';

export function cn(...values: (string | false | null | undefined)[]) {
  return values.filter(Boolean).join(' ');
}

/* ---------------------------------------------------------------- Button */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark';
type ButtonSize = 'sm' | 'md' | 'lg';

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    'bg-amber-hover text-white border border-amber-hover hover:bg-amber-deep hover:border-[#92400E] shadow-[0_1px_2px_rgb(20_18_15/0.12)]',
  secondary:
    'bg-surface text-ink border border-line-strong hover:bg-surface-sunk hover:border-line-strong',
  ghost: 'bg-transparent text-ink-soft border border-transparent hover:bg-surface-sunk hover:text-ink',
  danger: 'bg-crimson-tint text-crimson border border-crimson/25 hover:bg-crimson/15',
  dark: 'bg-espresso text-white border border-espresso hover:bg-espresso-well',
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-md',
  md: 'h-10 px-4 text-sm gap-2 rounded-md',
  lg: 'h-11 px-5 text-[15px] gap-2 rounded-md',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  className,
  children,
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cn(
        'inline-flex select-none items-center justify-center font-semibold tracking-[-0.01em] transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber',
        buttonVariants[variant],
        buttonSizes[size],
        className,
      )}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

export function IconButton({
  label,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      {...rest}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-10 items-center justify-center rounded-md border border-line bg-surface text-ink-soft transition-colors hover:bg-surface-sunk hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber disabled:opacity-50',
        className,
      )}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ Card */

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('surface-card', className)}>{children}</div>;
}

export function SectionHeader({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-3 px-5 pt-5', className)}>
      <div>
        <h2 className="text-[15px] font-bold text-ink">{title}</h2>
        {description && <p className="mt-0.5 text-[13px] leading-5 text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/* ----------------------------------------------------------------- Badge */

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'amber' | 'cobalt' | 'emerald' | 'crimson';
  className?: string;
}) {
  const tones = {
    neutral: 'bg-surface-sunk text-ink-soft border-line',
    amber: 'bg-amber-tint text-amber-hover border-amber-edge',
    cobalt: 'bg-cobalt-tint text-cobalt border-cobalt/20',
    emerald: 'bg-emerald-tint text-emerald-ink border-emerald/20',
    crimson: 'bg-crimson-tint text-crimson-ink border-crimson/20',
  } as const;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const statusMap: Record<OrderStatus, { label: string; tone: 'amber' | 'cobalt' | 'emerald' | 'crimson' | 'neutral'; dot: string }> = {
  PENDING: { label: 'New', tone: 'amber', dot: 'bg-amber' },
  ACCEPTED: { label: 'Accepted', tone: 'amber', dot: 'bg-amber' },
  PREPARING: { label: 'Preparing', tone: 'cobalt', dot: 'bg-cobalt' },
  READY: { label: 'Ready', tone: 'emerald', dot: 'bg-emerald' },
  SERVED: { label: 'Served', tone: 'neutral', dot: 'bg-faint' },
  CANCELLED: { label: 'Cancelled', tone: 'crimson', dot: 'bg-crimson' },
};

export function StatusPill({ status, className }: { status: OrderStatus; className?: string }) {
  const meta = statusMap[status];
  return (
    <Badge tone={meta.tone} className={className}>
      <span className={cn('size-1.5 rounded-full', meta.dot)} aria-hidden />
      {meta.label}
    </Badge>
  );
}

export function statusLabel(status: OrderStatus) {
  return statusMap[status].label;
}

/* -------------------------------------------------------------- Diet mark */

/** The Indian packaged-food mark: a square outline with a centre dot. */
export function DietMark({ diet, size = 14 }: { diet: Diet; size?: number }) {
  const color = diet === 'NON_VEG' ? 'var(--color-nonveg)' : diet === 'EGG' ? 'var(--color-egg)' : 'var(--color-veg)';
  return (
    <span
      role="img"
      aria-label={diet === 'NON_VEG' ? 'Non-vegetarian' : diet === 'EGG' ? 'Contains egg' : 'Vegetarian'}
      className="inline-flex shrink-0 items-center justify-center rounded-[2px] border"
      style={{ width: size, height: size, borderColor: color }}
    >
      <span className="rounded-full" style={{ width: size * 0.42, height: size * 0.42, background: color }} />
    </span>
  );
}

/* ----------------------------------------------------------------- Field */

export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
  className,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
  htmlFor?: string;
  className?: string;
}) {
  return (
    <label htmlFor={htmlFor} className={cn('block', className)}>
      <span className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-[12px] font-semibold text-muted">{label}</span>
        {hint && <span className="text-[11px] text-faint">{hint}</span>}
      </span>
      {children}
      {error && <span className="mt-1 block text-[12px] font-normal text-crimson">{error}</span>}
    </label>
  );
}

const fieldBase =
  'w-full rounded-md border border-field bg-surface px-3 text-sm text-ink placeholder:text-muted transition-colors hover:border-ink-soft focus:border-amber focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber disabled:bg-surface-sunk';

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cn(fieldBase, 'h-10', className)} />;
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...rest} className={cn(fieldBase, 'min-h-20 py-2 leading-5', className)} />;
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...rest} className={cn(fieldBase, 'h-10 pr-8', className)}>
      {children}
    </select>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber disabled:opacity-50',
        checked ? 'border-amber bg-amber' : 'border-line-strong bg-surface-sunk',
      )}
    >
      <span
        className={cn(
          'inline-block size-4 rounded-full bg-white shadow-sm transition-transform duration-150',
          checked ? 'translate-x-[22px]' : 'translate-x-[3px]',
        )}
      />
    </button>
  );
}

/* ------------------------------------------------------------------ Tabs */

export function Tabs<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string; count?: number }[];
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn('flex flex-wrap items-center gap-1 rounded-lg border border-line bg-surface-sunk p-1', className)}
    >
      {options.map((option) => (
        <button
          key={option.value}
          role="tab"
          aria-selected={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'inline-flex h-10 items-center gap-1.5 rounded-md px-3 text-[13px] font-semibold transition-colors',
            value === option.value
              ? 'bg-surface text-ink shadow-control'
              : 'text-muted hover:text-ink',
          )}
        >
          {option.label}
          {typeof option.count === 'number' && (
            <span className="num rounded bg-surface-sunk px-1 text-[10px] text-muted">{option.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/* --------------------------------------------------------------- Overlay */

function useEscape(active: boolean, onClose: () => void) {
  useEffect(() => {
    if (!active) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [active, onClose]);
}

function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [active]);
}

export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = 'max-w-[520px]',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  useEscape(open, onClose);
  useScrollLock(open);
  const titleId = useId();

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <button
        aria-label="Close panel"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-espresso/35 backdrop-blur-[1px]"
      />
      <div
        className={cn(
          'relative flex h-full w-full flex-col border-l border-line bg-canvas shadow-lift',
          'animate-[drawer-in_180ms_cubic-bezier(0.22,1,0.36,1)]',
          width,
        )}
        style={{ willChange: 'transform' }}
      >
        <header className="flex items-start justify-between gap-4 border-b border-line bg-surface px-5 py-4">
          <div>
            <h2 id={titleId} className="text-base font-bold text-ink">
              {title}
            </h2>
            {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
          </div>
          <IconButton label="Close" onClick={onClose}>
            <X className="size-4" />
          </IconButton>
        </header>
        <div className="scrollbar-thin flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {footer && (
          <footer className="flex items-center justify-end gap-2 border-t border-line bg-surface px-5 py-3.5">
            {footer}
          </footer>
        )}
      </div>
    </div>,
    document.body,
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = 'max-w-md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  useEscape(open, onClose);
  useScrollLock(open);
  const titleId = useId();
  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <button aria-label="Close dialog" tabIndex={-1} onClick={onClose} className="absolute inset-0 cursor-default bg-espresso/40 backdrop-blur-[1px]" />
      <div className={cn('relative w-full rounded-xl border border-line bg-surface shadow-lift animate-[dialog-in_180ms_cubic-bezier(0.22,1,0.36,1)]', width)}>
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 id={titleId} className="text-base font-bold text-ink">
              {title}
            </h2>
            {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
          </div>
          <IconButton label="Close" onClick={onClose}>
            <X className="size-4" />
          </IconButton>
        </header>
        <div className="px-5 py-4">{children}</div>
        {footer && <footer className="flex items-center justify-end gap-2 border-t border-line px-5 py-3.5">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

/* ----------------------------------------------------------------- Toasts */

interface Toast {
  id: number;
  title: string;
  description?: string;
  tone: 'success' | 'error' | 'info';
}

const ToastContext = createContext<{ push: (toast: Omit<Toast, 'id'>) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const push = useCallback((toast: Omit<Toast, 'id'>) => {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current.slice(-2), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((entry) => entry.id !== id));
    }, 4200);
  }, []);

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[60] flex w-80 flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={cn(
              'pointer-events-auto flex items-start gap-2.5 rounded-lg border px-3.5 py-3 shadow-lift animate-[toast-in_160ms_ease-out]',
              toast.tone === 'error'
                ? 'border-crimson/25 bg-crimson-tint'
                : toast.tone === 'success'
                  ? 'border-emerald/25 bg-mint'
                  : 'border-line bg-surface',
            )}
          >
            <span
              className={cn(
                'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-white',
                toast.tone === 'error' ? 'bg-crimson' : toast.tone === 'success' ? 'bg-emerald' : 'bg-amber',
              )}
            >
              {toast.tone === 'error' ? <X className="size-3" /> : <Check className="size-3" />}
            </span>
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-ink">{toast.title}</p>
              {toast.description && <p className="mt-0.5 text-[12px] leading-4 text-ink-soft">{toast.description}</p>}
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}

/* ------------------------------------------------------------- Empty state */

export function EmptyState({
  title,
  description,
  figure,
  action,
  className,
}: {
  title: string;
  description: string;
  figure?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-10 text-center', className)}>
      {figure && <div className="mb-4 w-full max-w-[260px]">{figure}</div>}
      <h3 className="text-[15px] font-bold text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-[13px] leading-5 text-muted">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-surface-sunk', className)} />;
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-muted" role="status">
      <Loader2 className="size-4 animate-spin" aria-hidden />
      <span className="text-[13px] font-normal">{label}</span>
    </div>
  );
}

export function Progress({ value, tone = 'amber' }: { value: number; tone?: 'amber' | 'emerald' | 'crimson' | 'cobalt' }) {
  const tones = {
    amber: 'bg-amber',
    emerald: 'bg-emerald',
    crimson: 'bg-crimson',
    cobalt: 'bg-cobalt',
  } as const;
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-sunk" role="presentation">
      <div
        className={cn('h-full origin-left rounded-full transition-transform duration-300', tones[tone])}
        style={{ transform: `scaleX(${Math.min(100, Math.max(0, value)) / 100})` }}
      />
    </div>
  );
}
