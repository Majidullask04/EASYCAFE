import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, SlidersHorizontal, UtensilsCrossed, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useCreateCategory, useMenu, useSaveMenuItem, useToggleAvailability, type MenuItemInput } from '../lib/queries';
import { money, rupeesToPaise } from '../lib/format';
import type { Diet, MenuItem } from '../lib/types';
import {
  Badge,
  Button,
  Card,
  DietMark,
  Drawer,
  EmptyState,
  Field,
  IconButton,
  Input,
  Select,
  Skeleton,
  Tabs,
  Textarea,
  Toggle,
  useToast,
} from '../components/ui';

interface GroupDraft {
  name: string;
  minSelect: number;
  maxSelect: number;
  options: { name: string; priceDelta: number }[];
}

interface ItemDraft {
  name: string;
  categoryId: string;
  price: string;
  description: string;
  diet: Diet;
  isAvailable: boolean;
  isBestseller: boolean;
  spiceLevel: number;
  prepMinutes: string;
  gstRate: number;
  groups: GroupDraft[];
}

const emptyDraft = (categoryId: string): ItemDraft => ({
  name: '',
  categoryId,
  price: '',
  description: '',
  diet: 'VEG',
  isAvailable: true,
  isBestseller: false,
  spiceLevel: 0,
  prepMinutes: '6',
  gstRate: 500,
  groups: [],
});

function draftFrom(item: MenuItem): ItemDraft {
  return {
    name: item.name,
    categoryId: item.categoryId,
    price: String(item.price / 100),
    description: item.description ?? '',
    diet: item.diet,
    isAvailable: item.isAvailable,
    isBestseller: item.isBestseller,
    spiceLevel: item.spiceLevel,
    prepMinutes: String(item.prepMinutes),
    gstRate: item.gstRate,
    groups: item.groups.map((group) => ({
      name: group.name,
      minSelect: group.minSelect,
      maxSelect: group.maxSelect,
      options: group.options.map((option) => ({ name: option.name, priceDelta: option.priceDelta })),
    })),
  };
}

