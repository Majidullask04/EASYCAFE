import React, { useState } from 'react'
import {
  X,
  Plus,
  Minus,
  Trash2,
  CreditCard,
  Banknote,
  QrCode,
  CheckCircle,
  Coffee,
  ShoppingBag,
  Search,
} from 'lucide-react'
import { MenuItem, Order, OrderItem, PaymentMethod } from '../types'

interface PosOrderModalProps {
  menuItems: MenuItem[]
  tables: string[]
  onClose: () => void
  onSubmitOrder: (order: Order) => void
  currency: string
  feeModel: string
  feeAmount: number
  isInline?: boolean
}

export const PosOrderModal: React.FC<PosOrderModalProps> = ({
  menuItems,
  tables,
  onClose,
  onSubmitOrder,
  currency,
  feeModel,
  feeAmount,
  isInline = false,
}) => {
  const [selectedTable, setSelectedTable] = useState('T01')
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [orderNotes, setOrderNotes] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [cart, setCart] = useState<{ item: MenuItem; quantity: number; notes: string }[]>([])

  const categories = ['All', 'Coffee', 'Beverages', 'Food', 'Bakery']

  const filteredItems = menuItems.filter(
    (item) =>
      item.available &&
      (selectedCategory === 'All' || item.category === selectedCategory) &&
      (searchQuery.trim() === '' || item.name.toLowerCase().includes(searchQuery.toLowerCase()))
  )

  const addToCart = (item: MenuItem) => {
    setCart((prev) => {
      const existing = prev.find((x) => x.item.id === item.id)
      if (existing) {
        return prev.map((x) => (x.item.id === item.id ? { ...x, quantity: x.quantity + 1 } : x))
      }
      return [...prev, { item, quantity: 1, notes: '' }]
    })
  }

  const updateQuantity = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((x) => {
          if (x.item.id === itemId) {
            const nextQty = x.quantity + delta
            return nextQty > 0 ? { ...x, quantity: nextQty } : null
          }
          return x
        })
        .filter(Boolean) as { item: MenuItem; quantity: number; notes: string }[]
    )
  }

  const subtotal = cart.reduce((sum, line) => sum + line.item.price * line.quantity, 0)
  const fee = feeModel === 'Customer pays' && subtotal > 0 ? feeAmount : 0
  const total = subtotal + fee

  const handlePlaceOrder = () => {
    if (cart.length === 0) return

    const orderNumber = `#EC-${Math.floor(1000 + Math.random() * 9000)}`
    const orderItems: OrderItem[] = cart.map((line) => ({
      name: line.item.name,
      quantity: line.quantity,
      price: line.item.price,
      emoji: line.item.emoji,
      notes: line.notes || undefined,
    }))

    const newOrder: Order = {
      id: orderNumber,
      table: selectedTable,
      customerName: customerName.trim() || undefined,
      customerPhone: customerPhone.trim() || undefined,
      items: orderItems,
      subtotal,
      fee,
      total,
      status: 'New',
      channel: selectedTable === 'Takeaway' ? 'Takeaway' : 'POS',
      paymentStatus: 'Paid',
      paymentMethod,
      createdAt: Date.now(),
      notes: orderNotes.trim() || undefined,
    }

    onSubmitOrder(newOrder)
    setCart([])
    setCustomerName('')
    setCustomerPhone('')
    setOrderNotes('')
    onClose()
  }

  const bodyContent = (
    <div className={isInline ? 'pos-body pos-body-inline' : 'pos-body'}>
      {/* LEFT: Menu Selector */}
      <div className="pos-menu-pane">
        {/* Search & Category Bar */}
        <div className="pos-search-cat-row">
          <div className="pos-search-box">
            <Search size={15} />
            <input
              type="text"
              placeholder="Search dishes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear-sm"
                onClick={() => setSearchQuery('')}
                title="Clear search"
              >
                ×
              </button>
            )}
          </div>

          <div className="pos-cat-bar">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`pos-cat-pill ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Dishes Grid */}
        <div className="pos-dish-grid">
          {filteredItems.map((dish) => {
            const inCart = cart.find((c) => c.item.id === dish.id)
            return (
              <div
                key={dish.id}
                className={`pos-dish-card ${inCart ? 'selected' : ''}`}
                onClick={() => addToCart(dish)}
              >
                <div className="pos-dish-emoji">{dish.emoji}</div>
                <div className="pos-dish-info">
                  <h4>{dish.name}</h4>
                  <strong>
                    {currency}
                    {dish.price}
                  </strong>
                </div>
                {inCart && <span className="pos-badge-qty">{inCart.quantity}</span>}
              </div>
            )
          })}
        </div>
      </div>

      {/* RIGHT: Order details & Bill */}
      <div className="pos-order-pane">
        <div className="order-pane-section">
          <label>Select Table / Outlet Zone</label>
          <div className="table-chip-grid">
            {tables.map((t) => (
              <button
                key={t}
                type="button"
                className={`table-chip ${selectedTable === t ? 'active' : ''}`}
                onClick={() => setSelectedTable(t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="order-pane-section guest-row">
          <input
            type="text"
            placeholder="Guest name (optional)"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
          />
          <input
            type="text"
            placeholder="Phone (optional)"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
          />
        </div>

        {/* Cart Items List */}
        <div className="pos-cart-list">
          <label>Order Items ({cart.length})</label>
          {cart.length === 0 ? (
            <div className="pos-cart-empty">Click dishes from the menu to add to bill</div>
          ) : (
            cart.map((line) => (
              <div className="pos-cart-row" key={line.item.id}>
                <div className="cart-row-title">
                  <span>{line.item.emoji}</span>
                  <div>
                    <strong>{line.item.name}</strong>
                    <small>
                      {currency}
                      {line.item.price} each
                    </small>
                  </div>
                </div>

                <div className="cart-row-controls">
                  <button type="button" onClick={() => updateQuantity(line.item.id, -1)}>
                    <Minus size={13} />
                  </button>
                  <span>{line.quantity}</span>
                  <button type="button" onClick={() => updateQuantity(line.item.id, 1)}>
                    <Plus size={13} />
                  </button>
                </div>

                <div className="cart-row-total">
                  <strong>
                    {currency}
                    {line.item.price * line.quantity}
                  </strong>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Special Instructions */}
        <div className="order-pane-section">
          <input
            type="text"
            placeholder="Kitchen notes (e.g. less ice, extra shot)..."
            value={orderNotes}
            onChange={(e) => setOrderNotes(e.target.value)}
            className="pos-note-input"
          />
        </div>

        {/* Payment Method Selector */}
        <div className="order-pane-section">
          <label>Payment Method</label>
          <div className="payment-method-selector">
            <button
              type="button"
              className={`pay-btn ${paymentMethod === 'UPI' ? 'active' : ''}`}
              onClick={() => setPaymentMethod('UPI')}
            >
              <QrCode size={16} />
              <span>UPI / QR</span>
            </button>
            <button
              type="button"
              className={`pay-btn ${paymentMethod === 'Cash' ? 'active' : ''}`}
              onClick={() => setPaymentMethod('Cash')}
            >
              <Banknote size={16} />
              <span>Cash</span>
            </button>
            <button
              type="button"
              className={`pay-btn ${paymentMethod === 'Card' ? 'active' : ''}`}
              onClick={() => setPaymentMethod('Card')}
            >
              <CreditCard size={16} />
              <span>Card</span>
            </button>
          </div>
        </div>

        {/* Order Total & Submit */}
        <div className="pos-bill-summary">
          <div className="bill-line">
            <span>Subtotal</span>
            <span>
              {currency}
              {subtotal}
            </span>
          </div>
          {fee > 0 && (
            <div className="bill-line fee">
              <span>EasyCafe Fee</span>
              <span>
                {currency}
                {fee}
              </span>
            </div>
          )}
          <div className="bill-line grand-total">
            <strong>Grand Total</strong>
            <strong>
              {currency}
              {total}
            </strong>
          </div>

          <button
            type="button"
            className="btn primary full-width pos-submit-btn"
            disabled={cart.length === 0}
            onClick={handlePlaceOrder}
          >
            Send to Kitchen ({currency}
            {total}) →
          </button>
        </div>
      </div>
    </div>
  )

  if (isInline) {
    return <div className="pos-register-view">{bodyContent}</div>
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="pos-modal" onClick={(e) => e.stopPropagation()}>
        {/* Modal Header */}
        <div className="pos-header">
          <div className="pos-title">
            <div className="brand-mark-sm">
              <ShoppingBag size={18} />
            </div>
            <div>
              <h2>New POS Order</h2>
              <span className="muted">Counter walk-in & phone orders</span>
            </div>
          </div>
          <button className="close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        {bodyContent}
      </div>
    </div>
  )
}
