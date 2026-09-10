import React from 'react'
import { X, Printer, Check, Coffee } from 'lucide-react'
import { Order } from '../types'

interface KotReceiptModalProps {
  order: Order
  onClose: () => void
  cafeName: string
  outletName: string
  currency: string
}

export const KotReceiptModal: React.FC<KotReceiptModalProps> = ({
  order,
  onClose,
  cafeName,
  outletName,
  currency,
}) => {
  const dateStr = new Date(order.createdAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <div className="modal-overlay">
      <div className="kot-modal">
        <div className="kot-actions-top">
          <button className="btn secondary" onClick={onClose}>
            Close
          </button>
          <button className="btn primary" onClick={() => window.print()}>
            <Printer size={15} /> Print Slip
          </button>
        </div>

        {/* Thermal Slip Simulation */}
        <div className="thermal-slip">
          <div className="slip-header">
            <div className="slip-logo">
              <Coffee size={20} />
            </div>
            <h2>{cafeName}</h2>
            <span>{outletName}</span>
            <div className="slip-divider-dashed" />
            <div className="slip-meta">
              <strong>KOT / RECEIPT: {order.id}</strong>
              <span>Table: {order.table}</span>
              <span>Time: {dateStr}</span>
              <span>Channel: {order.channel}</span>
            </div>
          </div>

          <div className="slip-divider" />

          <div className="slip-items">
            <div className="slip-item-header">
              <span>ITEM</span>
              <span>QTY</span>
              <span>AMT</span>
            </div>

            {order.items.map((it, idx) => (
              <div key={idx} className="slip-item-line">
                <span className="it-name">
                  {it.name}
                  {it.notes && <small className="it-notes">*{it.notes}</small>}
                </span>
                <span className="it-qty">{it.quantity}</span>
                <span className="it-amt">
                  {currency}
                  {it.price * it.quantity}
                </span>
              </div>
            ))}
          </div>

          <div className="slip-divider" />

          <div className="slip-totals">
            <div className="totals-line">
              <span>Subtotal</span>
              <span>
                {currency}
                {order.subtotal}
              </span>
            </div>
            {order.fee > 0 && (
              <div className="totals-line">
                <span>EasyCafe Fee</span>
                <span>
                  {currency}
                  {order.fee}
                </span>
              </div>
            )}
            <div className="totals-line grand">
              <strong>TOTAL</strong>
              <strong>
                {currency}
                {order.total}
              </strong>
            </div>
          </div>

          <div className="slip-divider-dashed" />

          <div className="slip-footer">
            <p>Payment: {order.paymentMethod} (PAID)</p>
            {order.notes && <p className="slip-chef-note">Special Request: {order.notes}</p>}
            <small>Thank you for choosing Easy Cafe!</small>
          </div>
        </div>
      </div>
    </div>
  )
}
