import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Ban,
  Check,
  ChefHat,
  Clock,
  Download,
  Flame,
  Printer,
  QrCode,
  Search,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useOrderStream, useOrders, useUpdateOrderStatus } from '../lib/queries';
import { clock, money, since, timeOfDay } from '../lib/format';
import { sound } from '../lib/sound';
import type { Order, OrderStatus } from '../lib/types';
import {
  Badge,
  Button,
  Card,
  DietMark,
  EmptyState,
  IconButton,
  Input,
  Modal,
  Skeleton,
  StatusPill,
  Tabs,
  useToast,
} from '../components/ui';
import { Figure } from '../components/HairlineFigure';
import { ReceiptModal } from '../components/KotReceipt';

type Lane = 'new' | 'line' | 'ready';

const LANES: { key: Lane; title: string; hint: string; statuses: OrderStatus[] }[] = [
  { key: 'new', title: 'New tickets', hint: 'Accept to start the clock', statuses: ['PENDING'] },
  { key: 'line', title: 'On the line', hint: 'Accepted and cooking', statuses: ['ACCEPTED', 'PREPARING'] },
  { key: 'ready', title: 'Ready to serve', hint: 'Waiting for the pass', statuses: ['READY'] },
];

const NEXT_ACTION: Partial<Record<OrderStatus, { label: string; status: OrderStatus }>> = {
  PENDING: { label: 'Accept ticket', status: 'ACCEPTED' },
  ACCEPTED: { label: 'Start cooking', status: 'PREPARING' },
  PREPARING: { label: 'Mark ready', status: 'READY' },
  READY: { label: 'Handed to guest', status: 'SERVED' },
};

function slaTone(minutes: number) {
  if (minutes >= 12) return { text: 'text-crimson', bg: 'bg-crimson-tint', border: 'border-crimson/25', label: 'Delayed' };
  if (minutes >= 6) return { text: 'text-amber-hover', bg: 'bg-amber-tint', border: 'border-amber-edge', label: 'Watch' };
  return { text: 'text-emerald', bg: 'bg-emerald-tint', border: 'border-emerald/20', label: 'On time' };
}

