import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CreditCard, Minus, Plus, Receipt, Search, ShoppingBag, Trash2, UtensilsCrossed } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useCreateOrder, useMenu, usePayOrder, useTables } from '../lib/queries';
import { money, rupeesToPaise } from '../lib/format';
import type { MenuItem, ModifierOption, Order } from '../lib/types';
import {
  Badge,
  Button,
  Card,
  DietMark,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  Tabs,
  Textarea,
  useToast,
} from '../components/ui';
import { ReceiptModal } from '../components/KotReceipt';
import { sound } from '../lib/sound';

interface CartLine {
  key: string;
  item: MenuItem;
  quantity: number;
  options: ModifierOption[];
  notes: string;
}

const keyFor = (itemId: string, options: ModifierOption[]) =>
  `${itemId}:${options.map((option) => option.id).sort().join(',')}`;

export function PosPage() {
  const { settings, user } = useAuth();
  const { push } = useToast();
  const { data: menu, isLoading } = useMenu();
  const { data: tables } = useTables();
  const createOrder = useCreateOrder();
  const payOrder = usePayOrder();
  const [params] = useSearchParams();

  const [category, setCategory] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [mode, setMode] = useState<'table' | 'takeaway'>('table');
  const [tableId, setTableId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discount, setDiscount] = useState('');
  const [notes, setNotes] = useState('');
  const [method, setMethod] = useState<'CASH' | 'UPI' | 'CARD'>('UPI');
  const [configuring, setConfiguring] = useState<MenuItem | null>(null);
  const [chosenOptions, setChosenOptions] = useState<Record<string, string[]>>({});
  const [modifierNotes, setModifierNotes] = useState('');
  const [placed, setPlaced] = useState<{ order: Order; variant: 'kot' | 'bill' } | null>(null);

  const items = menu?.items ?? [];
  const categories = menu?.categories ?? [];

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        event.preventDefault();
        document.getElementById('pos-search')?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Deep link from the command palette: /pos?add=<menuItemId>
  const addId = params.get('add');
  useEffect(() => {
    if (!addId) return;
    const item = items.find((entry) => entry.id === addId);
    if (item) configure(item);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addId, items.length]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== 'all' && item.categoryId !== category) return false;
      if (!needle) return true;
      return item.name.toLowerCase().includes(needle) || (item.description ?? '').toLowerCase().includes(needle);
    });
  }, [items, category, search]);

  const subtotal = cart.reduce(
    (sum, line) => sum + (line.item.price + line.options.reduce((extra, option) => extra + option.priceDelta, 0)) * line.quantity,
    0,
  );
  const discountPaise = Math.min(rupeesToPaise(discount || 0), subtotal);
  const taxable = subtotal - discountPaise;
  const taxRate = Number(settings?.cgstRate ?? 250) + Number(settings?.sgstRate ?? 250);
  const tax = Math.round((taxable * taxRate) / 10_000);
  const serviceFee = settings?.feeModel === 'CUSTOMER_FACED' ? settings?.serviceFee ?? 0 : 0;
  const total = taxable + tax + serviceFee;

  function configure(item: MenuItem) {
    const groups = item.groups ?? [];
    if (!groups.length) {
      addToCart(item, []);
      return;
    }
    const defaults: Record<string, string[]> = {};
    groups.forEach((group) => {
      defaults[group.id] = group.minSelect > 0 && group.options[0] ? [group.options[0].id] : [];
    });
    setChosenOptions(defaults);
    setModifierNotes('');
    setConfiguring(item);
  }

  function addToCart(item: MenuItem, options: ModifierOption[], notes = '') {
    const key = keyFor(item.id, options);
    setCart((current) => {
      const existing = current.find((line) => line.key === key);
      if (existing) {
        return current.map((line) => (line.key === key ? { ...line, quantity: line.quantity + 1 } : line));
      }
      return [...current, { key, item, quantity: 1, options, notes }];
    });
    sound.tap();
  }

  const changeQty = (key: string, delta: number) =>
    setCart((current) =>
      current
        .map((line) => (line.key === key ? { ...line, quantity: line.quantity + delta } : line))
        .filter((line) => line.quantity > 0),
    );

  const commitModifiers = () => {
    if (!configuring) return;
    const groups = configuring.groups ?? [];
    for (const group of groups) {
      const selected = chosenOptions[group.id] ?? [];
      if (selected.length < group.minSelect) {
        push({ title: `Choose ${group.name}`, description: `Select at least ${group.minSelect}.`, tone: 'error' });
        return;
      }
    }
    const options = groups.flatMap((group) =>
      group.options.filter((option) => (chosenOptions[group.id] ?? []).includes(option.id)),
    );
    addToCart(configuring, options, modifierNotes.trim());
    setConfiguring(null);
  };

  const reset = () => {
    setCart([]);
    setDiscount('');
    setNotes('');
    setCustomerName('');
    setCustomerPhone('');
  };

  const placeOrder = (paymentMethod: 'CASH' | 'UPI' | 'CARD' | null) => {
    if (!cart.length) return;
    createOrder.mutate(
      {
        items: cart.map((line) => ({
          menuItemId: line.item.id,
          quantity: line.quantity,
          notes: line.notes || undefined,
          modifierOptionIds: line.options.map((option) => option.id),
        })),
        channel: mode === 'table' ? 'POS' : 'TAKEAWAY',
        tableId: mode === 'table' && tableId ? tableId : undefined,
        customerName: customerName || undefined,
        customerPhone: customerPhone || undefined,
        notes: notes || undefined,
        discount: discountPaise,
        paymentMethod: paymentMethod ?? undefined,
      },
      {
        onSuccess: (order) => {
          setPlaced({ order, variant: paymentMethod ? 'bill' : 'kot' });
          reset();
          sound.newOrder();
          push({
            title: `${order.code} sent to the kitchen`,
            description: paymentMethod ? `Paid by ${paymentMethod} · ${money(order.total)}` : 'Waiting for payment at counter.',
            tone: 'success',
          });
        },
        onError: (error) => push({ title: 'Order not placed', description: error.message, tone: 'error' }),
      },
    );
  };

  const settle = async (order: Order) => {
    try {
      await payOrder.mutateAsync({ id: order.id, method });
      push({ title: 'Payment recorded', description: `${order.code} settled by ${method}.`, tone: 'success' });
      setPlaced(null);
    } catch (error) {
      push({ title: 'Payment failed', description: error instanceof Error ? error.message : 'Try again', tone: 'error' });
    }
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

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-faint" />
            <Input
              id="pos-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search the menu  (/)"
              className="h-9 pl-8"
              aria-label="Search menu"
            />
          </div>
          <Tabs
            value={category}
            onChange={setCategory}
            options={[{ value: 'all', label: 'All' }, ...categories.map((entry) => ({ value: entry.id, label: entry.name }))]}
          />
        </div>

        {isLoading ? (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((key) => (
              <div key={key} className="h-32 animate-pulse rounded-lg border border-line bg-surface-sunk" />
            ))}
          </div>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => (
              <button
                key={item.id}
                onClick={() => configure(item)}
                disabled={!item.isAvailable}
                className="surface-card group flex h-full flex-col p-3.5 text-left transition-colors hover:border-line-strong hover:bg-surface-sunk/40 disabled:cursor-not-allowed disabled:opacity-55"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="flex items-start gap-1.5 text-[13px] font-bold leading-5 text-ink">
                    <span className="mt-0.5">
                      <DietMark diet={item.diet} size={11} />
                    </span>
                    {item.name}
                  </p>
                  <span className="num shrink-0 text-[13px] font-bold text-ink">{money(item.price)}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-[11.5px] leading-4 text-muted">{item.description}</p>
                <div className="mt-auto flex flex-wrap items-center gap-1.5 whitespace-nowrap pt-2.5">
                  {item.isBestseller && <Badge tone="amber">Popular</Badge>}
                  {!item.isAvailable && <Badge tone="crimson">Sold out</Badge>}
                  {item.groups.length > 0 && <Badge tone="neutral">{item.groups.length} options</Badge>}
                  <span className="num ml-auto text-[11px] text-faint">{item.prepMinutes} min</span>
                </div>
              </button>
            ))}
            {filtered.length === 0 && (
              <Card className="sm:col-span-2 lg:col-span-3">
                <EmptyState
                  title="No dishes match"
                  description="Clear the search or pick another category. Sold-out dishes stay visible so staff can explain substitutes."
                />
              </Card>
            )}
          </div>
        )}
      </div>

      {/* Ticket panel */}
      <Card className="flex h-fit flex-col xl:sticky xl:top-20">
        <header className="flex items-center justify-between border-b border-line px-4 py-3">
          <div>
            <h2 className="text-[14px] font-bold text-ink">Current ticket</h2>
            <p className="text-[11px] text-muted">Cashier · {user?.name ?? 'counter'}</p>
          </div>
          <ShoppingBag className="size-4 text-muted" />
        </header>

        <div className="flex gap-1 p-3">
          {(['table', 'takeaway'] as const).map((option) => (
            <button
              key={option}
              onClick={() => setMode(option)}
              className={`h-8 flex-1 rounded-md border text-[12px] font-bold capitalize transition-colors ${
                mode === option ? 'border-amber bg-amber-tint text-amber-hover' : 'border-line text-muted hover:text-ink'
              }`}
            >
              {option === 'table' ? 'Dine in' : 'Takeaway'}
            </button>
          ))}
        </div>

        {mode === 'table' && (
          <div className="px-3 pb-2">
            <Select value={tableId} onChange={(event) => setTableId(event.target.value)} aria-label="Table">
              <option value="">Pick a table</option>
              {(tables ?? []).map((table) => (
                <option key={table.id} value={table.id}>
                  {table.name} · {table.zone} · {table.status === 'AVAILABLE' ? 'free' : table.status.toLowerCase()}
                </option>
              ))}
            </Select>
          </div>
        )}

        <div className="scrollbar-thin max-h-[280px] overflow-y-auto px-3">
          {cart.length === 0 ? (
            <EmptyState
              title="Ticket is empty"
              description="Tap a dish to add it. Options open in a drawer first."
              className="py-8"
            />
          ) : (
            <ul className="divide-y divide-line">
              {cart.map((line) => (
                <li key={line.key} className="py-2.5">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink">
                        <DietMark diet={line.item.diet} size={10} />
                        <span className="truncate">{line.item.name}</span>
                      </p>
                      {line.options.length > 0 && (
                        <p className="text-[10.5px] text-muted">{line.options.map((option) => option.name).join(' · ')}</p>
                      )}
                      {line.notes && <p className="text-[10.5px] italic text-amber-hover">{line.notes}</p>}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => changeQty(line.key, -1)}
                        aria-label={`Remove one ${line.item.name}`}
                        className="flex size-6 items-center justify-center rounded border border-line text-ink-soft hover:bg-surface-sunk"
                      >
                        <Minus className="size-3" />
                      </button>
                      <span className="num w-5 text-center text-[12px] font-bold">{line.quantity}</span>
                      <button
                        onClick={() => changeQty(line.key, 1)}
                        aria-label={`Add one ${line.item.name}`}
                        className="flex size-6 items-center justify-center rounded border border-line text-ink-soft hover:bg-surface-sunk"
                      >
                        <Plus className="size-3" />
                      </button>
                    </div>
                    <span className="num w-14 shrink-0 text-right text-[12px] font-semibold">
                      {money((line.item.price + line.options.reduce((sum, option) => sum + option.priceDelta, 0)) * line.quantity)}
                    </span>
                    <button
                      onClick={() => changeQty(line.key, -line.quantity)}
                      aria-label={`Remove ${line.item.name}`}
                      className="text-faint hover:text-crimson"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-2 border-t border-line px-3.5 py-3">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Guest name">
              <Input value={customerName} onChange={(event) => setCustomerName(event.target.value)} placeholder="Optional" className="h-8 text-[12px]" />
            </Field>
            <Field label="Phone">
              <Input value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} placeholder="For loyalty" className="h-8 text-[12px]" />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Discount (₹)">
              <Input value={discount} onChange={(event) => setDiscount(event.target.value)} placeholder="0" inputMode="decimal" className="num h-8 text-[12px]" />
            </Field>
            <Field label="Note to kitchen">
              <Input value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Allergy, packing" className="h-8 text-[12px]" />
            </Field>
          </div>

          <dl className="space-y-1 border-t border-line pt-2 text-[12px]">
            <div className="flex justify-between text-muted">
              <dt>Subtotal</dt>
              <dd className="num">{money(subtotal)}</dd>
            </div>
            {discountPaise > 0 && (
              <div className="flex justify-between text-crimson">
                <dt>Discount</dt>
                <dd className="num">-{money(discountPaise)}</dd>
              </div>
            )}
            <div className="flex justify-between text-muted">
              <dt>CGST + SGST</dt>
              <dd className="num">{money(tax)}</dd>
            </div>
            {serviceFee > 0 && (
              <div className="flex justify-between text-muted">
                <dt>Service fee</dt>
                <dd className="num">{money(serviceFee)}</dd>
              </div>
            )}
            <div className="flex items-baseline justify-between border-t border-line pt-1.5">
              <dt className="text-[13px] font-bold text-ink">Total</dt>
              <dd className="num text-[16px] font-bold text-ink">{money(total)}</dd>
            </div>
          </dl>

          <div className="flex items-center gap-1">
            {(['UPI', 'CASH', 'CARD'] as const).map((option) => (
              <button
                key={option}
                onClick={() => setMethod(option)}
                className={`h-7 flex-1 rounded border text-[11px] font-bold transition-colors ${
                  method === option ? 'border-ink bg-espresso text-white' : 'border-line text-muted hover:text-ink'
                }`}
              >
                {option}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              size="sm"
              loading={createOrder.isPending}
              disabled={!cart.length}
              onClick={() => placeOrder(null)}
              icon={<UtensilsCrossed className="size-3.5" />}
            >
              Send to kitchen
            </Button>
            <Button
              size="sm"
              loading={createOrder.isPending}
              disabled={!cart.length || (mode === 'table' && !tableId)}
              onClick={() => placeOrder(method)}
              icon={<CreditCard className="size-3.5" />}
            >
              Charge {money(total)}
            </Button>
          </div>
          {mode === 'table' && !tableId && (
            <p className="text-[11px] text-amber-hover">Pick a table to charge, or use Takeaway.</p>
          )}
        </div>
      </Card>

      {/* Modifier drawer */}
      <Modal
        open={Boolean(configuring)}
        onClose={() => setConfiguring(null)}
        title={configuring?.name ?? 'Options'}
        description={configuring ? `${money(configuring.price)} base price` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfiguring(null)}>
              Cancel
            </Button>
            <Button onClick={commitModifiers} icon={<Plus className="size-3.5" />}>
              Add to ticket
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {(configuring?.groups ?? []).map((group) => (
            <fieldset key={group.id}>
              <legend className="mb-1.5 flex w-full items-baseline justify-between">
                <span className="text-[12px] font-semibold text-muted">{group.name}</span>
                <span className="text-[11px] text-faint">
                  {group.minSelect > 0 ? 'Required' : 'Optional'}
                </span>
              </legend>
              <div className="space-y-1.5">
                {group.options.map((option) => {
                  const selected = (chosenOptions[group.id] ?? []).includes(option.id);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() =>
                        setChosenOptions((current) => {
                          const existing = current[group.id] ?? [];
                          if (group.maxSelect === 1) return { ...current, [group.id]: [option.id] };
                          const next = selected
                            ? existing.filter((id) => id !== option.id)
                            : [...existing, option.id].slice(-group.maxSelect);
                          return { ...current, [group.id]: next };
                        })
                      }
                      className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-[13px] transition-colors ${
                        selected ? 'border-amber bg-amber-tint font-semibold text-ink' : 'border-line text-ink-soft hover:bg-surface-sunk'
                      }`}
                    >
                      <span>{option.name}</span>
                      <span className="num text-[12px] text-muted">{option.priceDelta ? `+${money(option.priceDelta)}` : 'included'}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
          <Field label="Note for the kitchen">
            <Textarea value={modifierNotes} onChange={(event) => setModifierNotes(event.target.value)} placeholder="No sugar, extra shot, packed separately" />
          </Field>
        </div>
      </Modal>

      <ReceiptModal
        order={placed?.order ?? null}
        variant={placed?.variant ?? 'kot'}
        cafe={cafe}
        onClose={() => setPlaced(null)}
      />

      {placed && placed.variant === 'kot' && (
        <Modal
          open
          onClose={() => setPlaced(null)}
          title="Ticket sent"
          description={`${placed.order.code} · ${money(placed.order.total)} due`}
          footer={
            <>
              <Button variant="secondary" onClick={() => setPlaced({ order: placed.order, variant: 'bill' })} icon={<Receipt className="size-3.5" />}>
                Print bill
              </Button>
              <Button loading={payOrder.isPending} onClick={() => void settle(placed.order)}>
                Mark paid by {method}
              </Button>
            </>
          }
        >
          <p className="text-[13px] leading-5 text-ink-soft">
            The kitchen screen picked up this ticket. Take payment now or leave it open. The bill stays attached to the
            table until it is settled.
          </p>
        </Modal>
      )}
    </div>
  );
}
