export type OrderStatus = 'New' | 'Preparing' | 'Ready' | 'Completed' | 'Cancelled'
export type OrderChannel = 'QR' | 'POS' | 'Takeaway'
export type PaymentStatus = 'Paid' | 'Pending'
export type PaymentMethod = 'UPI' | 'Cash' | 'Card'

export interface OrderItem {
  name: string
  quantity: number
  price: number
  emoji?: string
  notes?: string
}

export interface Order {
  id: string
  table: string
  customerName?: string
  customerPhone?: string
  items: OrderItem[]
  subtotal: number
  fee: number
  total: number
  status: OrderStatus
  channel: OrderChannel
  paymentStatus: PaymentStatus
  paymentMethod: PaymentMethod
  createdAt: number // timestamp in ms
  notes?: string
}

export interface MenuItem {
  id: string
  name: string
  category: string
  price: number
  available: boolean
  emoji: string
  description: string
  isVeg: boolean
  isBestseller?: boolean
}

export interface Ingredient {
  id: string
  name: string
  category: string
  stock: number
  minStock: number
  unit: string
}

export interface TableInfo {
  id: string
  name: string
  seats: number
  status: 'Available' | 'Occupied' | 'Reserved'
  activeOrderId?: string
  activeTotal?: number
}

export interface Customer {
  id: string
  name: string
  phone: string
  visits: number
  totalSpent: number
  lastVisit: string
  favoriteItem: string
  isVIP: boolean
}

export interface AppSettings {
  cafeName: string
  outletName: string
  city: string
  currency: string
  feeModel: 'Customer pays' | 'Cafe absorbs'
  feeAmount: number
  soundEnabled: boolean
  taxRatePercent: number
  gstin: string
}
