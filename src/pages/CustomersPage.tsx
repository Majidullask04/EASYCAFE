import { useState } from 'react';
import { Search, Star, TrendingUp, Users } from 'lucide-react';
import { useCustomerHistory, useCustomers } from '../lib/queries';
import { money, number, since, timeOfDay } from '../lib/format';
import type { CustomerRecord } from '../lib/types';
import {
  Badge,
  Card,
  Drawer,
  EmptyState,
  Input,
  Skeleton,
  StatusPill,
} from '../components/ui';
import { Figure } from '../components/HairlineFigure';

const tierTone = { Gold: 'amber', Silver: 'neutral', Regular: 'neutral' } as const;

export function CustomersPage() {
  const [search, setSearch] = useState('');
  const { data, isLoading } = useCustomers(search);
  const [selected, setSelected] = useState<CustomerRecord | null>(null);
  const history = useCustomerHistory(selected?.id ?? null);

  const customers = data ?? [];
  const totalSpend = customers.reduce((sum, customer) => sum + customer.totalSpent, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-faint" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name or phone"
            className="h-9 w-60 pl-8 text-[13px]"
            aria-label="Search customers"
          />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Badge tone="neutral">
            <Users className="size-3" />
            {customers.length} guests
          </Badge>
          <Badge tone="amber">
            <TrendingUp className="size-3" />
            {money(totalSpend)} lifetime
          </Badge>
        </div>
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2, 3].map((key) => (
              <Skeleton key={key} className="h-11" />
            ))}
          </div>
        ) : customers.length === 0 ? (
          <EmptyState
            title={search ? 'No guest matches that search' : 'No guests yet'}
            description="Customers are created automatically when a QR or counter order is served with a phone number."
            figure={<Figure name="chart" surface="var(--color-surface)" intensity={0.4} />}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left">
              <thead>
                <tr className="border-b border-line bg-surface-sunk/60 text-[11.5px] font-semibold text-muted">
                  <th className="px-4 py-2.5">Guest</th>
                  <th className="px-3 py-2.5">Visits</th>
                  <th className="px-3 py-2.5">Lifetime spend</th>
                  <th className="px-3 py-2.5">Loyalty</th>
                  <th className="px-3 py-2.5">Last visit</th>
                  <th className="px-4 py-2.5 text-right">Tier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {customers.map((customer) => (
                  <tr
                    key={customer.id}
                    onClick={() => setSelected(customer)}
                    className="cursor-pointer hover:bg-surface-sunk/40"
                  >
                    <td className="px-4 py-2.5">
                      <p className="text-[13px] font-semibold text-ink">{customer.name}</p>
                      <p className="num text-[11.5px] text-muted">{customer.phone}</p>
                    </td>
                    <td className="num px-3 py-2.5 text-[13px] text-ink-soft">{customer.visits}</td>
                    <td className="num px-3 py-2.5 text-[13px] font-semibold text-ink">{money(customer.totalSpent)}</td>
                    <td className="num px-3 py-2.5 text-[12px] text-muted">{number(customer.loyaltyPoints)} pts</td>
                    <td className="px-3 py-2.5 text-[12px] text-muted">
                      {customer.lastVisitAt ? since(customer.lastVisitAt) : 'First visit'}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Badge tone={tierTone[customer.tier]}>
                        {customer.tier === 'Gold' && <Star className="size-3" />}
                        {customer.tier}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name ?? 'Guest'}
        description={selected ? `${selected.phone} · ${selected.tier} tier` : undefined}
      >
        {selected && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {[
                ['Visits', number(selected.visits)],
                ['Lifetime', money(selected.totalSpent)],
                ['Points', number(selected.loyaltyPoints)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-md border border-line bg-surface px-2.5 py-2">
                  <p className="text-[11px] font-semibold text-muted">{label}</p>
                  <p className="num mt-1 text-[15px] font-bold text-ink">{value}</p>
                </div>
              ))}
            </div>

            {history.data?.favourites?.length ? (
              <div>
                <p className="text-[11.5px] font-semibold text-muted">Usually orders</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {history.data.favourites.map((item) => (
                    <Badge key={item.name} tone="neutral">
                      {item.name} × {item.count}
                    </Badge>
                  ))}
                </div>
              </div>
            ) : null}

            <div>
              <p className="mb-1.5 text-[11.5px] font-semibold text-muted">Order history</p>
              {history.isLoading && <Skeleton className="h-24" />}
              {history.data?.orders?.length ? (
                <ul className="divide-y divide-line rounded-md border border-line bg-surface">
                  {history.data.orders.map((order) => (
                    <li key={order.id} className="flex items-center gap-2 px-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="num text-[12px] font-bold text-ink">{order.code}</p>
                        <p className="truncate text-[11px] text-muted">
                          {timeOfDay(order.createdAt)} · {order.items.map((item) => `${item.quantity}× ${item.nameSnapshot}`).join(', ')}
                        </p>
                      </div>
                      <span className="num text-[12px] font-semibold">{money(order.total)}</span>
                      <StatusPill status={order.status} />
                    </li>
                  ))}
                </ul>
              ) : (
                !history.isLoading && <p className="text-[13px] text-muted">No orders linked to this phone yet.</p>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