function TicketCard({
  order,
  onAdvance,
  onCancel,
  onPrint,
  busy,
  now,
}: {
  order: Order;
  onAdvance: (status: OrderStatus) => void;
  onCancel: () => void;
  onPrint: () => void;
  busy: boolean;
  now: number;
}) {
  const created = new Date(order.createdAt).getTime();
  const elapsed = Math.max(0, Math.floor((now - created) / 1000));
  const minutes = elapsed / 60;
  const tone = slaTone(minutes);
  const next = NEXT_ACTION[order.status];
  const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <article
      className={`surface-card overflow-hidden ${minutes >= 12 ? 'ring-1 ring-crimson/25' : ''}`}
      aria-label={`Order ${order.code}`}
    >
      <header className="flex items-start justify-between gap-2 border-b border-line px-3.5 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="num text-[15px] font-bold text-ink">{order.code}</p>
            <StatusPill status={order.status} />
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-[12px] text-muted">
            {order.tableName ? (
              <>
                <QrCode className="size-3" />
                Table {order.tableName}
              </>
            ) : (
              <>
                <Download className="size-3" />
                {order.channel === 'TAKEAWAY' ? 'Takeaway' : 'Counter'}
              </>
            )}
            <span className="text-line-strong">·</span>
            <span className="text-[11px] font-normal">{order.channel}</span>
            <span className="text-line-strong">·</span>
            <span>{timeOfDay(order.createdAt)}</span>
          </p>
        </div>
        <div className={`num flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[12px] font-bold ${tone.border} ${tone.bg} ${tone.text}`}>
          <Timer className="size-3" />
          {clock(elapsed)}
        </div>
      </header>

      <ul className="divide-y divide-line/70 px-3.5">
        {order.items.map((item) => (
          <li key={item.id} className="flex items-start gap-2.5 py-2.5">
            <span className="num flex size-6 shrink-0 items-center justify-center rounded bg-surface-sunk text-[12px] font-bold text-ink">
              {item.quantity}
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[13px] font-semibold leading-5 text-ink">
                <DietMark diet={item.diet} size={11} />
                <span className="truncate">{item.nameSnapshot}</span>
              </p>
              {item.modifiers?.map((modifier) => (
                <p key={modifier.name} className="mt-0.5 text-[11px] text-muted">
                  + {modifier.name}
                </p>
              ))}
              {item.notes && (
                <p className="mt-0.5 inline-flex items-center gap-1 rounded bg-amber-tint px-1.5 py-0.5 text-[11px] font-normal text-amber-hover">
                  <Flame className="size-2.5" />
                  {item.notes}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>

      {order.notes && (
        <p className="mx-3.5 mb-2.5 rounded border border-line bg-surface-sunk px-2 py-1.5 text-[11px] text-ink-soft">
          Note: {order.notes}
        </p>
      )}

      <footer className="flex items-center gap-2 border-t border-line bg-surface-sunk/50 px-3.5 py-2.5">
        <span className="num text-[11px] text-muted">{totalQty} items · {money(order.total)}</span>
        <div className="ml-auto flex items-center gap-1.5">
          <IconButton label={`Print KOT for ${order.code}`} onClick={onPrint} className="size-8">
            <Printer className="size-3.5" />
          </IconButton>
          {order.status !== 'READY' && (
            <IconButton label={`Cancel ${order.code}`} onClick={onCancel} className="size-8">
              <Ban className="size-3.5" />
            </IconButton>
          )}
          {next && (
            <Button
              size="sm"
              variant={order.status === 'PENDING' ? 'primary' : 'secondary'}
              loading={busy}
              onClick={() => onAdvance(next.status)}
              icon={order.status === 'READY' ? <Check className="size-3.5" /> : <ArrowRight className="size-3.5" />}
            >
              {next.label}
            </Button>
          )}
        </div>
      </footer>
    </article>
  );
}

export function KdsPage() {
  const { settings, user } = useAuth();
  const { push } = useToast();
  const { data: orders, isLoading } = useOrders();
  const updateStatus = useUpdateOrderStatus();
  const [lane, setLane] = useState<'board' | 'served'>('board');
  const [search, setSearch] = useState('');
  const [channel, setChannel] = useState<'all' | 'QR' | 'POS' | 'TAKEAWAY'>('all');
  const [now, setNow] = useState(Date.now());
  const [printOrder, setPrintOrder] = useState<Order | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [muted, setMuted] = useState(() => sound.isMuted());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const onStreamOrder = useCallback((order: Order) => {
    if (order.status === 'PENDING') sound.newOrder();
  }, []);

  useOrderStream(Boolean(user), onStreamOrder);

  const live = useMemo(() => {
    const source = (orders ?? []).filter((order) =>
      ['PENDING', 'ACCEPTED', 'PREPARING', 'READY'].includes(order.status),
    );
    const filtered = source.filter((order) => {
      if (channel !== 'all' && order.channel !== channel) return false;
      if (!search.trim()) return true;
      const needle = search.toLowerCase();
      return (
        order.code.toLowerCase().includes(needle) ||
        (order.tableName ?? '').toLowerCase().includes(needle) ||
        order.items.some((item) => item.nameSnapshot.toLowerCase().includes(needle))
      );
    });
    return filtered.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [orders, channel, search]);

  const served = useMemo(
    () =>
      (orders ?? [])
        .filter((order) => ['SERVED', 'CANCELLED'].includes(order.status))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 20),
    [orders],
  );

  const advance = (order: Order, status: OrderStatus) => {
    updateStatus.mutate(
      { id: order.id, status },
      {
        onSuccess: () => {
          sound.tap();
          if (status === 'READY') sound.ready();
          push({
            title: `${order.code} → ${status.toLowerCase()}`,
            description: status === 'SERVED' ? 'Ticket closed and table released.' : 'Kitchen display updated.',
            tone: 'success',
          });
        },
        onError: (error) => push({ title: 'Could not move the ticket', description: error.message, tone: 'error' }),
      },
    );
  };

  const cancel = () => {
    if (!cancelTarget) return;
    updateStatus.mutate(
      { id: cancelTarget.id, status: 'CANCELLED' },
      {
        onSuccess: () => {
          push({ title: `${cancelTarget.code} cancelled`, tone: 'info' });
          setCancelTarget(null);
        },
        onError: (error) => push({ title: 'Cancel failed', description: error.message, tone: 'error' }),
      },
    );
  };

  const cafe = {
    name: settings?.cafeName ?? 'EasyCafe',
    gstin: settings?.gstin,
    fssai: settings?.fssai,
    address: settings?.address,
    city: settings?.city,
    phone: settings?.phone,
    kotHeader: settings?.kotHeader,
    kotFooter: settings?.kotFooter,
  };

  const laneOrders = (statuses: OrderStatus[]) => live.filter((order) => statuses.includes(order.status));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Tabs
          value={lane}
          onChange={setLane}
          options={[
            { value: 'board', label: 'Live board', count: live.length },
            { value: 'served', label: 'Closed today', count: served.length },
          ]}
        />

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-faint" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Order, table or dish"
              className="h-9 w-52 pl-8 text-[13px]"
              aria-label="Search tickets"
            />
          </div>
          <div className="flex items-center gap-1 rounded-md border border-line bg-surface p-0.5">
            {(['all', 'QR', 'POS', 'TAKEAWAY'] as const).map((option) => (
              <button
                key={option}
                onClick={() => setChannel(option)}
                className={`h-8 rounded px-2 text-[12px] font-semibold transition-colors ${
                  channel === option ? 'bg-espresso text-white' : 'text-muted hover:text-ink'
                }`}
              >
                {option === 'TAKEAWAY' ? 'Takeaway' : option === 'all' ? 'All' : option}
              </button>
            ))}
          </div>
          <IconButton
            label={muted ? 'Unmute chime' : 'Mute chime'}
            onClick={() => {
              const next = !muted;
              setMuted(next);
              sound.setMuted(next);
            }}
          >
            {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          </IconButton>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-3 lg:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-72" />
          ))}
        </div>
      ) : lane === 'served' ? (
        <Card className="overflow-hidden">
          {served.length === 0 ? (
            <EmptyState
              title="No closed tickets yet"
              description="Served and cancelled tickets land here for the day’s audit trail."
              figure={<Figure name="queue" surface="var(--color-surface)" intensity={0.4} />}
            />
          ) : (
            <ul className="divide-y divide-line">
              {served.map((order) => (
                <li key={order.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <span className="num text-[13px] font-bold text-ink">{order.code}</span>
                  <span className="text-[12px] text-muted">
                    {order.tableName ? `Table ${order.tableName}` : order.channel} · {since(order.createdAt)}
                  </span>
                  <span className="num ml-auto text-[13px] font-semibold text-ink">{money(order.total)}</span>
                  <StatusPill status={order.status} />
                  <IconButton label={`Print ${order.code}`} onClick={() => setPrintOrder(order)} className="size-8">
                    <Printer className="size-3.5" />
                  </IconButton>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : (
        <div className="grid gap-3 lg:grid-cols-3">
          {LANES.map((config) => {
            const tickets = laneOrders(config.statuses);
            return (
              <section key={config.key} className="flex flex-col gap-3">
                <div className="flex items-end justify-between px-1">
                  <div>
                    <h3 className="flex items-center gap-2 text-[13.5px] font-bold text-ink">
                      {config.title}
                      <span className="num rounded bg-surface-sunk px-1.5 py-0.5 text-[10px] text-muted">{tickets.length}</span>
                    </h3>
                    <p className="mt-0.5 text-[11px] text-muted">{config.hint}</p>
                  </div>
                  {config.key === 'new' && tickets.some((ticket) => (now - new Date(ticket.createdAt).getTime()) / 60000 >= 6) && (
                    <Badge tone="crimson">
                      <Clock className="size-3" /> Waiting
                    </Badge>
                  )}
                </div>

                {tickets.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-line-strong bg-surface/60">
                    <EmptyState
                      title={config.key === 'new' ? 'No new tickets' : config.key === 'line' ? 'Line is clear' : 'Nothing at the pass'}
                      description={
                        config.key === 'new'
                          ? 'QR and counter orders arrive here the moment they are placed.'
                          : config.key === 'line'
                            ? 'Accepted tickets show their live prep clock here.'
                            : 'Finished dishes wait at the pass for hand-over.'
                      }
                      figure={config.key === 'new' ? <Figure name="queue" surface="var(--color-surface)" intensity={0.35} /> : undefined}
                      className="py-8"
                    />
                  </div>
                ) : (
                  tickets.map((order) => (
                    <TicketCard
                      key={order.id}
                      order={order}
                      now={now}
                      busy={updateStatus.isPending && updateStatus.variables?.id === order.id}
                      onAdvance={(status) => advance(order, status)}
                      onCancel={() => setCancelTarget(order)}
                      onPrint={() => setPrintOrder(order)}
                    />
                  ))
                )}
              </section>
            );
          })}
        </div>
      )}

      <ReceiptModal order={printOrder} variant="kot" cafe={cafe} onClose={() => setPrintOrder(null)} />

      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel this ticket?"
        description={cancelTarget ? `${cancelTarget.code} · ${cancelTarget.tableName ? `Table ${cancelTarget.tableName}` : 'Takeaway'}` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelTarget(null)}>
              Keep ticket
            </Button>
            <Button variant="danger" loading={updateStatus.isPending} onClick={cancel}>
              Cancel ticket
            </Button>
          </>
        }
      >
        <p className="text-[13px] leading-5 text-ink-soft">
          The table is released and the ticket is removed from the kitchen queue. This cannot be undone. The audit trail
          keeps the cancellation timestamp.
        </p>
      </Modal>
    </div>
  );
}
