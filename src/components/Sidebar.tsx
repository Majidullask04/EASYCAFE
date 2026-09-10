import React from 'react'
import {
  Coffee,
  LayoutDashboard,
  ShoppingBag,
  BookOpen,
  Package,
  QrCode,
  Users,
  Settings,
  ChevronDown,
  Sparkles,
  CreditCard,
} from 'lucide-react'

interface SidebarProps {
  page: string
  setPage: (p: string) => void
  newOrdersCount: number
  outletName: string
  city: string
}

export const Sidebar: React.FC<SidebarProps> = ({
  page,
  setPage,
  newOrdersCount,
  outletName,
  city,
}) => {
  const navItems = [
    { id: 'Overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'Live orders', label: 'Live Orders', icon: ShoppingBag, badge: newOrdersCount },
    { id: 'POS', label: 'POS Register', icon: CreditCard },
    { id: 'Menu', label: 'Menu Catalogue', icon: BookOpen },
    { id: 'Inventory', label: 'Inventory Health', icon: Package },
    { id: 'Tables', label: 'Tables & QR Codes', icon: QrCode },
    { id: 'Customers', label: 'Customers & CRM', icon: Users },
  ]

  return (
    <aside className="sidebar">
      {/* Brand Header */}
      <div className="brand" onClick={() => setPage('Overview')} style={{ cursor: 'pointer' }}>
        <div className="brand-mark">
          <Coffee size={20} />
        </div>
        <div className="brand-text">
          <span className="brand-title">
            Easy<span>Cafe</span>
          </span>
          <span className="brand-sub">OPERATING SYSTEM</span>
        </div>
        <small className="brand-badge">PRO</small>
      </div>

      {/* Outlet Selector */}
      <div className="outlet-picker">
        <div className="avatar">EC</div>
        <div className="outlet-info">
          <strong>{outletName}</strong>
          <span>{city}</span>
        </div>
        <ChevronDown size={15} className="chevron" />
      </div>

      {/* Navigation */}
      <nav>
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = page === item.id
          return (
            <button
              key={item.id}
              className={`nav-btn ${isActive ? 'active' : ''}`}
              onClick={() => setPage(item.id)}
            >
              <Icon size={18} />
              <span>{item.label}</span>
              {item.badge && item.badge > 0 ? (
                <span className="nav-badge pulse">{item.badge}</span>
              ) : null}
            </button>
          )
        })}
      </nav>

      {/* Sidebar Footer */}
      <div className="sidebar-bottom">
        <button
          onClick={() => setPage('Settings')}
          className={`nav-btn ${page === 'Settings' ? 'active' : ''}`}
        >
          <Settings size={18} />
          <span>Settings</span>
        </button>

        <div className="user-profile">
          <div className="avatar dark">AM</div>
          <div className="user-details">
            <strong>Arjun Mehta</strong>
            <span>Owner & Barista</span>
          </div>
          <Sparkles size={14} className="user-icon" />
        </div>
      </div>
    </aside>
  )
}
