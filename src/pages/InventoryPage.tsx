import { useMemo, useState } from 'react';
import { CircleAlert, Minus, Package, Plus, Search, TrendingDown } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useAdjustStock, useCreateIngredient, useInventory, useStockLogs } from '../lib/queries';
import { money, since } from '../lib/format';
import type { Ingredient } from '../lib/types';
import {
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  Field,
  Input,
  Progress,
  Select,
  Skeleton,
  Tabs,
  Textarea,
  useToast,
} from '../components/ui';
import { Figure } from '../components/HairlineFigure';

export function InventoryPage() {
  const { can } = useAuth();
  const { push } = useToast();
  const { data, isLoading } = useInventory();
  const { data: logs } = useStockLogs();
  const adjust = useAdjustStock();
  const createIngredient = useCreateIngredient();

  const [filter, setFilter] = useState<'all' | 'low'>('all');
  const [search, setSearch] = useState('');
  const [target, setTarget] = useState<Ingredient | null>(null);
  const [mode, setMode] = useState<'RESTOCK' | 'WASTAGE'>('RESTOCK');
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [adding, setAdding] = useState(false);
  const [newItem, setNewItem] = useState({ name: '', unit: 'g', stockQty: '', parLevel: '' });

  const ingredients = data ?? [];
  const lowCount = ingredients.filter((item) => item.isLow).length;

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return ingredients.filter((item) => {
      if (filter === 'low' && !item.isLow) return false;
      if (!needle) return true;
      return item.name.toLowerCase().includes(needle);
    });
  }, [ingredients, filter, search]);

  const submitAdjust = () => {
    if (!target || !quantity) return;
    adjust.mutate(
      {
        id: target.id,
        quantity: mode === 'WASTAGE' ? -Math.abs(Number(quantity)) : Math.abs(Number(quantity)),
        reason: mode,
        note: note || undefined,
      },
      {
        onSuccess: () => {
          push({
            title: mode === 'RESTOCK' ? `${target.name} restocked` : `${target.name} written off`,
            description: `${Math.abs(Number(quantity))}${target.unit} · ledger updated`,
            tone: 'success',
          });
          setTarget(null);
          setQuantity('');
          setNote('');
        },
        onError: (cause) => push({ title: 'Adjustment failed', description: cause.message, tone: 'error' }),
      },
    );
  };

  const submitNew = () => {
    if (!newItem.name.trim()) return;
    createIngredient.mutate(
      {
        name: newItem.name.trim(),
        unit: newItem.unit,
        stockQty: Number(newItem.stockQty) || 0,
        parLevel: Number(newItem.parLevel) || 0,
      },
      {
        onSuccess: () => {
          push({ title: 'Ingredient added', tone: 'success' });
          setAdding(false);
          setNewItem({ name: '', unit: 'g', stockQty: '', parLevel: '' });
        },
        onError: (cause) => push({ title: 'Could not add ingredient', description: cause.message, tone: 'error' }),
      },
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Tabs
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All stock', count: ingredients.length },
            { value: 'low', label: 'Below par', count: lowCount },
          ]}
        />
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-faint" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search ingredients"
            className="h-9 w-52 pl-8 text-[13px]"
            aria-label="Search ingredients"
          />
        </div>
        {can('OWNER', 'MANAGER') && (
          <Button variant="secondary" size="sm" className="ml-auto" onClick={() => setAdding(true)} icon={<Plus className="size-3.5" />}>
            Add ingredient
          </Button>
        )}
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2, 3].map((key) => (
              <Skeleton key={key} className="h-12" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title={filter === 'low' ? 'Everything is above par' : 'No ingredients yet'}
            description={
              filter === 'low'
                ? 'Stock levels are healthy. Wastage and order deductions will show here the moment they happen.'
                : 'Add espresso beans, milk and bread to start deducting stock automatically on accepted orders.'
            }
            figure={<Figure name="stock" surface="var(--color-surface)" intensity={0.4} />}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <thead>
                <tr className="border-b border-line bg-surface-sunk/60 text-[11.5px] font-semibold text-muted">
                  <th className="px-4 py-2.5">Ingredient</th>
                  <th className="px-3 py-2.5">On hand</th>
                  <th className="w-44 px-3 py-2.5">Par level</th>
                  <th className="px-3 py-2.5">Used in</th>
                  <th className="px-3 py-2.5">Value</th>
                  <th className="px-4 py-2.5 text-right">Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((item) => (
                  <tr key={item.id} className="group hover:bg-surface-sunk/30">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        {item.isLow && <CircleAlert className="size-3.5 shrink-0 text-crimson" />}
                        <div>
                          <p className="text-[13px] font-semibold text-ink">{item.name}</p>
                          <p className="text-[11px] text-muted">{item.usedIn.length} linked dishes</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`num text-[13px] font-semibold ${item.isLow ? 'text-crimson' : 'text-ink'}`}>
                        {item.stockQty.toLocaleString('en-IN')}
                      </span>
                      <span className="ml-0.5 text-[11px] text-muted">{item.unit}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <Progress value={item.parPercent} tone={item.isLow ? (item.parPercent < 50 ? 'crimson' : 'amber') : 'emerald'} />
                      <p className="num mt-1 text-[10.5px] text-muted">
                        {item.parPercent}% of {item.parLevel}
                        {item.unit}
                      </p>
                    </td>
                    <td className="max-w-[180px] px-3 py-2.5">
                      <p className="truncate text-[11.5px] text-ink-soft">
                        {item.usedIn.length ? item.usedIn.map((dish) => dish.name).join(', ') : 'No recipe linked'}
                      </p>
                    </td>
                    <td className="num px-3 py-2.5 text-[12px] text-muted">
                      {money(Math.round(item.stockQty * item.costPerUnit))}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => {
                            setTarget(item);
                            setMode('RESTOCK');
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded border border-line px-2 text-[11px] font-semibold text-ink-soft hover:border-emerald/40 hover:text-emerald"
                        >
                          <Plus className="size-3" /> Restock
                        </button>
                        <button
                          onClick={() => {
                            setTarget(item);
                            setMode('WASTAGE');
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded border border-line px-2 text-[11px] font-semibold text-ink-soft hover:border-crimson/40 hover:text-crimson"
                        >
                          <Minus className="size-3" /> Wastage
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-5">
          <div>
            <h2 className="text-[15px] font-bold text-ink">Stock ledger</h2>
            <p className="text-[12px] text-muted">Restocks, wastage and automatic order deductions</p>
          </div>
          <TrendingDown className="size-4 text-muted" />
        </div>
        {(logs ?? []).length === 0 ? (
          <p className="px-5 pb-5 pt-3 text-[13px] text-muted">No movements recorded yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {(logs ?? []).slice(0, 12).map((log) => (
              <li key={log.id} className="flex items-center gap-3 px-5 py-2.5">
                <span
                  className={`num flex h-6 min-w-14 items-center justify-center rounded px-1 text-[11px] font-bold ${
                    log.delta > 0 ? 'bg-emerald-tint text-emerald-ink' : 'bg-crimson-tint text-crimson-ink'
                  }`}
                >
                  {log.delta > 0 ? '+' : ''}
                  {log.delta}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-semibold text-ink">
                    {log.ingredient.name}
                    <span className="ml-1.5 text-[11px] font-normal text-muted">{log.ingredient.unit}</span>
                  </p>
                  <p className="truncate text-[11px] text-muted">{log.note ?? log.reason.replace(/_/g, ' ').toLowerCase()}</p>
                </div>
                <Badge tone={log.reason === 'WASTAGE' ? 'crimson' : log.reason === 'RESTOCK' ? 'emerald' : 'neutral'}>
                  {log.reason.replace(/_/g, ' ')}
                </Badge>
                <span className="w-20 text-right text-[11px] text-faint">{since(log.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Drawer
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title={mode === 'RESTOCK' ? 'Restock' : 'Record wastage'}
        description={target ? `${target.name} · ${target.stockQty}${target.unit} on hand` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setTarget(null)}>
              Cancel
            </Button>
            <Button onClick={submitAdjust} loading={adjust.isPending} variant={mode === 'WASTAGE' ? 'danger' : 'primary'}>
              {mode === 'RESTOCK' ? 'Add stock' : 'Write off'}
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <Field label={`Quantity (${target?.unit ?? 'unit'})`}>
            <Input value={quantity} onChange={(event) => setQuantity(event.target.value)} inputMode="decimal" className="num" placeholder="1000" />
          </Field>
          <Field label="Reason note" hint="Shown on the ledger">
            <Textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder={mode === 'RESTOCK' ? 'Morning dairy delivery' : 'Spoiled in chiller'} />
          </Field>
          <div className="rounded-md border border-line bg-surface-sunk px-3 py-2 text-[12px] text-ink-soft">
            New level:{' '}
            <span className="num font-semibold text-ink">
              {(target?.stockQty ?? 0) + (mode === 'WASTAGE' ? -Math.abs(Number(quantity) || 0) : Math.abs(Number(quantity) || 0))}
              {target?.unit}
            </span>
          </div>
        </div>
      </Drawer>

      <Drawer
        open={adding}
        onClose={() => setAdding(false)}
        title="Add ingredient"
        description="Link it to a dish recipe to deduct automatically when tickets are accepted."
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button onClick={submitNew} loading={createIngredient.isPending}>
              Add ingredient
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <Field label="Name">
            <Input value={newItem.name} onChange={(event) => setNewItem({ ...newItem, name: event.target.value })} placeholder="Espresso beans" />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Unit">
              <Select value={newItem.unit} onChange={(event) => setNewItem({ ...newItem, unit: event.target.value })}>
                <option value="g">g</option>
                <option value="ml">ml</option>
                <option value="pcs">pcs</option>
              </Select>
            </Field>
            <Field label="On hand">
              <Input value={newItem.stockQty} onChange={(event) => setNewItem({ ...newItem, stockQty: event.target.value })} inputMode="decimal" className="num" />
            </Field>
            <Field label="Par level">
              <Input value={newItem.parLevel} onChange={(event) => setNewItem({ ...newItem, parLevel: event.target.value })} inputMode="decimal" className="num" />
            </Field>
          </div>
          <p className="flex items-center gap-1.5 text-[11px] text-faint">
            <Package className="size-3" />
            Par level drives the low-stock alert on the overview board.
          </p>
        </div>
      </Drawer>
    </div>
  );
}
