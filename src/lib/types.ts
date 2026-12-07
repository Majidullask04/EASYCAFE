/** Typed shapes returned by the EasyCafe NestJS API. */

export type Role = 'OWNER' | 'MANAGER' | 'CASHIER' | 'KITCHEN';
export type OrderStatus = 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'SERVED' | 'CANCELLED';
export type Channel = 'QR' | 'POS' | 'TAKEAWAY';
export type Diet = 'VEG' | 'NON_VEG' | 'EGG';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
export type PaymentMethod = 'CASH' | 'UPI' | 'CARD' | 'RAZORPAY';
export type TableStatus = 'AVAILABLE' | 'OCCUPIED' | 'BILL_REQUESTED';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  tenantId: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: SessionUser;
}

export interface CafeSettings {
  id: string;
  tenantId: string;
  cafeName: string;
  legalName: string | null;
  gstin: string | null;
  fssai: string | null;
  address: string | null;
  city: string | null;
  phone: string | null;
  currency: string;
  invoicePrefix: string;
  cgstRate: number;
  sgstRate: number;
  serviceFee: number;
  feeModel: 'CUSTOMER_FACED' | 'CAFE_FACED';
  kotHeader: string;
  kotFooter: string;
  openTime: string;
  closeTime: string;
  soundEnabled: boolean;
  razorpayKeyId: string | null;
}

export interface TenantInfo {
  id: string;
  name: string;
  slug: string;
}

export interface MeResponse {
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
    tenantId: string;
    isActive: boolean;
    lastLoginAt: string | null;
  };
  tenant: TenantInfo;
  settings: CafeSettings | null;
}

export interface SettingsResponse {
  tenant: TenantInfo;
  settings: CafeSettings;
  razorpayConfigured: boolean;
}

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt?: string;
}

export interface ModifierOption {
  id: string;
  name: string;
  priceDelta: number;
}

export interface ModifierGroup {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  options: ModifierOption[];
}

export interface Category {
  id: string;
  name: string;
  sortOrder: number;
  itemCount?: number;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  diet: Diet;
  isAvailable: boolean;
  isBestseller: boolean;
  spiceLevel: number;
  gstRate: number;
  prepMinutes: number;
  sortOrder: number;
  groups: ModifierGroup[];
  category?: Category;
}

export interface MenuCatalogue {
  categories: Category[];
  items: MenuItem[];
}

export interface OrderItem {
  id: string;
  menuItemId: string;
  nameSnapshot: string;
  diet: Diet;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  notes: string | null;
  modifiers?: { name: string; priceDelta: number }[] | null;
}

export interface Order {
  id: string;
  code: string;
  orderNumber: number;
  channel: Channel;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  tableId: string | null;
  tableName: string | null;
  customerName: string | null;
  customerPhone: string | null;
  subtotal: number;
  discount: number;
  cgst: number;
  sgst: number;
  serviceFee: number;
  total: number;
  notes: string | null;
  createdAt: string;
  acceptedAt: string | null;
  preparingAt: string | null;
  readyAt: string | null;
  servedAt: string | null;
  cancelledAt: string | null;
  elapsedSeconds: number;
  items: OrderItem[];
  createdBy?: { id: string; name: string; role: Role } | null;
}

export interface PublicOrder {
  id: string;
  code: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  tableName: string | null;
  customerName: string | null;
  subtotal: number;
  cgst: number;
  sgst: number;
  serviceFee: number;
  discount: number;
  total: number;
  notes: string | null;
  createdAt: string;
  acceptedAt: string | null;
  readyAt: string | null;
  servedAt: string | null;
  elapsedSeconds: number;
  items: {
    id: string;
    name: string;
    diet: Diet;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    notes: string | null;
    modifiers: { name: string; priceDelta: number }[] | null;
  }[];
}

export interface PublicMenu {
  cafe: {
    name: string;
    slug: string;
    city: string | null;
    openTime: string;
    closeTime: string;
    serverTime: string;
  };
  table: { id: string; name: string; seats: number; zone: string };
  categories: Category[];
  items: MenuItem[];
}

export interface Ingredient {
  id: string;
  name: string;
  unit: string;
  stockQty: number;
  parLevel: number;
  costPerUnit: number;
  isLow: boolean;
  parPercent: number;
  usedIn: { id: string; name: string; qty: number }[];
}

export interface StockLog {
  id: string;
  delta: number;
  reason: 'RESTOCK' | 'WASTAGE' | 'ORDER_DEDUCTION' | 'CORRECTION';
  note: string | null;
  createdAt: string;
  ingredient: { name: string; unit: string };
}

export interface CafeTable {
  id: string;
  name: string;
  zone: string;
  seats: number;
  status: TableStatus;
  token: string;
  activeOrderId: string | null;
  activeOrder: { id: string; total: number; code: string; status: OrderStatus } | null;
}

export interface CustomerRecord {
  id: string;
  name: string;
  phone: string;
  visits: number;
  totalSpent: number;
  loyaltyPoints: number;
  lastVisitAt: string | null;
  tier: 'Gold' | 'Silver' | 'Regular';
}

export interface CustomerHistory {
  customer: CustomerRecord | null;
  orders: Order[];
  favourites: { name: string; count: number }[];
}

export interface Overview {
  today: {
    revenue: number;
    orders: number;
    covers: number;
    averageOrderValue: number;
    liveOrders: number;
    avgPrepMinutes: number;
  };
  channels: { qr: number; pos: number; takeaway: number };
  statusCounts: { pending: number; preparing: number; ready: number };
  lowStock: { id: string; name: string; stockQty: number; parLevel: number; unit: string }[];
  tables: { total: number; occupied: number; billRequested: number };
  peakHours: { hour: number; orders: number; revenue: number }[];
  trend: { date: string; revenue: number; orders: number }[];
  topItems: { name: string; quantity: number; revenue: number }[];
  liveOrders: {
    id: string;
    code: string;
    tableName: string | null;
    status: OrderStatus;
    total: number;
    createdAt: string;
    itemCount: number;
  }[];
}

export interface PaymentRecord {
  id: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  createdAt: string;
  order: { orderNumber: number; total: number } | null;
}
