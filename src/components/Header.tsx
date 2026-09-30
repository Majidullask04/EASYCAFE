import React from 'react'
import {
  Bell,
  Eye,
  Plus,
  Volume2,
  VolumeX,
  Smartphone,
  Sparkles,
} from 'lucide-react'

interface HeaderProps {
  page: string
  soundEnabled: boolean
  setSoundEnabled: (val: boolean) => void
  onOpenCustomerMenu: () => void
  onOpenNewOrderModal: () => void
  newOrdersCount: number
}

export const Header: React.FC<HeaderProps> = ({
  page,
  soundEnabled,
  setSoundEnabled,
  onOpenCustomerMenu,
  onOpenNewOrderModal,
  newOrdersCount,
}) => {
  const getPageTitle = () => {
    switch (page) {
      case 'Overview':
        return 'Good morning, Arjun ☕'
      case 'Live orders':
        return 'Kitchen & Live Order Queue'
      case 'POS':
        return 'POS Cashier Register'
      case 'Menu':
        return 'Menu Catalogue & Pricing'
      case 'Inventory':
        return 'Ingredient Stock Health'
      case 'Tables':
        return 'Tables & QR Code Generator'
      case 'Customers':
        return 'Customer Relationships & VIPs'
      case 'Settings':
        return 'Cafe & Operational Settings'
      default:
        return page
    }
  }

  const getPageSubtitle = () => {
    switch (page) {
      case 'Overview':
        return 'Real-time operational summary across Bean Theory · Indiranagar'
      case 'Live orders':
        return 'Real-time order statuses synced across kitchen displays & guest phones'
      case 'POS':
        return 'Quick-touch ordering for counter walk-ins and takeaways'
      case 'Menu':
        return 'Manage availability, dietary tags, and prices for QR menus'
      case 'Inventory':
        return 'Raw ingredient levels automatically deducted on completed orders'
      case 'Tables':
        return 'Live floor status and printable table QR cards for contactless ordering'
      case 'Customers':
        return 'Loyalty tracking, spend patterns, and guest preferences'
      case 'Settings':
        return 'Configure tax rates, EasyCafe fee models, and sound alerts'
      default:
        return ''
    }
  }

  return (
    <header className="main-header">
      <div className="header-titles">
        <div className="eyebrow">
          <span>
            {new Date().toLocaleDateString('en-US', {
              weekday: 'long',
              day: '2-digit',
              month: 'long',
              year: 'numeric',
            })}
          </span>
          <span className="eyebrow-badge">
            <span className="live-dot" /> Real-time sync active
          </span>
        </div>
        <h1>{getPageTitle()}</h1>
        <p className="subtitle">{getPageSubtitle()}</p>
      </div>

      <div className="header-actions">
        {/* Sound Chime Toggle */}
        <button
          className={`icon-btn ${soundEnabled ? 'active-audio' : ''}`}
          onClick={() => setSoundEnabled(!soundEnabled)}
          title={soundEnabled ? 'Audio chimes active for new orders' : 'Audio chimes muted'}
        >
          {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>

        {/* Bell Notification */}
        <button
          className="icon-btn"
          title={`${newOrdersCount} unaccepted orders`}
          onClick={onOpenCustomerMenu}
        >
          <Bell size={18} />
          {newOrdersCount > 0 && <i className="bell-badge" />}
        </button>

        {/* Open Customer QR Menu Preview */}
        <button className="btn secondary" onClick={onOpenCustomerMenu}>
          <Smartphone size={16} />
          <span>Customer QR Menu</span>
        </button>

        {/* POS Quick New Order */}
        <button className="btn primary glow" onClick={onOpenNewOrderModal}>
          <Plus size={16} />
          <span>New POS Order</span>
        </button>
      </div>
    </header>
  )
}
