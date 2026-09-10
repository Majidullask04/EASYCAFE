import React, { useState, useEffect } from 'react'
import {
  ShoppingBag,
  Clock,
  Printer,
  CheckCircle,
  XCircle,
  Search,
  Filter,
  Columns,
  List,
  Coffee,
  AlertCircle,
  Sparkles,
  ChevronRight,
} from 'lucide-react'
import { Order, OrderStatus } from '../types'

interface LiveOrdersPageProps {
  orders: Order[]
  onAdvanceOrder: (order: Order) => void
  onCancelOrder: (orderId: string) => void
  onPrintKot: (order: Order) => void
  currency: string
}

export const LiveOrdersPage: React.FC<LiveOrdersPageProps> = ({
  orders,
  onAdvanceOrder,
  onCancelOrder,
  onPrintKot,
  currency,
}) => {
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban')
  const [searchQuery, setSearchQuery] = useState('')
  const [channelFilter, setChannelFilter] = useState<'ALL' | 'QR' | 'POS' | 'Takeaway'>('ALL')
  const [currentTime, setCurrentTime] = useState(Date.now())

  // Refresh clock every 10s to keep elapsed timers ticking
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(Date.now()), 10000)
    return () => clearInterval(timer)
  }, [])

  const money = (n: number) => `${currency}${n.toLocaleString('en-IN')}`

  const filteredOrders = orders.filter((o) => {
    const matchesSearch =
      o.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      o.table.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (o.customerName && o.customerName.toLowerCase().includes(searchQuery.toLowerCase())) ||
      o.items.some((i) => i.name.toLowerCase().includes(searchQuery.toLowerCase()))

    const matchesChannel = channelFilter === 'ALL' || o.channel === channelFilter

    return matchesSearch && matchesChannel
  })

  const getElapsedTime = (createdAt: number) => {
    const mins = Math.max(1, Math.floor((currentTime - createdAt) / 60000))
    let urgencyClass = 'time-normal'
    if (mins >= 15) urgencyClass = 'time-critical'
    else if (mins >= 8) urgencyClass = 'time-warning'

    return { text: `${mins}m ago`, urgencyClass, mins }
  }

  const columns: { status: OrderStatus; label: string; count: number; color: string }[] = [
    {
      status: 'New',
      label: 'New Orders',
      count: filteredOrders.filter((o) => o.status === 'New').length,
      color: '#f59e0b',
    },
    {
      status: 'Preparing',
      label: 'In Kitchen',
      count: filteredOrders.filter((o) => o.status === 'Preparing').length,
      color: '#3b82f6',
    },
    {
      status: 'Ready',
      label: 'Ready for Service',
      count: filteredOrders.filter((o) => o.status === 'Ready').length,
      color: '#10b981',
    },
    {
      status: 'Completed',
      label: 'Completed',
      count: filteredOrders.filter((o) => o.status === 'Completed').length,
      color: '#6b7280',
    },
  ]

  return (
    <div className="live-orders-page">
      {/* KDS Control Toolbar */}
      <div className="kds-toolbar">
        <div className="toolbar-left">
          <div className="search-input-box">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search by order #, table, customer or dish..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button className="clear-search" onClick={() => setSearchQuery('')}>
                ×
              </button>
            )}
          </div>

          <div className="channel-filter-pills">
            {(['ALL', 'QR', 'POS', 'Takeaway'] as const).map((ch) => (
              <button
                key={ch}
                className={`filter-pill ${channelFilter === ch ? 'active' : ''}`}
                onClick={() => setChannelFilter(ch)}
              >
                {ch === 'ALL' ? 'All Channels' : ch}
              </button>
            ))}
          </div>
        </div>

        <div className="toolbar-right">
          <div className="view-mode-toggle">
            <button
              className={`view-btn ${viewMode === 'kanban' ? 'active' : ''}`}
              onClick={() => setViewMode('kanban')}
              title="Kanban Board View"
            >
              <Columns size={16} />
              <span>Board</span>
            </button>
            <button
              className={`view-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
              title="Table List View"
            >
              <List size={16} />
              <span>List</span>
            </button>
          </div>
        </div>
      </div>

      {/* KANBAN BOARD VIEW */}
      {viewMode === 'kanban' ? (
        <div className="kanban-board">
          {columns.map((col) => {
            const columnOrders = filteredOrders.filter((o) => o.status === col.status)
            return (
              <div className="kanban-column" key={col.status}>
                <div className="column-header" style={{ borderTopColor: col.color }}>
                  <div className="column-title">
                    <span className="dot" style={{ background: col.color }} />
                    <h3>{col.label}</h3>
                  </div>
                  <span className="column-badge" style={{ background: `${col.color}22`, color: col.color }}>
                    {columnOrders.length}
                  </span>
                </div>

                <div className="column-cards">
                  {columnOrders.length === 0 ? (
                    <div className="empty-column-card">
                      <span>No orders in this stage</span>
                    </div>
                  ) : (
                    columnOrders.map((order) => {
                      const elapsed = getElapsedTime(order.createdAt)
                      return (
                        <div
                          className={`kds-card ${order.status.toLowerCase()} ${
                            order.status === 'New' ? 'pulse-border' : ''
                          }`}
                          key={order.id}
                        >
                          <div className="card-top">
                            <div className="order-identity">
                              <strong>{order.id}</strong>
                              <span className="table-badge">{order.table}</span>
                            </div>
                            <span className={`time-badge ${elapsed.urgencyClass}`}>
                              <Clock size={12} />
                              {elapsed.text}
                            </span>
                          </div>

                          <div className="card-customer">
                            <span>{order.customerName || 'Walk-in Guest'}</span>
                            <span className={`channel-mini ${order.channel.toLowerCase()}`}>
                              {order.channel}
                            </span>
                          </div>

                          <div className="card-items">
                            {order.items.map((it, i) => (
                              <div key={i} className="kds-item-row">
                                <span className="item-qty">{it.quantity}×</span>
                                <span className="item-name">{it.name}</span>
                                {it.notes && <small className="item-note">({it.notes})</small>}
                              </div>
                            ))}
                          </div>

                          {order.notes && (
                            <div className="order-chef-note">
                              <strong>Note:</strong> {order.notes}
                            </div>
                          )}

                          <div className="card-footer">
                            <div className="card-price">
                              <strong>{money(order.total)}</strong>
                              <span className="pay-status">{order.paymentStatus}</span>
                            </div>

                            <div className="card-actions">
                              <button
                                className="icon-btn-sm"
                                title="Print KOT / Bill Slip"
                                onClick={() => onPrintKot(order)}
                              >
                                <Printer size={14} />
                              </button>

                              {order.status === 'New' && (
                                <button
                                  className="btn-action accept"
                                  onClick={() => onAdvanceOrder(order)}
                                >
                                  Accept →
                                </button>
                              )}
                              {order.status === 'Preparing' && (
                                <button
                                  className="btn-action ready"
                                  onClick={() => onAdvanceOrder(order)}
                                >
                                  Mark Ready →
                                </button>
                              )}
                              {order.status === 'Ready' && (
                                <button
                                  className="btn-action complete"
                                  onClick={() => onAdvanceOrder(order)}
                                >
                                  Serve & Complete
                                </button>
                              )}
                              {order.status !== 'Completed' && (
                                <button
                                  className="btn-cancel"
                                  title="Cancel Order"
                                  onClick={() => onCancelOrder(order.id)}
                                >
                                  ×
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        /* TABLE LIST VIEW */
        <div className="panel list-view-panel">
          <div className="table-header-row">
            <span>Order</span>
            <span>Table & Customer</span>
            <span>Items Ordered</span>
            <span>Waiting Time</span>
            <span>Channel</span>
            <span>Total</span>
            <span>Status</span>
            <span>Actions</span>
          </div>

          <div className="list-rows-container">
            {filteredOrders.length === 0 ? (
              <div className="empty-list-state">No matching orders found</div>
            ) : (
              filteredOrders.map((order) => {
                const elapsed = getElapsedTime(order.createdAt)
                return (
                  <div className="order-row" key={order.id}>
                    <div className="col-order">
                      <strong>{order.id}</strong>
                    </div>

                    <div className="col-table-guest">
                      <span className="table-pill">{order.table}</span>
                      <small>{order.customerName || 'Guest'}</small>
                    </div>

                    <div className="col-items">
                      {order.items.map((it, i) => (
                        <span key={i} className="item-token">
                          {it.quantity} × {it.name}
                        </span>
                      ))}
                      {order.notes && <small className="note-preview">"{order.notes}"</small>}
                    </div>

                    <div className="col-time">
                      <span className={`time-badge ${elapsed.urgencyClass}`}>
                        <Clock size={12} /> {elapsed.text}
                      </span>
                    </div>

                    <div className="col-channel">
                      <span className={`channel-pill ${order.channel.toLowerCase()}`}>
                        {order.channel}
                      </span>
                    </div>

                    <div className="col-amount">
                      <strong>{money(order.total)}</strong>
                    </div>

                    <div className="col-status">
                      <span className={`status-pill ${order.status.toLowerCase()}`}>
                        {order.status}
                      </span>
                    </div>

                    <div className="col-action-btns">
                      <button
                        className="icon-btn-sm"
                        title="Print Slip"
                        onClick={() => onPrintKot(order)}
                      >
                        <Printer size={14} />
                      </button>

                      {order.status === 'New' && (
                        <button className="btn-sm accept" onClick={() => onAdvanceOrder(order)}>
                          Accept
                        </button>
                      )}
                      {order.status === 'Preparing' && (
                        <button className="btn-sm ready" onClick={() => onAdvanceOrder(order)}>
                          Mark Ready
                        </button>
                      )}
                      {order.status === 'Ready' && (
                        <button className="btn-sm complete" onClick={() => onAdvanceOrder(order)}>
                          Complete
                        </button>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
