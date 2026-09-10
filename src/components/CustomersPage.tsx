import React, { useState } from 'react'
import { Users, Search, Award, Heart, Phone, Sparkles } from 'lucide-react'
import { Customer } from '../types'

interface CustomersPageProps {
  customers: Customer[]
  currency: string
}

export const CustomersPage: React.FC<CustomersPageProps> = ({ customers, currency }) => {
  const [searchQuery, setSearchQuery] = useState('')

  const money = (n: number) => `${currency}${n.toLocaleString('en-IN')}`

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.phone.includes(searchQuery) ||
      c.favoriteItem.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const vipCount = customers.filter((c) => c.isVIP).length
  const totalLifetimeSpend = customers.reduce((sum, c) => sum + c.totalSpent, 0)

  return (
    <div className="customers-page">
      {/* Top CRM Stats */}
      <div className="customers-stats-grid">
        <div className="panel stat-panel">
          <span className="muted">Total Registered Guests</span>
          <strong>{customers.length + 128}</strong>
          <small className="trend-text">+18 new this month</small>
        </div>

        <div className="panel stat-panel">
          <span className="muted">VIP Loyalty Members</span>
          <strong className="vip-text">{vipCount} Members</strong>
          <small className="trend-text">Frequent patrons (&gt;10 visits)</small>
        </div>

        <div className="panel stat-panel">
          <span className="muted">Average Guest Spend</span>
          <strong>{money(Math.round(totalLifetimeSpend / customers.length))}</strong>
          <small className="trend-text">Across in-store & QR orders</small>
        </div>
      </div>

      {/* Toolbar */}
      <div className="page-toolbar">
        <div className="search-input-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search guest name, phone, or favorite drink..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Customers Table */}
      <div className="panel customers-table-panel">
        <div className="table-header-row">
          <span>Customer</span>
          <span>Contact</span>
          <span>Visits</span>
          <span>Favorite Order</span>
          <span>Total Spend</span>
          <span>Loyalty Tier</span>
        </div>

        <div className="customer-rows-list">
          {filtered.map((c) => (
            <div className="customer-row" key={c.id}>
              <div className="col-cust-name">
                <div className="cust-avatar">{c.name.slice(0, 2).toUpperCase()}</div>
                <div>
                  <strong>{c.name}</strong>
                  <small>Last visit: {c.lastVisit}</small>
                </div>
              </div>

              <div className="col-cust-phone">
                <span>{c.phone}</span>
              </div>

              <div className="col-cust-visits">
                <strong>{c.visits}</strong>
                <small>orders</small>
              </div>

              <div className="col-cust-fav">
                <span className="fav-pill">
                  <Heart size={11} /> {c.favoriteItem}
                </span>
              </div>

              <div className="col-cust-spend">
                <strong>{money(c.totalSpent)}</strong>
              </div>

              <div className="col-cust-tier">
                {c.isVIP ? (
                  <span className="tier-pill vip">
                    <Award size={12} /> Gold VIP
                  </span>
                ) : (
                  <span className="tier-pill regular">Silver Patron</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