export function MenuPage() {
  const { can } = useAuth();
  const { push } = useToast();
  const { data, isLoading } = useMenu();
  const toggle = useToggleAvailability();
  const save = useSaveMenuItem();
  const createCategory = useCreateCategory();

  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [editing, setEditing] = useState<MenuItem | 'new' | null>(null);
  const [draft, setDraft] = useState<ItemDraft>(emptyDraft(''));
  const [categoryName, setCategoryName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const categories = data?.categories ?? [];
  const items = data?.items ?? [];

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== 'all' && item.categoryId !== category) return false;
      if (onlyAvailable && !item.isAvailable) return false;
      if (!needle) return true;
      return item.name.toLowerCase().includes(needle) || (item.description ?? '').toLowerCase().includes(needle);
    });
  }, [items, category, search, onlyAvailable]);

  const openNew = () => {
    setDraft(emptyDraft(categories[0]?.id ?? ''));
    setEditing('new');
    setError(null);
  };

  const openEdit = (item: MenuItem) => {
    setDraft(draftFrom(item));
    setEditing(item);
    setError(null);
  };

  const submit = () => {
    if (!draft.name.trim()) return setError('Give the dish a name');
    if (!draft.categoryId) return setError('Create a category first');
    if (!draft.price || Number(draft.price) <= 0) return setError('Enter a price above zero');

    const input: MenuItemInput = {
      name: draft.name.trim(),
      categoryId: draft.categoryId,
      price: rupeesToPaise(draft.price),
      description: draft.description.trim() || undefined,
      diet: draft.diet,
      isAvailable: draft.isAvailable,
      isBestseller: draft.isBestseller,
      spiceLevel: draft.spiceLevel,
      prepMinutes: Number(draft.prepMinutes) || 6,
      gstRate: draft.gstRate,
      modifierGroups: draft.groups
        .filter((group) => group.name.trim() && group.options.some((option) => option.name.trim()))
        .map((group) => ({
          name: group.name.trim(),
          minSelect: group.minSelect,
          maxSelect: group.maxSelect,
          options: group.options
            .filter((option) => option.name.trim())
            .map((option) => ({ name: option.name.trim(), priceDelta: rupeesToPaise(option.priceDelta) })),
        })),
    };

    save.mutate(
      { id: editing === 'new' || !editing ? undefined : editing.id, input },
      {
        onSuccess: () => {
          push({ title: editing === 'new' ? 'Dish added' : 'Dish updated', tone: 'success' });
          setEditing(null);
        },
        onError: (cause) => setError(cause.message),
      },
    );
  };

  const addCategory = () => {
    if (!categoryName.trim()) return;
    createCategory.mutate(categoryName.trim(), {
      onSuccess: () => {
        push({ title: 'Category added', description: categoryName, tone: 'success' });
        setCategoryName('');
      },
      onError: (cause) => push({ title: 'Could not add category', description: cause.message, tone: 'error' }),
    });
  };

  const categoryName_ = (id: string) => categories.find((entry) => entry.id === id)?.name ?? 'Uncategorised';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Tabs
          value={category}
          onChange={setCategory}
          options={[
            { value: 'all', label: 'All dishes', count: items.length },
            ...categories.map((entry) => ({ value: entry.id, label: entry.name, count: entry.itemCount })),
          ]}
        />
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-3.5 text-faint" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search dishes"
            className="h-9 w-48 pl-8 text-[13px]"
            aria-label="Search dishes"
          />
        </div>
        <button
          onClick={() => setOnlyAvailable((current) => !current)}
          className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-[12px] font-semibold transition-colors ${
            onlyAvailable ? 'border-amber bg-amber-tint text-amber-hover' : 'border-line bg-surface text-muted hover:text-ink'
          }`}
        >
          <SlidersHorizontal className="size-3.5" />
          Available only
        </button>
        {can('OWNER', 'MANAGER') && (
          <div className="ml-auto flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={openNew} icon={<Plus className="size-3.5" />}>
              Add dish
            </Button>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((key) => (
            <Skeleton key={key} className="h-40" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            title="No dishes here yet"
            description="Add the first dish to this category, or clear the filters to see the rest of the catalogue."
            action={can('OWNER', 'MANAGER') ? <Button onClick={openNew} icon={<Plus className="size-4" />}>Add a dish</Button> : undefined}
          />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => (
            <Card key={item.id} className={`flex flex-col p-4 ${item.isAvailable ? '' : 'bg-surface-sunk/40'}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-start gap-1.5 text-[14px] font-bold leading-5 text-ink">
                    <span className="mt-1">
                      <DietMark diet={item.diet} size={11} />
                    </span>
                    <span className="truncate">{item.name}</span>
                  </p>
                  <p className="mt-0.5 text-[11.5px] font-normal text-muted">
                    {categoryName_(item.categoryId)}
                  </p>
                </div>
                <p className="num shrink-0 text-[15px] font-bold text-ink">{money(item.price)}</p>
              </div>

              <p className="mt-2 line-clamp-2 min-h-8 text-[12px] leading-4 text-muted">{item.description}</p>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {item.isBestseller && <Badge tone="amber">Popular</Badge>}
                {item.spiceLevel > 0 && <Badge tone="crimson">{'Spice '.concat('•'.repeat(item.spiceLevel))}</Badge>}
                {item.groups.length > 0 && <Badge tone="neutral">{item.groups.length} modifier groups</Badge>}
                <span className="num text-[11px] text-faint">{item.prepMinutes} min · {item.gstRate / 100}% GST</span>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5">
                <label className="flex items-center gap-2 text-[12px] font-semibold text-ink-soft">
                  <Toggle
                    checked={item.isAvailable}
                    disabled={!can('OWNER', 'MANAGER', 'CASHIER', 'KITCHEN')}
                    label={`Availability for ${item.name}`}
                    onChange={(value) =>
                      toggle.mutate(
                        { id: item.id, isAvailable: value },
                        {
                          onSuccess: () =>
                            push({
                              title: value ? `${item.name} back on` : `${item.name} 86’d`,
                              description: value ? 'Guests can order it again.' : 'Hidden as sold out on QR and POS.',
                              tone: 'info',
                            }),
                          onError: (cause) => push({ title: 'Could not update', description: cause.message, tone: 'error' }),
                        },
                      )
                    }
                  />
                  {item.isAvailable ? 'In stock' : '86’d'}
                </label>
                {can('OWNER', 'MANAGER') && (
                  <IconButton label={`Edit ${item.name}`} onClick={() => openEdit(item)} className="size-8">
                    <Pencil className="size-3.5" />
                  </IconButton>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {can('OWNER', 'MANAGER') && (
        <Card className="p-4">
          <h2 className="text-[13px] font-bold text-ink">Categories</h2>
          <p className="mt-0.5 text-[12px] text-muted">Order comes from the API, so new categories appear on the QR menu instantly.</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {categories.map((entry) => (
              <span key={entry.id} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[12px] font-normal text-ink-soft">
                {entry.name}
                <span className="num text-[10px] text-faint">{entry.itemCount ?? 0}</span>
              </span>
            ))}
          </div>
          <div className="mt-3 flex max-w-md items-end gap-2">
            <Field label="New category" className="flex-1">
              <Input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="e.g. Cold Pressed" />
            </Field>
            <Button variant="secondary" size="md" onClick={addCategory} loading={createCategory.isPending}>
              Add
            </Button>
          </div>
        </Card>
      )}

      <Drawer
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Add a dish' : 'Edit dish'}
        description="Prices are GST-inclusive. Modifiers add to the base price at order time."
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={submit} loading={save.isPending}>
              {editing === 'new' ? 'Add dish' : 'Save changes'}
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          {error && <p className="rounded-md border border-crimson/25 bg-crimson-tint px-3 py-2 text-[12px] font-normal text-crimson">{error}</p>}

          <Field label="Dish name">
            <Input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="Iced Spanish Latte" />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Category">
              <Select value={draft.categoryId} onChange={(event) => setDraft({ ...draft, categoryId: event.target.value })}>
                {categories.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Price (₹)">
              <Input value={draft.price} onChange={(event) => setDraft({ ...draft, price: event.target.value })} inputMode="decimal" className="num" placeholder="240" />
            </Field>
          </div>

          <Field label="Description">
            <Textarea value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} placeholder="Double shot espresso, condensed milk, cold dairy." />
          </Field>

          <div className="grid grid-cols-3 gap-3">
            <Field label="Diet">
              <Select value={draft.diet} onChange={(event) => setDraft({ ...draft, diet: event.target.value as Diet })}>
                <option value="VEG">Veg</option>
                <option value="EGG">Egg</option>
                <option value="NON_VEG">Non-veg</option>
              </Select>
            </Field>
            <Field label="Spice">
              <Select value={String(draft.spiceLevel)} onChange={(event) => setDraft({ ...draft, spiceLevel: Number(event.target.value) })}>
                <option value="0">None</option>
                <option value="1">Mild</option>
                <option value="2">Medium</option>
                <option value="3">Hot</option>
              </Select>
            </Field>
            <Field label="Prep (min)">
              <Input value={draft.prepMinutes} onChange={(event) => setDraft({ ...draft, prepMinutes: event.target.value })} inputMode="numeric" className="num" />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="GST slab">
              <Select value={String(draft.gstRate)} onChange={(event) => setDraft({ ...draft, gstRate: Number(event.target.value) })}>
                <option value="500">5% (food & beverage)</option>
                <option value="1200">12%</option>
                <option value="1800">18% (packaged)</option>
              </Select>
            </Field>
            <div className="flex flex-col justify-end gap-2 pb-1">
              <label className="flex items-center justify-between text-[12px] font-semibold text-ink-soft">
                Bestseller
                <Toggle checked={draft.isBestseller} label="Bestseller" onChange={(value) => setDraft({ ...draft, isBestseller: value })} />
              </label>
              <label className="flex items-center justify-between text-[12px] font-semibold text-ink-soft">
                Available
                <Toggle checked={draft.isAvailable} label="Available" onChange={(value) => setDraft({ ...draft, isAvailable: value })} />
              </label>
            </div>
          </div>

          <div className="rounded-lg border border-line bg-surface p-3">
            <div className="flex items-center justify-between">
              <p className="text-[12px] font-semibold text-muted">Modifier groups</p>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  setDraft({
                    ...draft,
                    groups: [...draft.groups, { name: '', minSelect: 1, maxSelect: 1, options: [{ name: '', priceDelta: 0 }] }],
                  })
                }
                icon={<Plus className="size-3.5" />}
              >
                Group
              </Button>
            </div>

            {draft.groups.length === 0 && <p className="mt-1.5 text-[12px] text-muted">No modifiers. One tap adds this dish at the counter.</p>}

            {draft.groups.map((group, groupIndex) => (
              <div key={groupIndex} className="mt-2.5 rounded-md border border-line bg-canvas p-2.5">
                <div className="flex items-center gap-2">
                  <Input
                    value={group.name}
                    onChange={(event) => {
                      const groups = [...draft.groups];
                      groups[groupIndex] = { ...group, name: event.target.value };
                      setDraft({ ...draft, groups });
                    }}
                    placeholder="Milk choice"
                    className="h-8 flex-1 text-[12px]"
                  />
                  <button
                    onClick={() => setDraft({ ...draft, groups: draft.groups.filter((_, index) => index !== groupIndex) })}
                    aria-label="Remove modifier group"
                    className="text-faint hover:text-crimson"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
                {group.options.map((option, optionIndex) => (
                  <div key={optionIndex} className="mt-1.5 flex items-center gap-1.5">
                    <Input
                      value={option.name}
                      onChange={(event) => {
                        const groups = [...draft.groups];
                        const options = [...group.options];
                        options[optionIndex] = { ...option, name: event.target.value };
                        groups[groupIndex] = { ...group, options };
                        setDraft({ ...draft, groups });
                      }}
                      placeholder="Oat milk"
                      className="h-7 flex-1 text-[12px]"
                    />
                    <Input
                      value={String(option.priceDelta)}
                      onChange={(event) => {
                        const groups = [...draft.groups];
                        const options = [...group.options];
                        options[optionIndex] = { ...option, priceDelta: Number(event.target.value) || 0 };
                        groups[groupIndex] = { ...group, options };
                        setDraft({ ...draft, groups });
                      }}
                      inputMode="decimal"
                      className="num h-7 w-16 text-[12px]"
                      aria-label="Extra rupees"
                    />
                  </div>
                ))}
                <button
                  onClick={() => {
                    const groups = [...draft.groups];
                    groups[groupIndex] = { ...group, options: [...group.options, { name: '', priceDelta: 0 }] };
                    setDraft({ ...draft, groups });
                  }}
                  className="mt-1.5 text-[11px] font-semibold text-amber-hover hover:text-amber-deep"
                >
                  + Add option
                </button>
              </div>
            ))}
          </div>

          <p className="flex items-center gap-1.5 text-[11px] text-faint">
            <UtensilsCrossed className="size-3" />
            Availability toggles are instant and hit the QR menu on the next guest refresh.
          </p>
        </div>
      </Drawer>
    </div>
  );
}
