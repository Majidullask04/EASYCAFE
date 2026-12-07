/** Money is transported as integer paise and only formatted at the edge. */

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const inrExactFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function money(paise: number, options: { exact?: boolean } = {}) {
  const value = paise / 100;
  if (options.exact || !Number.isInteger(value)) {
    return inrExactFormatter.format(value);
  }
  return inrFormatter.format(value);
}

export function number(value: number) {
  return new Intl.NumberFormat('en-IN').format(value);
}

/** 06:42 — KDS elapsed clock. */
export function clock(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function since(date: string | Date) {
  const then = typeof date === 'string' ? new Date(date) : date;
  const seconds = Math.floor((Date.now() - then.getTime()) / 1000);
  if (seconds < 45) return 'just now';
  if (seconds < 90) return '1 min ago';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

export function timeOfDay(date: string | Date) {
  return new Date(date).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function dayLabel(date: string) {
  return new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', {
    weekday: 'short',
  });
}

export function orderCode(value: number | string) {
  if (typeof value === 'string' && value.includes('-')) return value;
  return `EC-${String(value).padStart(4, '0')}`;
}

/** Discount input is typed in rupees; the API wants paise. */
export function rupeesToPaise(input: string | number) {
  const parsed = typeof input === 'number' ? input : Number.parseFloat(input.replace(/[^\d.]/g, ''));
  if (!Number.isFinite(parsed)) return 0;
  return Math.round(parsed * 100);
}
