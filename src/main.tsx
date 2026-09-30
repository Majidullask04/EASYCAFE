import React, { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'

import {
  Order,
  MenuItem,
  Ingredient,
  TableInfo,
  Customer,
  AppSettings,
  OrderStatus,
} from './types'
import {
  initialMenuItems,
  initialOrders,
  initialIngredients,
  initialTables,
  initialCustomers,
  initialSettings,
} from './data'
import { realTimeSync } from './sync'
import { soundManager } from './sound'

import { Sidebar } from './components/Sidebar'
import { Header } from './components/Header'
import { OverviewPage } from './components/OverviewPage'
import { LiveOrdersPage } from './components/LiveOrdersPage'
import { MenuPage } from './components/MenuPage'
import { InventoryPage } from './components/InventoryPage'
import { TablesQrPage } from './components/TablesQrPage'
import { CustomersPage } from './components/CustomersPage'
import { SettingsPage } from './components/SettingsPage'
import { PosOrderModal } from './components/PosOrderModal'
import { CustomerMenuModal } from './components/CustomerMenuModal'
import { KotReceiptModal } from './components/KotReceiptModal'
import { CustomerStandalonePage } from './components/CustomerStandalonePage'

function EasyCafeApp() {
  // Check URL parameters for direct table QR mode
  const urlParams = new URLSearchParams(window.location.search)
  const tableParam = urlParams.get('table')
  const modeParam = urlParams.get('mode')
  const initialIsCustomer = Boolean(tableParam || modeParam === 'customer')

  const [isCustomerMode, setIsCustomerMode] = useState<boolean>(initialIsCustomer)
  const [customerTable, setCustomerTable] = useState<string>(tableParam || 'T01')

  // --- STATE INITIALIZATION WITH PERSISTENCE ---
  const [orders, setOrders] = useState<Order[]>(() => {
    try {
      const saved = localStorage.getItem('easycafe_orders')
      return saved ? JSON.parse(saved) : initialOrders
    } catch {
      return initialOrders
    }
  })

  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => {
    try {
      const saved = localStorage.getItem('easycafe_menu')
      return saved ? JSON.parse(saved) : initialMenuItems
    } catch {
      return initialMenuItems
    }
  })

  const [ingredients, setIngredients] = useState<Ingredient[]>(() => {
    try {
      const saved = localStorage.getItem('easycafe_ingredients')
      return saved ? JSON.parse(saved) : initialIngredients
    } catch {
      return initialIngredients
    }
  })

  const [tables, setTables] = useState<TableInfo[]>(() => {
    try {
      const saved = localStorage.getItem('easycafe_tables')
      return saved ? JSON.parse(saved) : initialTables
    } catch {
      return initialTables
    }
  })

  const [customers, setCustomers] = useState<Customer[]>(() => {
    try {
      const saved = localStorage.getItem('easycafe_customers')
      return saved ? JSON.parse(saved) : initialCustomers
    } catch {
      return initialCustomers
    }
  })

  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const saved = localStorage.getItem('easycafe_settings')
      return saved ? JSON.parse(saved) : initialSettings
    } catch {
      return initialSettings
    }
  })

  // Navigation and Modal States
  const [page, setPage] = useState('Overview')
  const [showCustomerModal, setShowCustomerModal] = useState(false)
  const [customerModalTable, setCustomerModalTable] = useState(tableParam || 'T04')
  const [showPosModal, setShowPosModal] = useState(false)
  const [printingOrder, setPrintingOrder] = useState<Order | null>(null)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  // Save to LocalStorage on changes
  useEffect(() => {
    localStorage.setItem('easycafe_orders', JSON.stringify(orders))
  }, [orders])

  useEffect(() => {
    localStorage.setItem('easycafe_menu', JSON.stringify(menuItems))
  }, [menuItems])

  useEffect(() => {
    localStorage.setItem('easycafe_ingredients', JSON.stringify(ingredients))
  }, [ingredients])

  useEffect(() => {
    localStorage.setItem('easycafe_tables', JSON.stringify(tables))
  }, [tables])

  useEffect(() => {
    localStorage.setItem('easycafe_settings', JSON.stringify(settings))
  }, [settings])

  // --- REAL-TIME SERVER STATE SYNC ON MOUNT ---
  useEffect(() => {
    realTimeSync.fetchServerState().then((serverState) => {
      if (!serverState) return

      if (serverState.orders && Array.isArray(serverState.orders) && serverState.orders.length > 0) {
        setOrders(serverState.orders)
      }
      if (serverState.menuItems && Array.isArray(serverState.menuItems) && serverState.menuItems.length > 0) {
        setMenuItems(serverState.menuItems)
      }
      if (serverState.tables && Array.isArray(serverState.tables) && serverState.tables.length > 0) {
        setTables(serverState.tables)
      }
      if (serverState.ingredients && Array.isArray(serverState.ingredients) && serverState.ingredients.length > 0) {
        setIngredients(serverState.ingredients)
      }
      if (serverState.settings && serverState.settings.cafeName) {
        setSettings(serverState.settings)
      }
    })
  }, [])

  // --- REAL-TIME EVENT SUBSCRIPTION ---
  useEffect(() => {
    const unsubscribe = realTimeSync.subscribe((event) => {
      switch (event.type) {
        case 'ORDER_CREATED':
          setOrders((prev) => {
            if (prev.some((o) => o.id === event.order.id)) return prev
            return [event.order, ...prev]
          })
          setTables((prev) =>
            prev.map((t) =>
              t.name.toLowerCase() === event.order.table.toLowerCase()
                ? { ...t, status: 'Occupied', activeOrderId: event.order.id, activeTotal: event.order.total }
                : t
            )
          )
          if (settings.soundEnabled) {
            soundManager.playNewOrderChime()
          }
          setToastMessage(`🔔 New order ${event.order.id} received for ${event.order.table}`)
          setTimeout(() => setToastMessage(null), 4500)
          break

        case 'ORDER_STATUS_CHANGED':
          setOrders((prev) =>
            prev.map((o) => (o.id === event.orderId ? { ...o, status: event.status } : o))
          )
          if (event.status === 'Completed' || event.status === 'Cancelled') {
            setTables((prev) =>
              prev.map((t) =>
                t.activeOrderId === event.orderId
                  ? { ...t, status: 'Available', activeOrderId: undefined, activeTotal: undefined }
                  : t
              )
            )
          }
          if (settings.soundEnabled) {
            soundManager.playStatusAdvanceChime()
          }
          break

        case 'MENU_UPDATED':
          setMenuItems(event.items)
          break

        case 'INVENTORY_UPDATED':
          setIngredients(event.ingredients)
          break

        case 'SETTINGS_UPDATED':
          setSettings(event.settings)
          break

        case 'STATE_RESET':
          if (event.state) {
            if (event.state.orders) setOrders(event.state.orders)
            if (event.state.menuItems) setMenuItems(event.state.menuItems)
            if (event.state.tables) setTables(event.state.tables)
            if (event.state.ingredients) setIngredients(event.state.ingredients)
            if (event.state.settings) setSettings(event.state.settings)
          }
          break
      }
    })

    return unsubscribe
  }, [settings.soundEnabled])

  // --- ACTIONS ---

  // Order status advancement (New -> Preparing -> Ready -> Completed)
  const handleAdvanceOrder = (order: Order) => {
    const nextStatusMap: Record<OrderStatus, OrderStatus> = {
      New: 'Preparing',
      Preparing: 'Ready',
      Ready: 'Completed',
      Completed: 'Completed',
      Cancelled: 'Cancelled',
    }

    const nextStatus = nextStatusMap[order.status]

    // Deduct inventory when completed
    if (nextStatus === 'Completed' && order.status !== 'Completed') {
      setIngredients((prev) =>
        prev.map((ing) => {
          if (ing.category === 'Coffee') {
            return { ...ing, stock: Math.max(0, +(ing.stock - 0.2).toFixed(1)) }
          }
          if (ing.category === 'Dairy' || ing.category === 'Dairy & Alt') {
            return { ...ing, stock: Math.max(0, +(ing.stock - 0.5).toFixed(1)) }
          }
          return ing
        })
      )
      setTables((prev) =>
        prev.map((t) =>
          t.activeOrderId === order.id
            ? { ...t, status: 'Available', activeOrderId: undefined, activeTotal: undefined }
            : t
        )
      )
    }

    setOrders((prev) =>
      prev.map((o) => (o.id === order.id ? { ...o, status: nextStatus } : o))
    )

    realTimeSync.broadcast({
      type: 'ORDER_STATUS_CHANGED',
      orderId: order.id,
      status: nextStatus,
    })
  }

  const handleCancelOrder = (orderId: string) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: 'Cancelled' } : o))
    )
    setTables((prev) =>
      prev.map((t) =>
        t.activeOrderId === orderId
          ? { ...t, status: 'Available', activeOrderId: undefined, activeTotal: undefined }
          : t
      )
    )
    realTimeSync.broadcast({
      type: 'ORDER_STATUS_CHANGED',
      orderId,
      status: 'Cancelled',
    })
  }

  // Create new order (from POS or Customer Menu)
  const handleCreateOrder = (newOrder: Order) => {
    setOrders((prev) => [newOrder, ...prev])

    // Update table status
    setTables((prev) =>
      prev.map((t) =>
        t.name === newOrder.table
          ? { ...t, status: 'Occupied', activeOrderId: newOrder.id, activeTotal: newOrder.total }
          : t
      )
    )

    realTimeSync.broadcast({
      type: 'ORDER_CREATED',
      order: newOrder,
    })

    if (settings.soundEnabled) {
      soundManager.playNewOrderChime()
    }

    setToastMessage(`🔔 New Order ${newOrder.id} sent to kitchen (${newOrder.table})`)
    setTimeout(() => setToastMessage(null), 4000)
  }

  // Menu Availability Toggle (86 item)
  const handleToggleMenuAvailability = (id: string) => {
    const updated = menuItems.map((m) => (m.id === id ? { ...m, available: !m.available } : m))
    setMenuItems(updated)
    realTimeSync.broadcast({ type: 'MENU_UPDATED', items: updated })
  }

  // Add Item to Menu
  const handleAddMenuItem = (item: MenuItem) => {
    const updated = [...menuItems, item]
    setMenuItems(updated)
    realTimeSync.broadcast({ type: 'MENU_UPDATED', items: updated })
  }

  // Inventory Restock
  const handleRestock = (id: string, amount: number) => {
    const updated = ingredients.map((ing) =>
      ing.id === id ? { ...ing, stock: +(ing.stock + amount).toFixed(1) } : ing
    )
    setIngredients(updated)
    realTimeSync.broadcast({ type: 'INVENTORY_UPDATED', ingredients: updated })
  }

  // Add Ingredient
  const handleAddIngredient = (item: Ingredient) => {
    const updated = [...ingredients, item]
    setIngredients(updated)
    realTimeSync.broadcast({ type: 'INVENTORY_UPDATED', ingredients: updated })
  }

  // Update Settings
  const handleUpdateSettings = (newSettings: AppSettings) => {
    setSettings(newSettings)
    realTimeSync.broadcast({ type: 'SETTINGS_UPDATED', settings: newSettings })
  }

  // Reset to Demo Seed Data
  const handleResetData = async () => {
    try {
      await fetch('/api/sync/reset', { method: 'POST' })
    } catch {}
    setOrders(initialOrders)
    setMenuItems(initialMenuItems)
    setIngredients(initialIngredients)
    setTables(initialTables)
    setCustomers(initialCustomers)
    setSettings(initialSettings)
    localStorage.clear()
    window.location.reload()
  }

  const newOrdersCount = orders.filter((o) => o.status === 'New').length
  const tableNames = tables.map((t) => t.name)

  // Direct standalone customer QR ordering experience
  if (isCustomerMode) {
    return (
      <CustomerStandalonePage
        table={customerTable}
        menuItems={menuItems}
        tables={tableNames}
        onPlaceOrder={handleCreateOrder}
        orders={orders}
        currency={settings.currency}
        feeModel={settings.feeModel}
        feeAmount={settings.feeAmount}
        cafeName={settings.cafeName}
        outletName={settings.outletName}
        onSwitchToStaff={() => {
          setIsCustomerMode(false)
          try {
            window.history.replaceState({}, '', window.location.pathname)
          } catch {
            // ignore
          }
        }}
      />
    )
  }

  return (
    <div className="app-shell">
      {/* Real-time floating toast banner */}
      {toastMessage && (
        <div className="live-toast-banner" onClick={() => setPage('Live orders')}>
          <span>{toastMessage}</span>
          <button className="toast-dismiss">View →</button>
        </div>
      )}

      {/* Primary Sidebar */}
      <Sidebar
        page={page}
        setPage={setPage}
        newOrdersCount={newOrdersCount}
        outletName={settings.outletName}
        city={settings.city}
      />

      {/* Main Content Pane */}
      <main className="main-content">
        <Header
          page={page}
          soundEnabled={settings.soundEnabled}
          setSoundEnabled={(v) => handleUpdateSettings({ ...settings, soundEnabled: v })}
          onOpenCustomerMenu={() => {
            setCustomerModalTable('T04')
            setShowCustomerModal(true)
          }}
          onOpenNewOrderModal={() => setShowPosModal(true)}
          newOrdersCount={newOrdersCount}
        />

        {/* Page Routing */}
        <div className="page-body">
          {page === 'Overview' && (
            <OverviewPage
              orders={orders}
              ingredients={ingredients}
              tables={tables}
              onNavigate={setPage}
              onAdvanceOrder={handleAdvanceOrder}
              feeModel={settings.feeModel}
              currency={settings.currency}
            />
          )}

          {page === 'Live orders' && (
            <LiveOrdersPage
              orders={orders}
              onAdvanceOrder={handleAdvanceOrder}
              onCancelOrder={handleCancelOrder}
              onPrintKot={(o) => setPrintingOrder(o)}
              currency={settings.currency}
            />
          )}

          {page === 'POS' && (
            <PosOrderModal
              menuItems={menuItems}
              tables={tableNames}
              onClose={() => setPage('Overview')}
              onSubmitOrder={handleCreateOrder}
              currency={settings.currency}
              feeModel={settings.feeModel}
              feeAmount={settings.feeAmount}
              isInline={true}
            />
          )}

          {page === 'Menu' && (
            <MenuPage
              menuItems={menuItems}
              onToggleAvailable={handleToggleMenuAvailability}
              onAddItem={handleAddMenuItem}
              currency={settings.currency}
            />
          )}

          {page === 'Inventory' && (
            <InventoryPage
              ingredients={ingredients}
              onRestock={handleRestock}
              onAddIngredient={handleAddIngredient}
            />
          )}

          {page === 'Tables' && (
            <TablesQrPage
              tables={tables}
              onOpenCustomerMenuForTable={(tbl) => {
                setCustomerModalTable(tbl)
                setShowCustomerModal(true)
              }}
              cafeName={settings.cafeName}
              currency={settings.currency}
            />
          )}

          {page === 'Customers' && (
            <CustomersPage customers={customers} currency={settings.currency} />
          )}

          {page === 'Settings' && (
            <SettingsPage
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onResetData={handleResetData}
            />
          )}
        </div>

        {/* App Footer */}
        <footer className="app-footer">
          <div className="footer-left">
            <span className="live-dot" />
            <span>EasyCafe Core v1.0.4 · Real-time WebSocket & Storage Engine Online</span>
          </div>
          <div className="footer-right">
            <span>GSTIN: {settings.gstin}</span>
            <span className="sep">·</span>
            <a
              href="https://github.com"
              target="_blank"
              rel="noreferrer"
              onClick={(e) => {
                e.preventDefault()
                setToastMessage('EasyCafe Operating System · Production Ready')
                setTimeout(() => setToastMessage(null), 3500)
              }}
            >
              EasyCafe Support
            </a>
          </div>
        </footer>
      </main>

      {/* POS QUICK ORDER MODAL */}
      {showPosModal && (
        <PosOrderModal
          menuItems={menuItems}
          tables={tableNames}
          onClose={() => setShowPosModal(false)}
          onSubmitOrder={handleCreateOrder}
          currency={settings.currency}
          feeModel={settings.feeModel}
          feeAmount={settings.feeAmount}
        />
      )}

      {/* CUSTOMER QR MENU SIMULATOR / APP MODAL */}
      {showCustomerModal && (
        <CustomerMenuModal
          initialTable={customerModalTable}
          menuItems={menuItems}
          tables={tableNames}
          onClose={() => setShowCustomerModal(false)}
          onPlaceOrder={handleCreateOrder}
          orders={orders}
          currency={settings.currency}
          feeModel={settings.feeModel}
          feeAmount={settings.feeAmount}
        />
      )}

      {/* KOT / THERMAL RECEIPT SLIP MODAL */}
      {printingOrder && (
        <KotReceiptModal
          order={printingOrder}
          onClose={() => setPrintingOrder(null)}
          cafeName={settings.cafeName}
          outletName={settings.outletName}
          currency={settings.currency}
        />
      )}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<EasyCafeApp />)
