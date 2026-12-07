import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  ChefHat,
  CircleAlert,
  Clock,
  QrCode,
  Receipt,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useOverview } from '../lib/queries';
import { useAuth } from '../lib/auth';
import { clock, dayLabel, money, number, since } from '../lib/format';
import { Badge, Card, EmptyState, Progress, SectionHeader, Skeleton, StatusPill } from '../components/ui';
import { Figure } from '../components/HairlineFigure';

function StatTile({
  label,
  value,
  sub,
  icon,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
  tone?: 'neutral' | 'amber' | 'emerald' | 'cobalt';
}) {
  const tints = {
    neutral: 'bg-surface-sunk text-ink-soft',
    amber: 'bg-amber-tint text-amber-hover',
    emerald: 'bg-emerald-tint text-emerald',
    cobalt: 'bg-cobalt-tint text-cobalt',
  } as const;

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11.5px] font-semibold text-muted">{label}</p>
        <span className={`flex size-7 items-center justify-center rounded-md ${tints[tone]}`}>{icon}</span>
      </div>
      <p className="num mt-2.5 text-[26px] font-bold leading-none text-ink">{value}</p>
      <p className="mt-1.5 text-[12px] text-muted">{sub}</p>
    </Card>
  );
}

function TrendChart({ data }: { data: { date: string; revenue: number; orders: number }[] }) {
  const peak = Math.max(...data.map((entry) => entry.revenue), 1);

  return (
    <div className="px-5 pb-5 pt-4">
      <div className="flex h-40 items-end gap-2">
        {data.map((entry) => {
          const height = Math.max(4, Math.round((entry.revenue / peak) * 100));
          return (
            <div key={entry.date} className="group flex flex-1 flex-col items-center justify-end gap-1.5">
              <span className="num text-[10px] font-semibold text-muted opacity-0 transition-opacity group-hover:opacity-100">
                {money(entry.revenue)}
              </span>
              <div
                className="w-full rounded-t-[3px] bg-amber/85 transition-colors group-hover:bg-amber"
                style={{ height: `${height}%` }}
                title={`${dayLabel(entry.date)} · ${money(entry.revenue)} · ${entry.orders} orders`}
              />
              <span className="text-[10.5px] font-normal text-faint">
                {dayLabel(entry.date)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PeakHours({ data }: { data: { hour: number; orders: number }[] }) {
  const peak = Math.max(...data.map((entry) => entry.orders), 1);
  const busiest = [...data].sort((a, b) => b.orders - a.orders).slice(0, 4);

  return (
    <div className="px-5 pb-5">
      <ul className="mt-3 space-y-2.5">
        {busiest.map((entry) => (
          <li key={entry.hour} className="flex items-center gap-3">
            <span className="num w-14 shrink-0 text-[12px] font-semibold text-ink-soft">
              {String(entry.hour).padStart(2, '0')}:00
            </span>
            <Progress value={(entry.orders / peak) * 100} tone="amber" />
            <span className="num w-6 text-right text-[12px] font-semibold text-muted">{entry.orders}</span>
          </li>
        ))}
        {busiest.length === 0 && <li className="text-[13px] text-muted">No covers rung up yet today.</li>}
      </ul>
    </div>
  );
}

export function OverviewPage() {
  const { data, isLoading, isError, error } = useOverview();
  const { user } = useAuth();

  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((key) => (
            <Skeleton key={key} className="h-[116px]" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Card>
        <EmptyState
          title="The service board could not load"
          description={error instanceof Error ? error.message : 'Check that the API is running on port 3001.'}
        />
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11.5px] font-semibold text-muted">Service board</p>
          <h2 className="mt-1 text-[22px] font-bold leading-tight tracking-[-0.03em] text-ink">
            Good service, {user?.name?.split(' ')[0] ?? 'team'}.
          </h2>
          <p className="mt-0.5 text-[13px] text-muted">
            {today} · {data.tables.occupied} of {data.tables.total} tables seated
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={data.today.liveOrders > 0 ? 'amber' : 'neutral'}>
            <span className={`size-1.5 rounded-full ${data.today.liveOrders > 0 ? 'bg-amber' : 'bg-faint'}`} />
            {data.today.liveOrders} live {data.today.liveOrders === 1 ? 'ticket' : 'tickets'}
          </Badge>
          <Link
            to="/orders"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-[13px] font-semibold text-ink transition-colors hover:bg-surface-sunk"
          >
            Open kitchen display
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Revenue today"
          value={money(data.today.revenue)}
          sub={`${data.today.orders} billed orders · avg ${money(data.today.averageOrderValue)}`}
          icon={<TrendingUp className="size-3.5" />}
          tone="amber"
        />
        <StatTile
          label="Covers served"
          value={number(data.today.covers)}
          sub={`${data.channels.qr} QR · ${data.channels.pos} counter · ${data.channels.takeaway} takeaway`}
          icon={<Users className="size-3.5" />}
          tone="cobalt"
        />
        <StatTile
          label="Average prep"
          value={data.today.avgPrepMinutes ? `${data.today.avgPrepMinutes} min` : 'n/a'}
          sub="Accepted ticket to ready pass"
          icon={<Clock className="size-3.5" />}
          tone="emerald"
        />
        <StatTile
          label="Kitchen queue"
          value={number(data.today.liveOrders)}
          sub={`${data.statusCounts.pending} new · ${data.statusCounts.preparing} on the line`}
          icon={<ChefHat className="size-3.5" />}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <Card className="overflow-hidden">
          <SectionHeader
            title="Revenue, last seven days"
            description="Settled and open tickets, excluding cancellations"
            action={
              <span className="num inline-flex items-center gap-1 rounded-full border border-emerald/20 bg-emerald-tint px-2 py-0.5 text-[11px] font-bold text-emerald">
                <ArrowUpRight className="size-3" />
                {money(data.trend.reduce((sum, entry) => sum + entry.revenue, 0))}
              </span>
            }
          />
          {data.trend.some((entry) => entry.revenue > 0) ? (
            <TrendChart data={data.trend} />
          ) : (
            <EmptyState
              title="No revenue recorded yet"
              description="Priced tickets appear here as soon as the first order is accepted."
              figure={<Figure name="chart" surface="var(--color-surface)" intensity={0.4} />}
            />
          )}
        </Card>

        <Card className="overflow-hidden">
          <SectionHeader title="Peak hours" description="Busiest service windows today" />
          <PeakHours data={data.peakHours} />
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="overflow-hidden xl:col-span-2">
          <SectionHeader
            title="On the floor now"
            description="Tickets the kitchen is holding"
            action={
              <Link to="/orders" className="text-[12px] font-semibold text-amber-hover hover:text-amber-deep">
                All tickets
              </Link>
            }
          />
          {data.liveOrders.length === 0 ? (
            <EmptyState
              title="Kitchen is clear"
              description="Every ticket is served. The next QR or counter order appears here instantly."
              figure={<Figure name="queue" surface="var(--color-surface)" intensity={0.4} />}
            />
          ) : (
            <ul className="divide-y divide-line px-5 pb-2 pt-3">
              {data.liveOrders.map((order) => (
                <li key={order.id} className="flex items-center gap-3 py-2.5">
                  <span className="num flex h-8 w-16 items-center justify-center rounded border border-line bg-surface-sunk text-[11px] font-bold text-ink">
                    {order.code}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-ink">
                      {order.tableName ? `Table ${order.tableName}` : 'Takeaway'}
                      <span className="ml-2 font-normal text-muted">
                        {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'}
                      </span>
                    </p>
                    <p className="text-[11px] text-muted">{since(order.createdAt)}</p>
                  </div>
                  <span className="num text-[13px] font-semibold text-ink">{money(order.total)}</span>
                  <StatusPill status={order.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="overflow-hidden">
            <SectionHeader
              title="Low stock"
              description="At or below par level"
              action={
                <Link to="/inventory" className="text-[12px] font-semibold text-amber-hover hover:text-amber-deep">
                  Restock
                </Link>
              }
            />
            {data.lowStock.length === 0 ? (
              <p className="px-5 pb-5 pt-3 text-[13px] text-muted">Every ingredient is above par.</p>
            ) : (
              <ul className="space-y-2.5 px-5 pb-5 pt-3">
                {data.lowStock.slice(0, 4).map((item) => (
                  <li key={item.id}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                        <CircleAlert className="size-3.5 text-crimson" />
                        {item.name}
                      </span>
                      <span className="num text-[11px] text-muted">
                        {item.stockQty}
                        {item.unit} / {item.parLevel}
                        {item.unit}
                      </span>
                    </div>
                    <div className="mt-1.5">
                      <Progress
                        value={item.parLevel ? (item.stockQty / item.parLevel) * 100 : 0}
                        tone={item.stockQty <= item.parLevel / 2 ? 'crimson' : 'amber'}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-[11.5px] font-semibold text-muted">Floor status</p>
              <QrCode className="size-3.5 text-muted" />
            </div>
            <dl className="mt-3 space-y-2 text-[13px]">
              <div className="flex items-center justify-between">
                <dt className="text-ink-soft">Seated tables</dt>
                <dd className="num font-semibold text-ink">
                  {data.tables.occupied}/{data.tables.total}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-ink-soft">Bill requested</dt>
                <dd className="num font-semibold text-ink">{data.tables.billRequested}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-ink-soft">Live prep clock</dt>
                <dd className="num font-semibold text-ink">
                  {data.liveOrders[0] ? clock(Math.floor((Date.now() - new Date(data.liveOrders[0].createdAt).getTime()) / 1000)) : 'clear'}
                </dd>
              </div>
            </dl>
            <Link
              to="/tables"
              className="mt-3 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-line-strong bg-surface text-[12px] font-semibold text-ink hover:bg-surface-sunk"
            >
              <Receipt className="size-3.5" />
              Open floor plan
            </Link>
          </Card>
        </div>
      </div>

      {data.topItems.length > 0 && (
        <Card className="overflow-hidden">
          <SectionHeader title="Selling today" description="Ranked by covers, not revenue" />
          <div className="grid gap-x-8 gap-y-1 px-5 pb-5 pt-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.topItems.map((item) => (
              <div key={item.name} className="flex items-center justify-between gap-3 border-b border-line/70 py-2 last:border-0">
                <span className="truncate text-[13px] font-normal text-ink">{item.name}</span>
                <span className="num shrink-0 text-[12px] text-muted">
                  {item.quantity} · {money(item.revenue)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
