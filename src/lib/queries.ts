import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
} from '@tanstack/react-query';
import { useEffect } from 'react';
import { openStream, request } from './api';
import type {
  CafeSettings,
  CafeTable,
  CustomerHistory,
  CustomerRecord,
  Ingredient,
  MenuCatalogue,
  MenuItem,
  Order,
  OrderStatus,
  Overview,
  PaymentRecord,
  SettingsResponse,
  StaffMember,
  StockLog,
  TenantInfo,
} from './types';

export const keys = {
  overview: ['overview'] as const,
  orders: (filters?: string) => ['orders', filters ?? 'all'] as const,
  menu: ['menu'] as const,
  tables: ['tables'] as const,
  inventory: ['inventory'] as const,
  stockLogs: ['stock-logs'] as const,
  customers: (search?: string) => ['customers', search ?? ''] as const,
  customer: (id: string) => ['customer', id] as const,
  settings: ['settings'] as const,
  staff: ['staff'] as const,
  payments: ['payments'] as const,
};

/** Invalidates every surface a new or moved order touches. */
export function useRevalidateOrders() {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: ['orders'] });
    void client.invalidateQueries({ queryKey: keys.overview });
    void client.invalidateQueries({ queryKey: keys.tables });
    void client.invalidateQueries({ queryKey: keys.inventory });
    void client.invalidateQueries({ queryKey: keys.customers() });
  };
}

export function useOrderStream(enabled = true, onOrder?: (order: Order) => void) {
  const revalidate = useRevalidateOrders();
  const client = useQueryClient();

  useEffect(() => {
    if (!enabled) return;
    const close = openStream('/orders/stream', (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as {
          type: string;
          order?: Order;
        };
        if (payload.order) {
          onOrder?.(payload.order);
          client.setQueryData<Order[]>(keys.orders(), (existing) => {
            if (!existing) return existing;
            const index = existing.findIndex((order) => order.id === payload.order!.id);
            if (index === -1) return [payload.order!, ...existing];
            const next = [...existing];
            next[index] = payload.order!;
            return next;
          });
        }
        revalidate();
      } catch {
        /* heartbeat or non-JSON frame */
      }
    });
    return close;
  }, [enabled, onOrder, revalidate, client]);
}

export function useOverview() {
  return useQuery({
    queryKey: keys.overview,
    queryFn: () => request<Overview>('/analytics/overview'),
    refetchInterval: 30_000,
  });
}

export function useOrders(filters?: { status?: string; search?: string; date?: string }) {
  const search = new URLSearchParams();
  if (filters?.status) search.set('status', filters.status);
  if (filters?.search) search.set('search', filters.search);
  if (filters?.date) search.set('date', filters.date);
  const suffix = search.toString();

  return useQuery({
    queryKey: keys.orders(suffix),
    queryFn: () => request<Order[]>(`/orders${suffix ? `?${suffix}` : ''}`),
    refetchInterval: 20_000,
  });
}

export function useMenu() {
  return useQuery({ queryKey: keys.menu, queryFn: () => request<MenuCatalogue>('/menu') });
}

export function useTables() {
  return useQuery({
    queryKey: keys.tables,
    queryFn: () => request<CafeTable[]>('/tables'),
    refetchInterval: 25_000,
  });
}

export function useInventory() {
  return useQuery({ queryKey: keys.inventory, queryFn: () => request<Ingredient[]>('/inventory') });
}

export function useStockLogs() {
  return useQuery({
    queryKey: keys.stockLogs,
    queryFn: () => request<StockLog[]>('/inventory/logs'),
  });
}

