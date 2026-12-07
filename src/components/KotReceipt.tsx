import { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import type { Order } from '../lib/types';
import { money, timeOfDay } from '../lib/format';
import { Button } from './ui';
import { createPortal } from 'react-dom';

interface ReceiptProps {
  order: Order;
  variant?: 'kot' | 'bill';
  cafe: {
    name: string;
    gstin?: string | null;
    fssai?: string | null;
    address?: string | null;
    city?: string | null;
    phone?: string | null;
    kotHeader?: string;
    kotFooter?: string;
  };
}

/** 80mm thermal layout — no emoji, monospaced figures, dashed tear lines. */
export function Receipt({ order, variant = 'kot', cafe }: ReceiptProps) {
  const isBill = variant === 'bill';
  const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="receipt">
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: '0.04em' }}>{cafe.name.toUpperCase()}</div>
        {cafe.address && <div style={{ fontSize: 9.5 }}>{cafe.address}</div>}
        {cafe.city && <div style={{ fontSize: 9.5 }}>{cafe.city}</div>}
        {cafe.phone && <div style={{ fontSize: 9.5 }}>{cafe.phone}</div>}
        {isBill && cafe.gstin && <div style={{ fontSize: 9.5 }}>GSTIN {cafe.gstin}</div>}
        {isBill && cafe.fssai && <div style={{ fontSize: 9.5 }}>FSSAI {cafe.fssai}</div>}
      </div>

      <div className="receipt-rule" />

      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
        <span>{isBill ? 'TAX INVOICE' : 'KITCHEN ORDER'}</span>
        <span>#{order.code}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>{order.tableName ? `Table ${order.tableName}` : order.channel === 'TAKEAWAY' ? 'Takeaway' : 'Counter'}</span>
        <span>{timeOfDay(order.createdAt)}</span>
      </div>
      {order.customerName && <div>Guest: {order.customerName}</div>}
      {order.createdBy?.name && !isBill && <div>Cashier: {order.createdBy.name}</div>}

      <div className="receipt-rule" />

      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.id} style={{ verticalAlign: 'top' }}>
              <td style={{ width: 18, fontWeight: 700 }}>{item.quantity}×</td>
              <td>
                <div style={{ fontWeight: 600 }}>{item.nameSnapshot}</div>
                {item.modifiers?.map((modifier) => (
                  <div key={modifier.name} style={{ fontSize: 9.5 }}>
                    + {modifier.name}
                  </div>
                ))}
                {item.notes && <div style={{ fontSize: 9.5, fontStyle: 'italic' }}>note: {item.notes}</div>}
              </td>
              {isBill && <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{money(item.lineTotal - 0)}</td>}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="receipt-rule" />

      {isBill ? (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Subtotal</span>
            <span>{money(order.subtotal)}</span>
          </div>
          {order.discount > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Discount</span>
              <span>-{money(order.discount)}</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>CGST</span>
            <span>{money(order.cgst)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>SGST</span>
            <span>{money(order.sgst)}</span>
          </div>
          {order.serviceFee > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Service fee</span>
              <span>{money(order.serviceFee)}</span>
            </div>
          )}
          <div className="receipt-rule" />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700 }}>
            <span>TOTAL</span>
            <span>{money(order.total)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2 }}>
            <span>Paid by</span>
            <span>{order.paymentMethod}</span>
          </div>
        </>
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
            <span>ITEMS</span>
            <span>{totalQty}</span>
          </div>
          {order.notes && <div style={{ marginTop: 4 }}>Note: {order.notes}</div>}
        </>
      )}

      <div className="receipt-rule" />

      <div style={{ textAlign: 'center', fontSize: 9.5 }}>
        {isBill ? cafe.kotFooter : cafe.kotHeader}
        <br />
        {isBill ? 'Thank you — please visit again.' : 'Fire immediately · 12 min SLA'}
      </div>
    </div>
  );
}

export function ReceiptModal({
  order,
  variant = 'kot',
  cafe,
  onClose,
}: {
  order: Order | null;
  variant?: 'kot' | 'bill';
  cafe: ReceiptProps['cafe'];
  onClose: () => void;
}) {
  useEffect(() => {
    if (!order) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [order, onClose]);

  if (!order) return null;

  return createPortal(
    <div className="print-root fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-espresso/45 p-4 sm:p-8">
      <div className="w-full max-w-sm">
        <div className="no-print mb-3 flex items-center justify-between">
          <p className="text-[13px] font-bold text-white">
            {variant === 'bill' ? 'GST bill preview' : 'KOT preview'} · 80mm
          </p>
          <div className="flex items-center gap-2">
            <Button size="sm" icon={<Printer className="size-3.5" />} onClick={() => window.print()}>
              Print
            </Button>
            <button
              onClick={onClose}
              aria-label="Close receipt"
              className="flex size-8 items-center justify-center rounded-md bg-white/10 text-white hover:bg-white/20"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
        <div className="overflow-hidden rounded-md bg-white shadow-lift">
          <Receipt order={order} variant={variant} cafe={cafe} />
        </div>
      </div>
    </div>,
    document.body,
  );
}
