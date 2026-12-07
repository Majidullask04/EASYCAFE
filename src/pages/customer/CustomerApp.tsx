import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Clock,
  Flame,
  Minus,
  Plus,
  Receipt,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import type { MenuItem, ModifierOption, PublicMenu, PublicOrder } from '../../lib/types';
import { money, timeOfDay } from '../../lib/format';
import { Badge, Button, DietMark, Field, Input, Skeleton, Textarea, useToast } from '../../components/ui';
import { Figure } from '../../components/HairlineFigure';

const API = '/api/v1';

async function publicGet<T>(path: string): Promise<T> {
  const response = await fetch(`${API}${path}`);
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as { message?: string };
    throw new Error(payload.message ?? 'Something went wrong');
  }
  return (await response.json()) as T;
}

interface CartLine {
  key: string;
  item: MenuItem;
  quantity: number;
  options: ModifierOption[];
  notes: string;
}

const lineTotal = (line: CartLine) =>
  (line.item.price + line.options.reduce((sum, option) => sum + option.priceDelta, 0)) * line.quantity;

export function CustomerMenuPage() {
  const { cafeSlug = '', tableToken = '' } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { push } = useToast();

  const { data, isLoading, error } = useQuery({
    queryKey: ['public-menu', cafeSlug, tableToken],
    queryFn: () => publicGet<PublicMenu>(`/public/${cafeSlug}/tables/${tableToken}/menu`),
    retry: false,
  });

  const [cart, setCart] = useState<CartLine[]>([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [sheetItem, setSheetItem] = useState<MenuItem | null>(null);
  const [chosen, setChosen] = useState<Record<string, string[]>>({});
  const [qty, setQty] = useState(1);
  const [itemNotes, setItemNotes] = useState('');
  const [cartOpen, setCartOpen] = useState(params.get('cart') === '1');
  const [guest, setGuest] = useState({ name: '', phone: '', notes: '' });
  const [placing, setPlacing] = useState(false);

  const categories = data?.categories ?? [];
  const items = useMemo(() => data?.items.filter((item) => item.isAvailable) ?? [], [data]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return items.filter((item) => {
      if (activeCategory !== 'all' && item.categoryId !== activeCategory) return false;
      if (!needle) return true;
      return item.name.toLowerCase().includes(needle) || (item.description ?? '').toLowerCase().includes(needle);
    });
  }, [items, activeCategory, search]);

  const grouped = useMemo(() => {
    return categories
      .map((category) => ({
        category,
        dishes: filtered.filter((item) => item.categoryId === category.id),
      }))
      .filter((group) => group.dishes.length > 0);
  }, [categories, filtered]);

  const subtotal = cart.reduce((sum, line) => sum + lineTotal(line), 0);
  const itemCount = cart.reduce((sum, line) => sum + line.quantity, 0);
  const draftTotal = sheetItem
    ? (sheetItem.price +
        sheetItem.groups
          .flatMap((group) => group.options.filter((option) => (chosen[group.id] ?? []).includes(option.id)))
          .reduce((sum, option) => sum + option.priceDelta, 0)) *
      qty
    : 0;

  const openItem = (item: MenuItem) => {
    const defaults: Record<string, string[]> = {};
    item.groups.forEach((group) => {
      defaults[group.id] = group.minSelect > 0 && group.options[0] ? [group.options[0].id] : [];
    });
    setChosen(defaults);
    setQty(1);
    setItemNotes('');
    setSheetItem(item);
  };

  const addToCart = () => {
    if (!sheetItem) return;
    const groups = sheetItem.groups;
    for (const group of groups) {
      if ((chosen[group.id] ?? []).length < group.minSelect) {
        push({ title: `Choose ${group.name}`, description: `Select at least ${group.minSelect}.`, tone: 'error' });
        return;
      }
    }
    const options = groups.flatMap((group) => group.options.filter((option) => (chosen[group.id] ?? []).includes(option.id)));
    const key = `${sheetItem.id}:${options.map((option) => option.id).sort().join(',')}`;
    setCart((current) => {
      const existing = current.find((line) => line.key === key);
      if (existing) {
        return current.map((line) => (line.key === key ? { ...line, quantity: line.quantity + qty } : line));
      }
      return [...current, { key, item: sheetItem, quantity: qty, options, notes: itemNotes }];
    });
    setSheetItem(null);
  };

  const changeQty = (key: string, delta: number) =>
    setCart((current) =>
      current.map((line) => (line.key === key ? { ...line, quantity: line.quantity + delta } : line)).filter((line) => line.quantity > 0),
    );

  const placeOrder = async () => {
    setPlacing(true);
    try {
      const response = await fetch(`${API}/public/${cafeSlug}/tables/${tableToken}/orders`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          items: cart.map((line) => ({
            menuItemId: line.item.id,
            quantity: line.quantity,
            notes: line.notes || undefined,
            modifierOptionIds: line.options.map((option) => option.id),
          })),
          customerName: guest.name || undefined,
          customerPhone: guest.phone || undefined,
          notes: guest.notes || undefined,
        }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { message?: string };
        throw new Error(payload.message ?? 'Could not place the order');
      }
      const order = (await response.json()) as PublicOrder;
      setCart([]);
      navigate(`/t/${cafeSlug}/${tableToken}/order/${order.id}`);
    } catch (cause) {
      push({ title: 'Order not placed', description: cause instanceof Error ? cause.message : 'Try again', tone: 'error' });
    } finally {
      setPlacing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-lg space-y-3 px-4 py-6">
        <Skeleton className="h-16" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
        <Figure name="queue" surface="var(--color-canvas)" intensity={0.4} />
        <h1 className="mt-3 text-lg font-bold text-ink">This QR is no longer active</h1>
        <p className="mt-1 text-[13px] leading-5 text-muted">
          {error instanceof Error ? error.message : 'Ask a member of staff for a fresh table card.'}
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper pb-28">
      <header className="sticky top-0 z-20 border-b border-line bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-lg items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-bold leading-tight text-ink">{data.cafe.name}</p>
            <p className="flex items-center gap-1 text-[11px] text-muted">
              <Clock className="size-3" />
              {data.cafe.openTime} to {data.cafe.closeTime}
              {data.cafe.city ? ` · ${data.cafe.city}` : ''}
            </p>
          </div>
          <span className="rounded-md border border-line bg-surface px-2 py-1 text-center">
            <span className="block text-[11px] font-semibold text-muted">Table</span>
            <span className="num block text-[13px] font-bold leading-tight text-ink">{data.table.name}</span>
          </span>
        </div>
      </header>

      <div className="mx-auto max-w-lg px-4">
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-field bg-surface px-3 py-2.5">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search the menu"
            className="h-10 flex-1 bg-transparent text-[13px] outline-none placeholder:text-faint"
            aria-label="Search the menu"
          />
          {search ? (
            <button onClick={() => setSearch('')} aria-label="Clear search">
              <X className="size-4 text-faint" />
            </button>
          ) : (
            <Sparkles className="size-3.5 text-amber" />
          )}
        </div>

        <div className="sticky top-[57px] z-10 -mx-4 mt-2 overflow-x-auto bg-paper/95 px-4 py-2 backdrop-blur [scrollbar-width:none]">
          <div className="flex gap-1.5">
            <button
              onClick={() => setActiveCategory('all')}
              className={`h-10 shrink-0 rounded-full border px-3.5 text-[12px] font-semibold transition-colors ${
                activeCategory === 'all' ? 'border-ink bg-espresso text-white' : 'border-line bg-surface text-muted'
              }`}
            >
              Everything
            </button>
            {categories.map((category) => (
              <button
                key={category.id}
                onClick={() => setActiveCategory(category.id)}
                className={`h-10 shrink-0 rounded-full border px-3.5 text-[12px] font-semibold transition-colors ${
                  activeCategory === category.id ? 'border-ink bg-espresso text-white' : 'border-line bg-surface text-muted'
                }`}
              >
                {category.name}
              </button>
            ))}
          </div>
        </div>

        {grouped.length === 0 && (
          <div className="py-10">
            <Figure name="cart" surface="var(--color-canvas)" intensity={0.4} />
            <p className="mt-2 text-center text-[13px] text-muted">Nothing matches “{search}”.</p>
          </div>
        )}

        {grouped.map(({ category, dishes }) => (
          <section key={category.id} className="mt-4">
            <h2 className="mb-2 flex items-baseline justify-between px-0.5">
              <span className="text-[13.5px] font-bold text-ink">{category.name}</span>
              <span className="num text-[11px] text-faint">{dishes.length}</span>
            </h2>
            <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
              {dishes.map((item) => (
                <li key={item.id}>
                  <button onClick={() => openItem(item)} className="flex w-full items-start gap-3 p-3 text-left active:bg-surface-sunk/50">
                    <span className="flex size-14 shrink-0 items-center justify-center rounded-md border border-line bg-surface-sunk">
                      <span className="num text-[15px] font-bold text-faint">{item.name.slice(0, 2).toUpperCase()}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start gap-1.5">
                        <span className="mt-0.5">
                          <DietMark diet={item.diet} size={12} />
                        </span>
                        <span className="text-[13.5px] font-bold leading-5 text-ink">{item.name}</span>
                        {item.isBestseller && <Badge tone="amber" className="mt-0.5">Popular</Badge>}
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-[12px] leading-4 text-muted">{item.description}</span>
                      <span className="mt-1.5 flex items-center gap-2">
                        <span className="num text-[13px] font-bold text-ink">{money(item.price)}</span>
                        {item.spiceLevel > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-crimson">
                            {Array.from({ length: item.spiceLevel }).map((_, index) => (
                              <Flame key={index} className="size-2.5" />
                            ))}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-amber/40 bg-amber-tint text-amber-hover">
                      <Plus className="size-4" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <p className="mt-6 text-center text-[11.5px] text-muted">
          {data.cafe.name}, prices include GST, pay at the counter
        </p>
      </div>

      {/* Sticky cart bar */}
      {itemCount > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-bar">
          <div className="mx-auto flex max-w-lg items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="num text-[11px] font-semibold text-muted">
                {itemCount} {itemCount === 1 ? 'item' : 'items'}
              </p>
              <p className="num text-[16px] font-bold leading-tight text-ink">{money(subtotal)}</p>
            </div>
            <Button size="lg" onClick={() => setCartOpen(true)} className="min-w-[150px]" icon={<ShoppingBag className="size-4" />}>
              View cart
            </Button>
          </div>
        </div>
      )}

      {/* Item sheet */}
      {sheetItem && (
        <div className="fixed inset-0 z-40 flex items-end justify-center">
          <button aria-label="Close" onClick={() => setSheetItem(null)} className="absolute inset-0 bg-espresso/40" />
          <div className="relative max-h-[86vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border-t border-line bg-surface p-4 pb-[max(16px,env(safe-area-inset-bottom))]">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 text-[15px] font-bold text-ink">
                  <DietMark diet={sheetItem.diet} size={13} />
                  {sheetItem.name}
                </p>
                <p className="mt-0.5 text-[11.5px] leading-4 text-muted">{sheetItem.description}</p>
              </div>
              <button onClick={() => setSheetItem(null)} aria-label="Close item" className="flex size-10 shrink-0 items-center justify-center rounded-md text-muted hover:bg-surface-sunk">
                <X className="size-5" />
              </button>
            </div>

            {sheetItem.groups.map((group) => (
              <div key={group.id} className="mb-3">
                <p className="mb-1.5 flex items-baseline justify-between">
                  <span className="text-[11.5px] font-semibold text-muted">{group.name}</span>
                  <span className="text-[11px] text-muted">{group.minSelect > 0 ? 'Required' : 'Optional'}</span>
                </p>
                <div className="space-y-1.5">
                  {group.options.map((option) => {
                    const selected = (chosen[group.id] ?? []).includes(option.id);
                    return (
                      <button
                        key={option.id}
                        onClick={() =>
                          setChosen((current) => {
                            const existing = current[group.id] ?? [];
                            if (group.maxSelect === 1) return { ...current, [group.id]: [option.id] };
                            return {
                              ...current,
                              [group.id]: selected
                                ? existing.filter((id) => id !== option.id)
                                : [...existing, option.id].slice(-group.maxSelect),
                            };
                          })
                        }
                        className={`flex w-full items-center justify-between rounded-md border px-3 py-2.5 text-left text-[13px] ${
                          selected ? 'border-amber bg-amber-tint font-semibold' : 'border-line'
                        }`}
                      >
                        <span>{option.name}</span>
                        <span className="num text-[12px] text-muted">{option.priceDelta ? `+${money(option.priceDelta)}` : 'included'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            <Field label="Note for the kitchen">
              <Textarea value={itemNotes} onChange={(event) => setItemNotes(event.target.value)} placeholder="Less sugar, no onion…" />
            </Field>

            <div className="mt-3 flex items-center gap-3">
              <div className="flex items-center gap-2 rounded-md border border-line px-1.5 py-1">
                <button onClick={() => setQty((value) => Math.max(1, value - 1))} aria-label="Decrease quantity" className="flex size-10 items-center justify-center text-ink-soft">
                  <Minus className="size-4" />
                </button>
                <span className="num w-5 text-center text-[14px] font-bold">{qty}</span>
                <button onClick={() => setQty((value) => value + 1)} aria-label="Increase quantity" className="flex size-10 items-center justify-center text-ink-soft">
                  <Plus className="size-4" />
                </button>
              </div>
              <Button size="lg" className="flex-1" onClick={addToCart}>
                Add · {money(draftTotal)}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Cart sheet */}
      {cartOpen && (
        <div className="fixed inset-0 z-40 flex items-end justify-center">
          <button aria-label="Close cart" onClick={() => setCartOpen(false)} className="absolute inset-0 bg-espresso/40" />
          <div className="relative flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-2xl border-t border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="text-[14px] font-bold text-ink">Your order · Table {data.table.name}</p>
              <button onClick={() => setCartOpen(false)} aria-label="Close cart" className="flex size-10 shrink-0 items-center justify-center rounded-md text-muted hover:bg-surface-sunk">
                <X className="size-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3">
              {cart.length === 0 ? (
                <div className="py-8 text-center">
                  <Figure name="cart" surface="var(--color-surface)" intensity={0.35} />
                  <p className="mt-2 text-[13px] text-muted">Your cart is empty.</p>
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {cart.map((line) => (
                    <li key={line.key} className="flex items-start gap-2 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                          <DietMark diet={line.item.diet} size={11} />
                          {line.item.name}
                        </p>
                        {line.options.length > 0 && (
                          <p className="text-[11.5px] text-muted">{line.options.map((option) => option.name).join(' · ')}</p>
                        )}
                        {line.notes && <p className="text-[11px] italic text-amber-hover">{line.notes}</p>}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => changeQty(line.key, -1)} aria-label={`Remove one ${line.item.name}`} className="flex size-10 items-center justify-center rounded border border-line">
                          <Minus className="size-3.5" />
                        </button>
                        <span className="num w-4 text-center text-[13px] font-bold">{line.quantity}</span>
                        <button onClick={() => changeQty(line.key, 1)} aria-label={`Add one ${line.item.name}`} className="flex size-10 items-center justify-center rounded border border-line">
                          <Plus className="size-3.5" />
                        </button>
                      </div>
                      <span className="num w-14 text-right text-[13px] font-semibold">{money(lineTotal(line))}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-3 grid gap-2">
                <Field label="Name (optional)">
                  <Input value={guest.name} onChange={(event) => setGuest({ ...guest, name: event.target.value })} placeholder="For the bill" />
                </Field>
                <Field label="Phone (optional)" hint="For loyalty points">
                  <Input value={guest.phone} onChange={(event) => setGuest({ ...guest, phone: event.target.value })} inputMode="tel" placeholder="10-digit mobile" className="num" />
                </Field>
                <Field label="Anything else?">
                  <Textarea value={guest.notes} onChange={(event) => setGuest({ ...guest, notes: event.target.value })} placeholder="Allergies, cutlery, packing" />
                </Field>
              </div>
            </div>

            <div className="border-t border-line px-4 py-3 pb-[max(14px,env(safe-area-inset-bottom))]">
              <div className="mb-2 flex items-baseline justify-between">
                <span className="text-[12px] text-muted">Subtotal (GST added at bill)</span>
                <span className="num text-[15px] font-bold text-ink">{money(subtotal)}</span>
              </div>
              <Button size="lg" className="w-full" loading={placing} disabled={!cart.length} onClick={placeOrder} icon={<ArrowRight className="size-4" />}>
                Send order to the kitchen
              </Button>
              <p className="mt-1.5 text-center text-[10.5px] text-faint">
                Pay at the counter or by UPI once you are done. No card details are collected here.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const STEPS: { key: string; label: string; copy: string }[] = [
  { key: 'PENDING', label: 'Sent to the kitchen', copy: 'Waiting for the kitchen to accept your ticket.' },
  { key: 'ACCEPTED', label: 'Accepted', copy: 'The kitchen has your ticket.' },
  { key: 'PREPARING', label: 'Being prepared', copy: 'Your dishes are on the line now.' },
  { key: 'READY', label: 'Ready', copy: 'Ready to serve. Please stay at the table.' },
  { key: 'SERVED', label: 'Served', copy: 'Enjoy. Ask for the bill whenever you like.' },
];

const STEP_INDEX: Record<string, number> = {
  PENDING: 0,
  ACCEPTED: 1,
  PREPARING: 2,
  READY: 3,
  SERVED: 4,
};

export function CustomerOrderPage() {
  const { cafeSlug = '', tableToken = '', orderId = '' } = useParams();
  const { push } = useToast();
  const [order, setOrder] = useState<PublicOrder | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await publicGet<PublicOrder>(`/public/${cafeSlug}/tables/${tableToken}/orders/${orderId}`);
      setOrder(data);
    } catch (cause) {
      setFailed(cause instanceof Error ? cause.message : 'Could not load the order');
    }
  }, [cafeSlug, tableToken, orderId]);

  useEffect(() => {
    void load();
    const source = new EventSource(`${API}/public/${cafeSlug}/orders/${orderId}/stream`);
    const handler = () => {
      void load();
    };
    source.addEventListener('order.updated', handler);
    source.addEventListener('order.created', handler);
    return () => source.close();
  }, [cafeSlug, orderId, load]);

  const requestBill = async () => {
    try {
      await fetch(`${API}/public/${cafeSlug}/tables/${tableToken}/bill-request`, { method: 'POST' });
      push({ title: 'Bill requested', description: 'A server is on the way.', tone: 'success' });
    } catch {
      push({ title: 'Could not request the bill', tone: 'error' });
    }
  };

  if (failed) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
        <p className="text-[13px] text-muted">{failed}</p>
        <Link to={`/t/${cafeSlug}/${tableToken}`} className="mt-3 text-[13px] font-semibold text-amber">
          Back to the menu
        </Link>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-lg space-y-3 px-4 py-6">
        <Skeleton className="h-24" />
        <Skeleton className="h-40" />
      </div>
    );
  }

  const stepIndex = STEP_INDEX[order.status] ?? 0;
  const cancelled = order.status === 'CANCELLED';

  return (
    <div className="min-h-screen bg-paper pb-10">
      <header className="border-b border-line bg-surface px-4 py-3">
        <div className="mx-auto flex max-w-lg items-center gap-2">
          <Link to={`/t/${cafeSlug}/${tableToken}`} aria-label="Back to menu" className="flex size-10 items-center justify-center rounded-md border border-line text-ink-soft">
            <ArrowLeft className="size-4" />
          </Link>
          <div className="flex-1">
            <p className="num text-[13px] font-bold text-ink">{order.code}</p>
            <p className="text-[11px] text-muted">Table {order.tableName} · {timeOfDay(order.createdAt)}</p>
          </div>
          <Badge tone={cancelled ? 'crimson' : order.status === 'SERVED' ? 'neutral' : 'amber'}>
            {cancelled ? 'Cancelled' : STEPS[stepIndex]?.label ?? order.status}
          </Badge>
        </div>
      </header>

      <div className="mx-auto max-w-lg px-4">
        <div className="mt-4 rounded-lg border border-line bg-surface p-4">
          <p className="num text-[11.5px] font-semibold text-muted">Order status</p>
          <ol className="mt-3 space-y-3">
            {STEPS.map((step, index) => {
              const done = !cancelled && index <= stepIndex;
              const active = !cancelled && index === stepIndex;
              return (
                <li key={step.key} className="flex gap-3">
                  <span className="relative flex flex-col items-center">
                    <span
                      className={`flex size-5 items-center justify-center rounded-full border ${
                        done ? 'border-emerald bg-emerald text-white' : 'border-line bg-surface text-faint'
                      }`}
                    >
                      {done ? <Check className="size-3" /> : <span className="num text-[9px]">{index + 1}</span>}
                    </span>
                    {index < STEPS.length - 1 && <span className={`mt-1 h-5 w-px ${done ? 'bg-emerald/40' : 'bg-line'}`} />}
                  </span>
                  <div className="-mt-0.5">
                    <p className={`text-[13px] font-semibold ${active ? 'text-ink' : done ? 'text-ink-soft' : 'text-faint'}`}>{step.label}</p>
                    {active && <p className="text-[11.5px] leading-4 text-muted">{step.copy}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="mt-3 rounded-lg border border-line bg-surface">
          <p className="border-b border-line px-4 py-2.5 text-[11.5px] font-semibold text-muted">Your dishes</p>
          <ul className="divide-y divide-line px-4">
            {order.items.map((item) => (
              <li key={item.id} className="flex items-start gap-2 py-2.5">
                <span className="num w-5 text-[12px] font-bold text-ink">{item.quantity}×</span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                    <DietMark diet={item.diet} size={11} />
                    {item.name}
                  </p>
                  {item.modifiers?.map((modifier) => (
                    <p key={modifier.name} className="text-[11px] text-muted">+ {modifier.name}</p>
                  ))}
                  {item.notes && <p className="text-[11px] italic text-amber-hover">{item.notes}</p>}
                </div>
                <span className="num text-[12.5px] font-semibold">{money(item.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <dl className="space-y-1 border-t border-line px-4 py-3 text-[12px]">
            <div className="flex justify-between text-muted">
              <dt>Subtotal</dt>
              <dd className="num">{money(order.subtotal)}</dd>
            </div>
            <div className="flex justify-between text-muted">
              <dt>CGST + SGST</dt>
              <dd className="num">{money(order.cgst + order.sgst)}</dd>
            </div>
            {order.serviceFee > 0 && (
              <div className="flex justify-between text-muted">
                <dt>Service fee</dt>
                <dd className="num">{money(order.serviceFee)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-line pt-1.5 text-[13px] font-bold text-ink">
              <dt>Total</dt>
              <dd className="num">{money(order.total)}</dd>
            </div>
          </dl>
        </div>

        {!cancelled && order.status !== 'SERVED' && (
          <Button variant="secondary" size="lg" className="mt-3 w-full" onClick={requestBill} icon={<Receipt className="size-4" />}>
            Request the bill
          </Button>
        )}

        <Link
          to={`/t/${cafeSlug}/${tableToken}`}
          className="mt-3 flex items-center justify-center gap-1 text-[12.5px] font-semibold text-amber-hover hover:text-amber-deep"
        >
          Order something else
          <ChevronRight className="size-3.5" />
        </Link>
      </div>
    </div>
  );
}