export function useCustomers(search?: string) {
  return useQuery({
    queryKey: keys.customers(search),
    queryFn: () => request<CustomerRecord[]>(`/customers${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  });
}

export function useCustomerHistory(id: string | null) {
  return useQuery({
    queryKey: keys.customer(id ?? ''),
    queryFn: () => request<CustomerHistory>(`/customers/${id}`),
    enabled: Boolean(id),
  });
}

export function usePayments() {
  return useQuery({ queryKey: keys.payments, queryFn: () => request<PaymentRecord[]>('/payments') });
}

export function useSettings() {
  return useQuery({ queryKey: keys.settings, queryFn: () => request<SettingsResponse>('/settings') });
}

export function useStaff() {
  return useQuery({ queryKey: keys.staff, queryFn: () => request<StaffMember[]>('/settings/staff') });
}

export interface CreateOrderPayload {
  items: { menuItemId: string; quantity: number; notes?: string; modifierOptionIds?: string[] }[];
  channel?: 'POS' | 'TAKEAWAY' | 'QR';
  tableId?: string;
  customerName?: string;
  customerPhone?: string;
  notes?: string;
  discount?: number;
  paymentMethod?: 'CASH' | 'UPI' | 'CARD';
}

export function useCreateOrder() {
  const client = useQueryClient();
  const revalidate = useRevalidateOrders();
  return useMutation({
    mutationFn: (payload: CreateOrderPayload) =>
      request<Order>('/orders', { method: 'POST', body: payload }),
    onSuccess: () => {
      revalidate();
      void client.invalidateQueries({ queryKey: keys.payments });
    },
  });
}

export function useUpdateOrderStatus(): UseMutationResult<
  Order,
  Error,
  { id: string; status: OrderStatus }
> {
  const revalidate = useRevalidateOrders();
  return useMutation({
    mutationFn: ({ id, status }) =>
      request<Order>(`/orders/${id}/status`, { method: 'PATCH', body: { status } }),
    onSuccess: revalidate,
  });
}

export function usePayOrder() {
  const revalidate = useRevalidateOrders();
  return useMutation({
    mutationFn: ({ id, method }: { id: string; method: string }) =>
      request<Order>(`/orders/${id}/pay`, { method: 'POST', body: { method } }),
    onSuccess: revalidate,
  });
}

export function useToggleAvailability() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isAvailable }: { id: string; isAvailable: boolean }) =>
      request<MenuItem>(`/menu/items/${id}/availability`, {
        method: 'PATCH',
        body: { isAvailable },
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.menu }),
  });
}

export type MenuItemInput = {
  name: string;
  categoryId: string;
  price: number;
  description?: string;
  diet?: 'VEG' | 'NON_VEG' | 'EGG';
  isAvailable?: boolean;
  isBestseller?: boolean;
  spiceLevel?: number;
  gstRate?: number;
  prepMinutes?: number;
  imageUrl?: string;
  modifierGroups?: {
    name: string;
    minSelect?: number;
    maxSelect?: number;
    options: { name: string; priceDelta?: number }[];
  }[];
};

export function useSaveMenuItem() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: MenuItemInput }) =>
      id
        ? request<MenuItem>(`/menu/items/${id}`, { method: 'PATCH', body: input })
        : request<MenuItem>('/menu/items', { method: 'POST', body: input }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.menu }),
  });
}

export function useCreateCategory() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (name: string) =>
      request('/menu/categories', { method: 'POST', body: { name } }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.menu }),
  });
}

export function useAdjustStock() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      quantity,
      reason,
      note,
    }: {
      id: string;
      quantity: number;
      reason: 'RESTOCK' | 'WASTAGE' | 'CORRECTION';
      note?: string;
    }) => request(`/inventory/${id}/adjust`, { method: 'POST', body: { quantity, reason, note } }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.inventory });
      void client.invalidateQueries({ queryKey: keys.stockLogs });
      void client.invalidateQueries({ queryKey: keys.overview });
      void client.invalidateQueries({ queryKey: keys.menu });
    },
  });
}

export function useCreateIngredient() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; unit: string; stockQty: number; parLevel: number }) =>
      request('/inventory', { method: 'POST', body: input }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.inventory }),
  });
}

export function useCreateTable() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; zone?: string; seats?: number }) =>
      request<CafeTable>('/tables', { method: 'POST', body: input }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.tables }),
  });
}

export function useTableStatus() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: CafeTable['status'] }) =>
      request(`/tables/${id}/status`, { method: 'PATCH', body: { status } }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.tables }),
  });
}

export function useRotateTable() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => request<CafeTable>(`/tables/${id}/rotate-token`, { method: 'POST' }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.tables }),
  });
}

export function useSaveSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: Partial<CafeSettings>) =>
      request<CafeSettings>('/settings', { method: 'PATCH', body: input }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.settings }),
  });
}

export function useCreateStaff() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; email: string; password: string; role: string }) =>
      request<StaffMember>('/settings/staff', { method: 'POST', body: input }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.staff }),
  });
}

export function useUpdateStaff() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Record<string, unknown> }) =>
      request<StaffMember>(`/settings/staff/${id}`, { method: 'PATCH', body: input }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.staff }),
  });
}

export function useTenantLink() {
  return useQuery({
    queryKey: ['tenant-link'],
    queryFn: async () => {
      const me = await request<{ tenant: TenantInfo }>('/auth/me');
      return me.tenant;
    },
    staleTime: 5 * 60_000,
  });
}
