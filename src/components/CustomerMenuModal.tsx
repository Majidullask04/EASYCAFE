import React, { useState, useEffect } from 'react'
import {
  X,
  Coffee,
  Plus,
  Minus,
  ShoppingBag,
  Search,
  CheckCircle2,
  Clock,
  Sparkles,
  ChevronRight,
  Flame,
  Utensils,
  ArrowLeft,
  Smartphone,
  ExternalLink,
} from 'lucide-react'
import { MenuItem, Order, OrderItem } from '../types'

interface CustomerMenuModalProps {
  initialTable?: string
  menuItems: MenuItem[]
  tables: string[]
  onClose: () => void
  onPlaceOrder: (order: Order) => void
  orders: Order[]
  currency: string
  feeModel: string
  feeAmount: number
}

export const CustomerMenuModal: React.FC<CustomerMenuModalProps> = ({
  initialTable = 'T04',
  menuItems,
  tables,
  onClose,
  onPlaceOrder,
  orders,
  currency,
  feeModel,
  feeAmount,
}) => {
  const [table, setTable] = useState(initialTable)
  const [selectedCategory, setSelectedCategory] = useState('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [vegOnly, setVegOnly] = useState(false)
  const [cart, setCart] = useState<{ item: MenuItem; quantity: number }[]>([])
  const [showCartDrawer, setShowCartDrawer] = useState(false)
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [chefNotes, setChefNotes] = useState('')
  const [activePlacedOrderId, setActivePlacedOrderId] = useState<string | null>(null)

  const categories = [
    'ALL',
    ...Array.from(new Set(menuItems.map((m) => m.category).filter(Boolean))),
  ]

  // Find active tracked order if exists or active order on this table
  const trackedOrder =
    orders.find((o) => o.id === activePlacedOrderId) ||
    (activePlacedOrderId
      ? orders.find((o) => o.table === table && (o.status === 'New' || o.status === 'Preparing' || o.status === 'Ready'))
      : null)

  const filteredItems = menuItems.filter((i) => {
    if (selectedCategory !== 'ALL' && i.category !== selectedCategory) return false
    if (vegOnly && !i.isVeg) return false
    if (
      searchQuery &&
      !i.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !i.description.toLowerCase().includes(searchQuery.toLowerCase())
    ) {
      return false
    }
    return true
  })

  const addToCart = (item: MenuItem) => {
    setCart((prev) => {
      const exists = prev.find((x) => x.item.id === item.id)
      if (exists) {
        return prev.map((x) => (x.item.id === item.id ? { ...x, quantity: x.quantity + 1 } : x))
      }
      return [...prev, { item, quantity: 1 }]
    })
  }

  const updateQuantity = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((x) => {
          if (x.item.id === itemId) {
            const next = x.quantity + delta
            return next > 0 ? { ...x, quantity: next } : null
          }
          return x
        })
        .filter(Boolean) as { item: MenuItem; quantity: number }[]
    )
  }

  const cartCount = cart.reduce((sum, line) => sum + line.quantity, 0)
  const subtotal = cart.reduce((sum, line) => sum + line.item.price * line.quantity, 0)
  const fee = feeModel === 'Customer pays' && subtotal > 0 ? feeAmount : 0
  const grandTotal = subtotal + fee

  const handleCheckout = () => {
    if (cart.length === 0) return

    const orderId = `#EC-${Math.floor(1000 + Math.random() * 9000)}`
    const orderItems: OrderItem[] = cart.map((line) => ({
      name: line.item.name,
      quantity: line.quantity,
      price: line.item.price,
      emoji: line.item.emoji,
    }))

    const newOrder: Order = {
      id: orderId,
      table,
      customerName: customerName.trim() || 'Guest',
      customerPhone: customerPhone.trim() || undefined,
      items: orderItems,
      subtotal,
      fee,
      total: grandTotal,
      status: 'New',
      channel: 'QR',
      paymentStatus: 'Paid',
      paymentMethod: 'UPI',
      createdAt: Date.now(),
      notes: chefNotes.trim() || undefined,
    }

    onPlaceOrder(newOrder)
    setActivePlacedOrderId(orderId)
    setCart([])
    setShowCartDrawer(false)
  }

  return (
    <div className="modal-overlay customer-overlay">
      <div className="customer-phone-frame">
        {/* Phone Speaker Notch */}
        <div className="phone-notch">
          <span className="notch-speaker" />
          <span className="notch-camera" />
        </div>

        {/* Close Button */}
        <button className="phone-close-btn" onClick={onClose} title="Close customer simulator">
          <X size={18} />
        </button>

        {/* TRACKED LIVE ORDER VIEW */}
        {trackedOrder ? (
          <div className="customer-tracker-screen">
            <div className="tracker-top-bar">
              <button className="back-link" onClick={() => setActivePlacedOrderId(null)}>
                <ArrowLeft size={16} /> Back to Menu
              </button>
              <span className="live-pulse-badge">● Live Kitchen Sync</span>
            </div>

            <div className="tracker-hero">
              <div className="tracker-icon-box">
                {trackedOrder.status === 'New' && <Clock size={32} className="spin-slow" />}
                {trackedOrder.status === 'Preparing' && <Flame size={32} className="flicker" />}
                {trackedOrder.status === 'Ready' && <Coffee size={32} className="bounce" />}
                {trackedOrder.status === 'Completed' && <CheckCircle2 size={32} className="text-green" />}
              </div>

              <h2>
                {trackedOrder.status === 'New' && 'Order Placed!'}
                {trackedOrder.status === 'Preparing' && 'Kitchen is Preparing!'}
                {trackedOrder.status === 'Ready' && 'Your Order is Ready!'}
                {trackedOrder.status === 'Completed' && 'Served & Completed!'}
              </h2>

              <span className="tracker-order-id">{trackedOrder.id}</span>
              <p className="tracker-subtitle">
                {trackedOrder.status === 'New' &&
                  'Waiting for our barista to accept your order.'}
                {trackedOrder.status === 'Preparing' &&
                  'Fresh artisanal beans being ground & brewed.'}
                {trackedOrder.status === 'Ready' &&
                  `Please pick up at counter or served to ${trackedOrder.table}.`}
                {trackedOrder.status === 'Completed' &&
                  'Thank you for visiting Easy Cafe! Enjoy your meal.'}
              </p>
            </div>

            {/* Stepper Progress Bar */}
            <div className="order-stepper">
              {[
                { label: 'Placed', status: 'New' },
                { label: 'Preparing', status: 'Preparing' },
                { label: 'Ready', status: 'Ready' },
                { label: 'Completed', status: 'Completed' },
              ].map((step, idx) => {
                const statusOrder = ['New', 'Preparing', 'Ready', 'Completed']
                const currentIdx = statusOrder.indexOf(trackedOrder.status)
                const isPassed = currentIdx >= idx
                const isCurrent = currentIdx === idx

                return (
                  <div
                    key={step.status}
                    className={`stepper-step ${isPassed ? 'completed' : ''} ${
                      isCurrent ? 'active' : ''
                    }`}
                  >
                    <div className="step-circle">{isPassed ? '✓' : idx + 1}</div>
                    <span className="step-label">{step.label}</span>
                  </div>
                )
              })}
            </div>

            {/* Order Items Summary */}
            <div className="tracker-items-card">
              <div className="tracker-card-head">
                <strong>Table {trackedOrder.table}</strong>
                <span>
                  {currency}
                  {trackedOrder.total} Paid
                </span>
              </div>
              <div className="tracker-item-lines">
                {trackedOrder.items.map((it, idx) => (
                  <div key={idx} className="tracker-line">
                    <span>
                      {it.quantity} × {it.name}
                    </span>
                    <span>
                      {currency}
                      {it.price * it.quantity}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="tracker-footer">
              <button
                className="btn primary full-width"
                onClick={() => setActivePlacedOrderId(null)}
              >
                Order More Items →
              </button>
            </div>
          </div>
        ) : (
          /* REGULAR CUSTOMER MENU SCREEN */
          <div className="customer-scroll-content">
            {/* Cafe Brand Banner */}
            <div className="customer-header-bar">
              <div className="cafe-branding">
                <div className="cafe-logo-sm">
                  <Coffee size={18} />
                </div>
                <div>
                  <h3>Easy Cafe</h3>
                  <div className="table-selector-pill">
                    <span>Table</span>
                    <select value={table} onChange={(e) => setTable(e.target.value)}>
                      {tables.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <span className="kitchen-open-pill">● Open</span>
            </div>

            {/* Hero Welcome */}
            <div className="customer-hero-card">
              <span className="hero-tag">Specialty Brews & Bakery</span>
              <h2>What would you like today?</h2>
              <p>Order from your table and our baristas will serve you.</p>
            </div>

            {/* Search & Veg Filter */}
            <div className="customer-search-section">
              <div className="cust-search-box">
                <Search size={15} />
                <input
                  type="text"
                  placeholder="Search coffee, toast, snacks..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <button
                className={`veg-toggle-btn ${vegOnly ? 'active' : ''}`}
                onClick={() => setVegOnly(!vegOnly)}
              >
                <span className="veg-indicator" />
                <span>Veg Only</span>
              </button>
            </div>

            {/* Category Pills */}
            <div className="customer-cat-scroll">
              {categories.map((c) => (
                <button
                  key={c}
                  className={`cust-cat-chip ${selectedCategory === c ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(c)}
                >
                  {c}
                </button>
              ))}
            </div>

            {/* Items List */}
            <div className="customer-dishes-list">
              {filteredItems.map((dish) => {
                const inCart = cart.find((c) => c.item.id === dish.id)
                return (
                  <div className="cust-dish-card" key={dish.id}>
                    <div className="cust-dish-emoji">{dish.emoji}</div>

                    <div className="cust-dish-details">
                      <div className="dish-name-row">
                        <span className={`veg-dot ${dish.isVeg ? 'veg' : 'non-veg'}`} />
                        <h4>{dish.name}</h4>
                      </div>
                      <p className="cust-dish-desc">{dish.description}</p>
                      <strong className="cust-dish-price">
                        {currency}
                        {dish.price}
                      </strong>
                    </div>

                    <div className="cust-add-action">
                      {!dish.available ? (
                        <span className="cust-soldout-pill" style={{ fontSize: '11px', color: '#ef4444', background: '#fee2e2', padding: '4px 8px', borderRadius: '6px', fontWeight: 600 }}>
                          Sold Out
                        </span>
                      ) : inCart ? (
                        <div className="cust-qty-box">
                          <button onClick={() => updateQuantity(dish.id, -1)}>
                            <Minus size={13} />
                          </button>
                          <span>{inCart.quantity}</span>
                          <button onClick={() => updateQuantity(dish.id, 1)}>
                            <Plus size={13} />
                          </button>
                        </div>
                      ) : (
                        <button className="cust-add-btn" onClick={() => addToCart(dish)}>
                          <Plus size={15} /> ADD
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Sticky Cart Floating Bar */}
            {cart.length > 0 && (
              <div className="customer-cart-float" onClick={() => setShowCartDrawer(true)}>
                <div className="cart-float-left">
                  <div className="cart-count-badge">{cartCount}</div>
                  <div>
                    <strong>View Cart</strong>
                    <small>
                      {currency}
                      {grandTotal} total
                    </small>
                  </div>
                </div>

                <div className="cart-float-right">
                  <span>Checkout →</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* CART CHECKOUT DRAWER */}
        {showCartDrawer && (
          <div className="cart-drawer-overlay">
            <div className="cart-drawer">
              <div className="drawer-header">
                <div className="drawer-title">
                  <ShoppingBag size={18} />
                  <h3>Your Order (Table {table})</h3>
                </div>
                <button className="drawer-close" onClick={() => setShowCartDrawer(false)}>
                  <X size={18} />
                </button>
              </div>

              <div className="drawer-items-list">
                {cart.map((line) => (
                  <div className="drawer-line" key={line.item.id}>
                    <span className="line-emoji">{line.item.emoji}</span>
                    <div className="line-name-price">
                      <strong>{line.item.name}</strong>
                      <small>
                        {currency}
                        {line.item.price}
                      </small>
                    </div>

                    <div className="drawer-qty-controls">
                      <button onClick={() => updateQuantity(line.item.id, -1)}>
                        <Minus size={12} />
                      </button>
                      <span>{line.quantity}</span>
                      <button onClick={() => updateQuantity(line.item.id, 1)}>
                        <Plus size={12} />
                      </button>
                    </div>

                    <strong className="line-total">
                      {currency}
                      {line.item.price * line.quantity}
                    </strong>
                  </div>
                ))}
              </div>

              {/* Notes input */}
              <div className="drawer-notes">
                <input
                  type="text"
                  placeholder="Special instructions (e.g. less ice, oat milk)..."
                  value={chefNotes}
                  onChange={(e) => setChefNotes(e.target.value)}
                />
              </div>

              {/* Guest name */}
              <div className="drawer-guest-inputs">
                <input
                  type="text"
                  placeholder="Your Name (optional)"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                />
              </div>

              {/* Price Breakdown */}
              <div className="drawer-bill-summary">
                <div className="bill-row">
                  <span>Item Subtotal</span>
                  <span>
                    {currency}
                    {subtotal}
                  </span>
                </div>
                {fee > 0 && (
                  <div className="bill-row fee">
                    <span>EasyCafe Convenience Fee</span>
                    <span>
                      {currency}
                      {fee}
                    </span>
                  </div>
                )}
                <div className="bill-row total">
                  <strong>Total to Pay</strong>
                  <strong>
                    {currency}
                    {grandTotal}
                  </strong>
                </div>

                <button className="btn primary full-width checkout-btn" onClick={handleCheckout}>
                  Place Order ({currency}
                  {grandTotal}) ➔
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
