import React from 'react'
import {
  CircleDollarSign,
  ShoppingBag,
  Clock3,
  Users,
  ChevronDown,
  Sparkles,
  ArrowUpRight,
  Package,
  QrCode,
  Coffee,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
} from 'lucide-react'
import { Order, Ingredient, TableInfo } from '../types'

interface OverviewPageProps {
  orders: Order[]
  ingredients: Ingredient[]
  tables: TableInfo[]
  onNavigate: (page: string) => void
  onAdvanceOrder: (order: Order) => void
  feeModel: string
  currency: string
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  orders,
  ingredients,
  tables,
  onNavigate,
  onAdvanceOrder,
  feeModel,
  currency,
}) => {
  const money = (n: number) => `${currency}${n.toLocaleString('en-IN')}`

  const newOrders = orders.filter((o) => o.status === 'New')
  const preparingOrders = orders.filter((o) => o.status === 'Preparing')
  const readyOrders = orders.filter((o) => o.status === 'Ready')
  const completedOrders = orders.filter((o) => o.status === 'Completed')

  // Calculated Sales
  const completedRevenue = completedOrders.reduce((sum, o) => sum + o.total, 0)
  const totalSalesToday = completedRevenue + 19240 // Baseline sales + completed orders
  const totalOrdersCount = orders.length + 84 // Baseline 84 + active in memory

  const lowStockItems = ingredients.filter((i) => i.stock <= i.minStock)
  const occupiedTables = tables.filter((t) => t.status === 'Occupied').length

  return (
    <div className="overview-page">
      {/* Real-time Status Strip */}
      <div className="status-strip">
        <span className="live-dot" />
        <strong>EasyCafe Engine Live</strong>
        <span className="status-label">Accepting Online & Counter Orders</span>
        <span className="strip-sep" />
        <span className="muted">Indiranagar Outlet · Terminal #01</span>
        <span className="strip-spacer" />
        <span className="sync-tag">⚡ Zero-latency local sync</span>
      </div>

      {/* Metrics Row */}
      <section className="metrics-grid">
        <div className="metric-card">
          <div className="metric-icon-box sales">
            <CircleDollarSign size={20} />
          </div>
          <div className="metric-data">
            <span className="metric-title">Today's Sales</span>
            <strong className="metric-value">{money(totalSalesToday)}</strong>
            <div className="metric-trend positive">
              <TrendingUp size={13} />
              <span>+14.2%</span>
              <small>vs. yesterday</small>
            </div>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon-box orders">
            <ShoppingBag size={20} />
          </div>
          <div className="metric-data">
            <span className="metric-title">Total Orders</span>
            <strong className="metric-value">{totalOrdersCount}</strong>
            <div className="metric-trend positive">
              <TrendingUp size={13} />
              <span>+9.6%</span>
              <small>{newOrders.length} in queue</small>
            </div>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon-box prep">
            <Clock3 size={20} />
          </div>
          <div className="metric-data">
            <span className="metric-title">Avg. Kitchen Prep</span>
            <strong className="metric-value">11.8m</strong>
            <div className="metric-trend positive">
              <span>↓ 2.4m</span>
              <small>Target: &lt;15m</small>
            </div>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon-box tables">
            <Users size={20} />
          </div>
          <div className="metric-data">
            <span className="metric-title">Active Dine-in</span>
            <strong className="metric-value">
              {occupiedTables} <span className="muted-denom">/ {tables.length}</span>
            </strong>
            <div className="metric-trend neutral">
              <span>{Math.round((occupiedTables / tables.length) * 100)}% Occupancy</span>
            </div>
          </div>
        </div>
      </section>

      {/* Grid: Sales Chart + Needs Attention */}
      <section className="dashboard-grid-two">
        {/* Revenue Performance Chart */}
        <div className="panel chart-panel">
          <div className="panel-header">
            <div>
              <h2>Weekly Revenue Analytics</h2>
              <span className="muted">Sales curve with average ticket ₹342</span>
            </div>
            <div className="chart-badge">This Week: ₹1,48,200</div>
          </div>

          <div className="chart-summary">
            <strong className="chart-big-number">{money(totalSalesToday)}</strong>
            <span className="trend positive">
              <ArrowUpRight size={14} /> +12.8% WoW
            </span>
          </div>

          <div className="chart-svg-container">
            <div className="y-labels">
              <span>₹35k</span>
              <span>₹25k</span>
              <span>₹15k</span>
              <span>₹5k</span>
              <span>₹0</span>
            </div>
            <svg viewBox="0 0 700 200" preserveAspectRatio="none" className="revenue-svg">
              <defs>
                <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              <path
                d="M0,150 C60,135 90,140 140,115 S210,125 260,95 S340,105 400,65 S480,80 540,45 S630,55 700,30 V200 H0 Z"
                fill="url(#chartGradient)"
              />
              <path
                d="M0,150 C60,135 90,140 140,115 S210,125 260,95 S340,105 400,65 S480,80 540,45 S630,55 700,30"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              {/* Highlight Points */}
              <circle cx="260" cy="95" r="4" fill="#f59e0b" />
              <circle cx="540" cy="45" r="4" fill="#f59e0b" />
              <circle cx="700" cy="30" r="5" fill="#f59e0b" stroke="#fff" strokeWidth="2" />
            </svg>
            <div className="x-labels">
              <span>Wed</span>
              <span>Thu</span>
              <span>Fri</span>
              <span>Sat</span>
              <span>Sun</span>
              <span>Mon</span>
              <span className="today-label">Today</span>
            </div>
          </div>
        </div>

        {/* Attention & Live Kitchen Alerts */}
        <div className="panel attention-panel">
          <div className="panel-header">
            <div>
              <h2>Live Action Center</h2>
              <span className="muted">Instant updates requiring staff response</span>
            </div>
            <Sparkles size={18} className="gold-sparkle" />
          </div>

          <div className="attention-list">
            {newOrders.length > 0 ? (
              <div className="attention-item alert-urgent" onClick={() => onNavigate('Live orders')}>
                <div className="attention-icon red">
                  <AlertCircle size={18} />
                </div>
                <div className="attention-info">
                  <strong>{newOrders.length} New Order{newOrders.length > 1 ? 's' : ''} Received!</strong>
                  <span>Waiting for kitchen acceptance ({newOrders.map((o) => o.table).join(', ')})</span>
                </div>
                <button className="action-link">Accept →</button>
              </div>
            ) : (
              <div className="attention-item clean">
                <div className="attention-icon green">
                  <CheckCircle2 size={18} />
                </div>
                <div className="attention-info">
                  <strong>All new orders accepted</strong>
                  <span>{preparingOrders.length} currently being prepared</span>
                </div>
                <button className="action-link" onClick={() => onNavigate('Live orders')}>
                  View KDS →
                </button>
              </div>
            )}

            {readyOrders.length > 0 && (
              <div className="attention-item alert-ready" onClick={() => onNavigate('Live orders')}>
                <div className="attention-icon orange">
                  <Coffee size={18} />
                </div>
                <div className="attention-info">
                  <strong>{readyOrders.length} Order{readyOrders.length > 1 ? 's' : ''} Ready for Serving</strong>
                  <span>{readyOrders.map((o) => `${o.id} (${o.table})`).join(', ')}</span>
                </div>
                <button className="action-link">Serve →</button>
              </div>
            )}

            {lowStockItems.length > 0 ? (
              <div className="attention-item alert-warn" onClick={() => onNavigate('Inventory')}>
                <div className="attention-icon amber">
                  <Package size={18} />
                </div>
                <div className="attention-info">
                  <strong>{lowStockItems.length} Ingredients Low on Stock</strong>
                  <span>{lowStockItems.map((i) => i.name).join(', ')}</span>
                </div>
                <button className="action-link">Restock →</button>
              </div>
            ) : (
              <div className="attention-item clean">
                <div className="attention-icon green">
                  <CheckCircle2 size={18} />
                </div>
                <div className="attention-info">
                  <strong>Inventory healthy</strong>
                  <span>All ingredients above safe reorder levels</span>
                </div>
              </div>
            )}

            <div className="attention-item info" onClick={() => onNavigate('Tables')}>
              <div className="attention-icon blue">
                <QrCode size={18} />
              </div>
              <div className="attention-info">
                <strong>Table QR Ordering Ready</strong>
                <span>15 Tables mapped with instant scannable codes</span>
              </div>
              <button className="action-link">View QRs →</button>
            </div>
          </div>
        </div>
      </section>

      {/* Recent Orders Section */}
      <section className="panel orders-section">
        <div className="panel-header">
          <div>
            <h2>Live Order Stream</h2>
            <span className="muted">Orders update instantly across kitchen & customer phones</span>
          </div>
          <button className="btn secondary" onClick={() => onNavigate('Live orders')}>
            Open Kitchen Display (KDS) →
          </button>
        </div>

        <div className="order-stream-table">
          <div className="table-header-row">
            <span>Order</span>
            <span>Customer & Items</span>
            <span>Channel</span>
            <span>Amount</span>
            <span>Status</span>
            <span>Action</span>
          </div>

          {orders.slice(0, 6).map((order) => {
            const timeAgo = Math.max(1, Math.round((Date.now() - order.createdAt) / 60000))
            return (
              <div className="order-row" key={order.id}>
                <div className="col-order">
                  <strong>{order.id}</strong>
                  <span className="table-pill">{order.table}</span>
                  <small>{timeAgo}m ago</small>
                </div>

                <div className="col-items">
                  <div className="customer-tag">
                    {order.customerName ? <strong>{order.customerName}</strong> : <span>Guest</span>}
                  </div>
                  <div className="items-list">
                    {order.items.map((it, idx) => (
                      <span key={idx} className="item-token">
                        {it.quantity} × {it.name}
                      </span>
                    ))}
                  </div>
                  {order.notes && <div className="order-notes-tag">Note: "{order.notes}"</div>}
                </div>

                <div className="col-channel">
                  <span className={`channel-pill ${order.channel.toLowerCase()}`}>
                    {order.channel === 'QR' ? '📱 QR' : order.channel === 'POS' ? '🖥️ POS' : '🛍️ Takeaway'}
                  </span>
                </div>

                <div className="col-amount">
                  <strong>{money(order.total)}</strong>
                  {feeModel === 'Customer pays' && <small className="fee-note">incl. ₹1 fee</small>}
                </div>

                <div className="col-status">
                  <span className={`status-pill ${order.status.toLowerCase()}`}>
                    <span className="status-dot" />
                    {order.status}
                  </span>
                </div>

                <div className="col-action">
                  {order.status === 'New' && (
                    <button className="btn advance-btn new" onClick={() => onAdvanceOrder(order)}>
                      Accept
                    </button>
                  )}
                  {order.status === 'Preparing' && (
                    <button className="btn advance-btn prep" onClick={() => onAdvanceOrder(order)}>
                      Mark Ready
                    </button>
                  )}
                  {order.status === 'Ready' && (
                    <button className="btn advance-btn ready" onClick={() => onAdvanceOrder(order)}>
                      Complete
                    </button>
                  )}
                  {order.status === 'Completed' && (
                    <span className="completed-check">✓ Done</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
