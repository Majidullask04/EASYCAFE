import React, { useState, useEffect } from 'react'
import {
  Coffee,
  Plus,
  Minus,
  ShoppingBag,
  Search,
  CheckCircle2,
  Clock,
  Flame,
  Utensils,
  ArrowLeft,
  Smartphone,
  ExternalLink,
  ShieldCheck,
  Zap,
  Tag,
  Receipt,
  X,
  Sparkles,
} from 'lucide-react'
import { MenuItem, Order, OrderItem } from '../types'

interface CustomerStandalonePageProps {
  table: string
  menuItems: MenuItem[]
  tables: string[]
  onPlaceOrder: (order: Order) => void
  orders: Order[]
  currency: string
  feeModel: string
  feeAmount: number
  cafeName: string
  outletName: string
  onSwitchToStaff: () => void
}

export const CustomerStandalonePage: React.FC<CustomerStandalonePageProps> = ({
  table: initialTable,
  menuItems,
  tables,
  onPlaceOrder,
  orders,
  currency,
  feeModel,
  feeAmount,
  cafeName,
  outletName,
  onSwitchToStaff,
}) => {
  const [table, setTable] = useState(initialTable || 'T01')
  const [selectedCategory, setSelectedCategory] = useState('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [vegOnly, setVegOnly] = useState(false)
  const [cart, setCart] = useState<{ item: MenuItem; quantity: number }[]>([])
  const [showCartDrawer, setShowCartDrawer] = useState(false)
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [chefNotes, setChefNotes] = useState('')
  const [activePlacedOrderId, setActivePlacedOrderId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(`easycafe_active_order_${initialTable}`) || null
    } catch {
      return null
    }
  })

  // Dynamic categories derived in real-time from actual menuItems
  const dynamicCategories = [
    'ALL',
    ...Array.from(new Set(menuItems.map((m) => m.category).filter(Boolean))),
  ]

  // Track active order: either from activePlacedOrderId, or the most recent active order for this table
  const activeTableOrder =
    orders.find((o) => o.id === activePlacedOrderId) ||
    orders.find(
      (o) =>
        o.table.toLowerCase() === table.toLowerCase() &&
        (o.status === 'New' || o.status === 'Preparing' || o.status === 'Ready')
    )

  // Save active order ID to localStorage so refreshing keeps tracking
  useEffect(() => {
    if (activePlacedOrderId) {
      try {
        localStorage.setItem(`easycafe_active_order_${table}`, activePlacedOrderId)
      } catch {
        // ignore
      }
    }
  }, [activePlacedOrderId, table])

  // Filter items in real time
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
    if (!item.available) return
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
    <div className="standalone-customer-root">
      {/* Top Staff Switch / Status Header */}
      <div className="customer-top-utility-bar">
        <div className="utility-left">
          <span className="live-sync-indicator">
            <span className="live-pulse-dot" />
            <span>Real-Time Kitchen Sync Active</span>
          </span>
        </div>
        <div className="utility-right">
          <button className="btn-staff-portal" onClick={onSwitchToStaff}>
            <span>Operator / Staff Dashboard</span>
            <ArrowLeft size={13} style={{ transform: 'rotate(180deg)' }} />
          </button>
        </div>
      </div>

      <div className="customer-main-wrapper">
        {/* Main Content Pane */}
        {activeTableOrder && activePlacedOrderId === activeTableOrder.id ? (
          /* REAL-TIME ORDER TRACKING SCREEN */
          <div className="customer-tracker-container">
            <div className="tracker-nav-header">
              <button
                className="btn-back-menu"
                onClick={() => setActivePlacedOrderId(null)}
              >
                <ArrowLeft size={16} /> Back to Menu
              </button>
              <div className="tracker-table-badge">
                <span>Table {activeTableOrder.table}</span>
              </div>
            </div>

            <div className="tracker-card-hero">
              <div className="tracker-icon-circle">
                {activeTableOrder.status === 'New' && <Clock size={36} className="spin-slow text-amber" />}
                {activeTableOrder.status === 'Preparing' && <Flame size={36} className="flicker text-orange" />}
                {activeTableOrder.status === 'Ready' && <Coffee size={36} className="bounce text-emerald" />}
                {activeTableOrder.status === 'Completed' && <CheckCircle2 size={36} className="text-green" />}
                {activeTableOrder.status === 'Cancelled' && <X size={36} className="text-red" />}
              </div>

              <h2>
                {activeTableOrder.status === 'New' && 'Order Placed & Sent to Kitchen!'}
                {activeTableOrder.status === 'Preparing' && 'Baristas are Preparing Your Order!'}
                {activeTableOrder.status === 'Ready' && 'Your Order is Ready to Serve!'}
                {activeTableOrder.status === 'Completed' && 'Served & Completed!'}
                {activeTableOrder.status === 'Cancelled' && 'Order Cancelled'}
              </h2>

              <span className="order-receipt-id">{activeTableOrder.id}</span>
              <p className="order-status-hint">
                {activeTableOrder.status === 'New' &&
                  'The barista has received your ticket and is preparing fresh ingredients.'}
                {activeTableOrder.status === 'Preparing' &&
                  'Your coffee is being brewed fresh and food items are hot off the press.'}
                {activeTableOrder.status === 'Ready' &&
                  `Order is ready! Please collect at counter or our staff will deliver to ${activeTableOrder.table}.`}
                {activeTableOrder.status === 'Completed' &&
                  'Thank you for dining with us at Easy Cafe! Enjoy your food and coffee.'}
                {activeTableOrder.status === 'Cancelled' &&
                  'This order was cancelled by staff. Please contact the front desk.'}
              </p>
            </div>

            {/* Stepper Progress */}
            <div className="tracker-stepper-box">
              {[
                { label: 'Placed', status: 'New' },
                { label: 'Preparing', status: 'Preparing' },
                { label: 'Ready', status: 'Ready' },
                { label: 'Completed', status: 'Completed' },
              ].map((step, idx) => {
                const statusOrder = ['New', 'Preparing', 'Ready', 'Completed']
                const currentIdx = statusOrder.indexOf(activeTableOrder.status)
                const isPassed = currentIdx >= idx
                const isCurrent = currentIdx === idx

                return (
                  <div
                    key={step.status}
                    className={`stepper-item ${isPassed ? 'passed' : ''} ${
                      isCurrent ? 'active' : ''
                    }`}
                  >
                    <div className="stepper-circle">
                      {isPassed && !isCurrent ? '✓' : idx + 1}
                    </div>
                    <span className="stepper-label">{step.label}</span>
                  </div>
                )
              })}
            </div>

            {/* Order Items Review */}
            <div className="tracker-receipt-box">
              <div className="receipt-header">
                <strong>Table {activeTableOrder.table} Bill</strong>
                <span className="receipt-paid">
                  {currency}
                  {activeTableOrder.total} · {activeTableOrder.paymentStatus}
                </span>
              </div>
              <div className="receipt-items">
                {activeTableOrder.items.map((it, idx) => (
                  <div key={idx} className="receipt-line">
                    <span className="line-desc">
                      {it.emoji} {it.quantity} × {it.name}
                    </span>
                    <span className="line-price">
                      {currency}
                      {it.price * it.quantity}
                    </span>
                  </div>
                ))}
              </div>
              {activeTableOrder.notes && (
                <div className="receipt-notes">
                  <small>Kitchen Instructions: "{activeTableOrder.notes}"</small>
                </div>
              )}
            </div>

            <div className="tracker-actions">
              <button
                className="btn primary glow full-width"
                onClick={() => setActivePlacedOrderId(null)}
              >
                + Order Additional Items for Table {table}
              </button>
            </div>
          </div>
        ) : (
          /* REAL-TIME PRODUCT CATALOGUE & MENU */
          <div className="customer-catalogue-container">
            {/* Cafe Brand & Table Bar */}
            <header className="customer-brand-header">
              <div className="brand-info">
                <div className="brand-logo">
                  <Coffee size={22} />
                </div>
                <div>
                  <h1 className="cafe-title">{cafeName}</h1>
                  <span className="cafe-outlet">{outletName}</span>
                </div>
              </div>

              <div className="table-selector-box">
                <span className="table-label">SEATED AT</span>
                <select
                  value={table}
                  onChange={(e) => {
                    setTable(e.target.value)
                    const activeOrder = orders.find(
                      (o) =>
                        o.table.toLowerCase() === e.target.value.toLowerCase() &&
                        (o.status === 'New' || o.status === 'Preparing' || o.status === 'Ready')
                    )
                    if (activeOrder) {
                      setActivePlacedOrderId(activeOrder.id)
                    }
                  }}
                  className="table-select-input"
                >
                  {tables.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </header>

            {/* Active Table Order Banner (If Table has an existing in-kitchen order) */}
            {activeTableOrder && (
              <div
                className="active-table-order-banner"
                onClick={() => setActivePlacedOrderId(activeTableOrder.id)}
              >
                <div className="banner-left">
                  <Zap size={16} className="text-amber spin-slow" />
                  <div>
                    <strong>Order in Progress ({activeTableOrder.id})</strong>
                    <span>Status: {activeTableOrder.status} · Click to track live</span>
                  </div>
                </div>
                <button className="btn-view-tracker">Track →</button>
              </div>
            )}

            {/* Welcome Greeting Banner */}
            <div className="customer-welcome-hero">
              <div className="hero-text">
                <span className="hero-pill">⚡ Instant Contactless Dine-In</span>
                <h2>Delicious Food & Craft Coffee</h2>
                <p>Everything is freshly made to order. Real-time live status tracking.</p>
              </div>
            </div>

            {/* Search & Veg-Only Filter */}
            <div className="search-filter-row">
              <div className="customer-search-bar">
                <Search size={16} />
                <input
                  type="text"
                  placeholder="Search coffee, bowls, snacks, bakery..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button className="search-clear" onClick={() => setSearchQuery('')}>
                    <X size={14} />
                  </button>
                )}
              </div>

              <button
                className={`veg-filter-chip ${vegOnly ? 'active' : ''}`}
                onClick={() => setVegOnly(!vegOnly)}
                title="Filter vegetarian items only"
              >
                <span className="veg-badge-dot" />
                <span>Veg Only</span>
              </button>
            </div>

            {/* Dynamic Real-Time Category Chips */}
            <div className="category-scroll-strip">
              {dynamicCategories.map((cat) => {
                const count =
                  cat === 'ALL'
                    ? menuItems.length
                    : menuItems.filter((m) => m.category === cat).length
                return (
                  <button
                    key={cat}
                    className={`category-pill ${selectedCategory === cat ? 'active' : ''}`}
                    onClick={() => setSelectedCategory(cat)}
                  >
                    <span>{cat}</span>
                    <span className="category-count">{count}</span>
                  </button>
                )
              })}
            </div>

            {/* Products Matrix / Dishes List */}
            <div className="products-grid-section">
              <div className="section-title-row">
                <h3>
                  {selectedCategory === 'ALL' ? 'All Menu Products' : selectedCategory} (
                  {filteredItems.length})
                </h3>
                <span className="real-time-badge">● Live Menu Status</span>
              </div>

              {filteredItems.length === 0 ? (
                <div className="no-items-placeholder">
                  <Utensils size={36} color="#94a3b8" />
                  <h4>No dishes match your search</h4>
                  <p>Try searching for something else or clear the filters.</p>
                  <button
                    className="btn secondary btn-sm"
                    onClick={() => {
                      setSearchQuery('')
                      setSelectedCategory('ALL')
                      setVegOnly(false)
                    }}
                  >
                    Clear All Filters
                  </button>
                </div>
              ) : (
                <div className="dishes-grid">
                  {filteredItems.map((dish) => {
                    const inCart = cart.find((c) => c.item.id === dish.id)
                    const isAvailable = dish.available !== false

                    return (
                      <div
                        key={dish.id}
                        className={`dish-product-card ${!isAvailable ? 'sold-out' : ''}`}
                      >
                        <div className="dish-top-row">
                          <span className="dish-emoji">{dish.emoji}</span>
                          <div className="dish-badges">
                            {dish.isBestseller && (
                              <span className="badge-bestseller">
                                <Sparkles size={11} /> Bestseller
                              </span>
                            )}
                            <span
                              className={`veg-indicator-box ${
                                dish.isVeg ? 'veg' : 'non-veg'
                              }`}
                              title={dish.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
                            >
                              <span className="inner-dot" />
                            </span>
                          </div>
                        </div>

                        <div className="dish-info-body">
                          <div className="dish-title-row">
                            <h4>{dish.name}</h4>
                          </div>
                          <p className="dish-desc">{dish.description}</p>
                          <div className="dish-category-tag">
                            <Tag size={11} /> {dish.category}
                          </div>
                        </div>

                        <div className="dish-footer-action">
                          <div className="dish-price-box">
                            <strong className="dish-price">
                              {currency}
                              {dish.price}
                            </strong>
                            {!isAvailable ? (
                              <span className="sold-out-pill">Sold Out</span>
                            ) : (
                              <span className="available-pill">Available</span>
                            )}
                          </div>

                          <div className="dish-action-button-area">
                            {!isAvailable ? (
                              <button className="btn-dish-disabled" disabled>
                                Unavailable
                              </button>
                            ) : inCart ? (
                              <div className="quantity-stepper">
                                <button
                                  className="stepper-btn"
                                  onClick={() => updateQuantity(dish.id, -1)}
                                  title="Decrease quantity"
                                >
                                  <Minus size={13} />
                                </button>
                                <span className="stepper-count">{inCart.quantity}</span>
                                <button
                                  className="stepper-btn"
                                  onClick={() => updateQuantity(dish.id, 1)}
                                  title="Increase quantity"
                                >
                                  <Plus size={13} />
                                </button>
                              </div>
                            ) : (
                              <button
                                className="btn-add-dish"
                                onClick={() => addToCart(dish)}
                              >
                                <Plus size={14} /> ADD
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Floating Sticky Cart Bottom Bar */}
            {cart.length > 0 && (
              <div
                className="customer-floating-cart-bar"
                onClick={() => setShowCartDrawer(true)}
              >
                <div className="cart-bar-left">
                  <div className="cart-badge-count">{cartCount}</div>
                  <div>
                    <span className="cart-bar-label">View Your Order</span>
                    <strong className="cart-bar-amount">
                      {currency}
                      {grandTotal}
                    </strong>
                  </div>
                </div>

                <div className="cart-bar-right">
                  <span>Checkout Table {table} →</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Cart & Checkout Slide-Over / Modal Drawer */}
      {showCartDrawer && (
        <div className="cart-drawer-backdrop" onClick={() => setShowCartDrawer(false)}>
          <div className="cart-drawer-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-sheet-header">
              <div className="drawer-title-group">
                <ShoppingBag size={20} className="text-amber" />
                <div>
                  <h3>Your Table Order</h3>
                  <span>{table} · EasyCafe Fast Order</span>
                </div>
              </div>
              <button
                className="drawer-close-btn"
                onClick={() => setShowCartDrawer(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="drawer-sheet-body">
              <div className="drawer-dish-list">
                {cart.map((line) => (
                  <div className="drawer-dish-row" key={line.item.id}>
                    <span className="dish-row-emoji">{line.item.emoji}</span>
                    <div className="dish-row-details">
                      <strong>{line.item.name}</strong>
                      <span className="dish-row-unit-price">
                        {currency}
                        {line.item.price} each
                      </span>
                    </div>

                    <div className="drawer-qty-stepper">
                      <button onClick={() => updateQuantity(line.item.id, -1)}>
                        <Minus size={12} />
                      </button>
                      <span>{line.quantity}</span>
                      <button onClick={() => updateQuantity(line.item.id, 1)}>
                        <Plus size={12} />
                      </button>
                    </div>

                    <strong className="dish-row-total">
                      {currency}
                      {line.item.price * line.quantity}
                    </strong>
                  </div>
                ))}
              </div>

              {/* Kitchen Special Notes */}
              <div className="drawer-form-field">
                <label>Chef & Kitchen Instructions (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Less sugar, extra hot, oat milk..."
                  value={chefNotes}
                  onChange={(e) => setChefNotes(e.target.value)}
                />
              </div>

              {/* Customer Contact */}
              <div className="drawer-form-field">
                <label>Your Name (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Rahul / Guest"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                />
              </div>

              {/* Bill Breakdown */}
              <div className="drawer-bill-card">
                <div className="bill-line">
                  <span>Items Subtotal ({cartCount} items)</span>
                  <span>
                    {currency}
                    {subtotal}
                  </span>
                </div>
                {fee > 0 && (
                  <div className="bill-line fee-line">
                    <span>Convenience Fee</span>
                    <span>
                      {currency}
                      {fee}
                    </span>
                  </div>
                )}
                <div className="bill-line grand-total-line">
                  <strong>Total to Pay</strong>
                  <strong>
                    {currency}
                    {grandTotal}
                  </strong>
                </div>
              </div>
            </div>

            <div className="drawer-sheet-footer">
              <button
                className="btn primary glow full-width btn-checkout-submit"
                onClick={handleCheckout}
              >
                <span>Pay & Place Order ({currency}{grandTotal})</span>
                <span className="checkout-arrow">➔</span>
              </button>
              <div className="checkout-security-notice">
                <ShieldCheck size={13} color="#10b981" />
                <span>Instant kitchen synchronization & digital KOT receipt</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
