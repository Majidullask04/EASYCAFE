/**
 * Server-side money maths. The client never submits totals: every order is
 * re-priced from the database menu so GST, discounts and fees cannot be forged.
 * All amounts are integer paise.
 */

export interface PriceLineInput {
  menuItemId: string;
  nameSnapshot: string;
  diet: 'VEG' | 'NON_VEG' | 'EGG';
  quantity: number;
  /** Unit price including modifier deltas, in paise. */
  unitPrice: number;
  /** GST rate for this dish in basis points (500 = 5%). */
  gstRate: number;
  notes?: string | null;
  modifiers?: unknown;
}

export interface PricedLine extends PriceLineInput {
  lineTotal: number;
  cgst: number;
  sgst: number;
}

export interface PriceInput {
  lines: PriceLineInput[];
  /** Flat discount in paise, allocated proportionally across lines. */
  discount?: number;
  /** Fallback split rate when a dish has no explicit rate (basis points). */
  cgstRate: number;
  sgstRate: number;
  /** Platform/service fee in paise. */
  serviceFee?: number;
  feeModel?: 'CUSTOMER_FACED' | 'CAFE_FACED';
}

export interface PriceResult {
  lines: PricedLine[];
  subtotal: number;
  discount: number;
  cgst: number;
  sgst: number;
  serviceFee: number;
  total: number;
}

export const roundPaise = (value: number) => Math.round(value);

export function priceOrder(input: PriceInput): PriceResult {
  const lines = input.lines.map((line) => ({
    ...line,
    lineTotal: roundPaise(line.unitPrice * line.quantity),
    cgst: 0,
    sgst: 0,
  }));

  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const discount = Math.min(Math.max(roundPaise(input.discount ?? 0), 0), subtotal);

  let allocated = 0;
  lines.forEach((line, index) => {
    const isLast = index === lines.length - 1;
    const share = isLast
      ? discount - allocated
      : subtotal === 0
        ? 0
        : roundPaise((line.lineTotal / subtotal) * discount);
    allocated += share;

    const taxable = Math.max(line.lineTotal - share, 0);
    const rate = line.gstRate > 0 ? line.gstRate : input.cgstRate + input.sgstRate;
    const half = roundPaise((taxable * rate) / 2 / 10_000);
    line.cgst = half;
    line.sgst = half;
  });

  const cgst = lines.reduce((sum, line) => sum + line.cgst, 0);
  const sgst = lines.reduce((sum, line) => sum + line.sgst, 0);
  const feeModel = input.feeModel ?? 'CUSTOMER_FACED';
  const serviceFee = feeModel === 'CUSTOMER_FACED' ? Math.max(roundPaise(input.serviceFee ?? 0), 0) : 0;

  return {
    lines,
    subtotal,
    discount,
    cgst,
    sgst,
    serviceFee,
    total: subtotal - discount + cgst + sgst + serviceFee,
  };
}

/** Human order number shown on KOT and bills: EC-1042. */
export function formatOrderNumber(prefix: string, value: number) {
  return `${prefix.toUpperCase()}-${String(value).padStart(4, '0')}`;
}
