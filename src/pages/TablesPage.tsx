import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Armchair,
  Check,
  Copy,
  Download,
  Link2,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Users,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useCreateTable, useRotateTable, useTableStatus, useTables } from '../lib/queries';
import { money } from '../lib/format';
import type { CafeTable } from '../lib/types';
import {
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  Field,
  IconButton,
  Input,
  Select,
  Skeleton,
  Tabs,
  useToast,
} from '../components/ui';
import { Figure } from '../components/HairlineFigure';

const statusTone = {
  AVAILABLE: 'neutral',
  OCCUPIED: 'amber',
  BILL_REQUESTED: 'cobalt',
} as const;

const statusLabel = {
  AVAILABLE: 'Available',
  OCCUPIED: 'Seated',
  BILL_REQUESTED: 'Bill asked',
} as const;

export function TablesPage() {
  const { tenant, settings, can } = useAuth();
  const { push } = useToast();
  const { data, isLoading } = useTables();
  const createTable = useCreateTable();
  const rotate = useRotateTable();
  const setStatus = useTableStatus();

  const [zone, setZone] = useState('all');
  const [selected, setSelected] = useState<CafeTable | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ name: '', zone: 'Main', seats: '4' });
  const [copied, setCopied] = useState(false);

  const tables = data ?? [];
  const zones = useMemo(() => ['all', ...new Set(tables.map((table) => table.zone))], [tables]);
  const filtered = zone === 'all' ? tables : tables.filter((table) => table.zone === zone);

  const link = useMemo(() => {
    if (!selected || !tenant) return '';
    return `${window.location.origin}/t/${tenant.slug}/${selected.token}`;
  }, [selected, tenant]);

  useEffect(() => {
    if (!link) {
      setQr(null);
      return;
    }
    void QRCode.toDataURL(link, {
      width: 640,
      margin: 1,
      color: { dark: '#14120f', light: '#ffffff' },
      errorCorrectionLevel: 'M',
    }).then(setQr);
  }, [link]);

  useEffect(() => {
    if (!selected) return;
    const fresh = tables.find((table) => table.id === selected.id);
    if (fresh && fresh.token !== selected.token) setSelected(fresh);
  }, [tables, selected]);

  const download = () => {
    if (!qr || !selected) return;
    const anchor = document.createElement('a');
    anchor.href = qr;
    anchor.download = `${tenant?.slug ?? 'easycafe'}-${selected.name}-qr.png`;
    anchor.click();
  };

  const copy = async () => {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const printTent = () => {
    if (!qr || !selected) return;
    const cafe = settings?.cafeName ?? tenant?.name ?? 'EasyCafe';
    const win = window.open('', '_blank', 'width=420,height=640');
    if (!win) {
      push({ title: 'Allow pop-ups to print the tent', tone: 'error' });
      return;
    }
    win.document.write(`<!doctype html><html><head><title>${cafe} · Table ${selected.name}</title>
      <style>
        @page { size: A6 portrait; margin: 0; }
        body { margin:0; font-family: 'JetBrains Mono', ui-monospace, monospace; color:#14120f; background:#fff; }
        .tent { width:105mm; height:148mm; padding:12mm 10mm; box-sizing:border-box; display:flex; flex-direction:column; align-items:center; justify-content:space-between; text-align:center; }
        .cafe { font-size:13px; letter-spacing:0.18em; text-transform:uppercase; font-weight:700; }
        .rule { width:100%; border-top:1px solid #d5cec3; margin:6mm 0; }
        .table { font-size:38px; font-weight:700; letter-spacing:-0.03em; }
        .hint { font-size:9px; letter-spacing:0.1em; text-transform:uppercase; color:#6b635b; }
        img { width:66mm; height:66mm; }
        .foot { font-size:8.5px; color:#6b635b; line-height:1.5; }
      </style></head><body>
      <div class="tent">
        <div>
          <div class="cafe">${cafe}</div>
          <div class="rule"></div>
          <div class="hint">Scan to order</div>
          <div class="table">${selected.name}</div>
        </div>
        <img src="${qr}" alt="QR for table ${selected.name}" />
        <div>
          <div class="hint">No app · pay at the counter</div>
          <div class="foot">${settings?.address ?? ''}${settings?.city ? ` · ${settings.city}` : ''}<br/>${settings?.phone ?? ''}</div>
        </div>
      </div>
      <script>window.onload = () => { window.print(); };</script>
      </body></html>`);
    win.document.close();
  };

  const addTable = () => {
    if (!draft.name.trim()) return;
    createTable.mutate(
      { name: draft.name.trim().toUpperCase(), zone: draft.zone, seats: Number(draft.seats) || 4 },
      {
        onSuccess: (table) => {
          push({ title: `Table ${table.name} added`, description: 'A signed QR token was generated.', tone: 'success' });
          setAdding(false);
          setDraft({ name: '', zone: 'Main', seats: '4' });
          setSelected(table);
        },
        onError: (cause) => push({ title: 'Could not add table', description: cause.message, tone: 'error' }),
      },
    );
  };

  const rotateToken = () => {
    if (!selected) return;
    rotate.mutate(selected.id, {
      onSuccess: (table) => {
        setSelected(table);
        push({
          title: 'QR rotated',
          description: `Old printed cards for ${table.name} no longer work.`,
          tone: 'success',
        });
      },
    });
  };

  if (isLoading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {[0, 1, 2, 3, 4, 5].map((key) => (
          <Skeleton key={key} className="h-32" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={zone} onChange={setZone} options={zones.map((entry) => ({ value: entry, label: entry === 'all' ? 'All zones' : entry }))} />
        <div className="ml-auto flex items-center gap-2">
          <Badge tone="neutral">
            <Users className="size-3" />
            {tables.filter((table) => table.status !== 'AVAILABLE').length} seated of {tables.length}
          </Badge>
          {can('OWNER', 'MANAGER') && (
            <Button size="sm" variant="secondary" onClick={() => setAdding(true)} icon={<Plus className="size-3.5" />}>
              Add table
            </Button>
          )}
        </div>
      </div>

      {tables.length === 0 ? (
        <Card>
          <EmptyState
            title="No tables yet"
            description="Add your first table to generate a signed QR card that guests can scan from their seat."
            figure={<Figure name="stock" surface="var(--color-surface)" intensity={0.4} />}
            action={<Button onClick={() => setAdding(true)} icon={<Plus className="size-4" />}>Add a table</Button>}
          />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((table) => (
            <Card key={table.id} className="flex flex-col p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="num text-[22px] font-bold leading-none text-ink">{table.name}</p>
                  <p className="mt-1 flex items-center gap-1 text-[11px] text-muted">
                    <Armchair className="size-3" /> {table.seats} seats · {table.zone}
                  </p>
                </div>
                <Badge tone={statusTone[table.status]}>{statusLabel[table.status]}</Badge>
              </div>

              <div className="mt-3 rounded-md border border-line bg-surface-sunk/60 px-2.5 py-2">
                {table.activeOrder ? (
                  <>
                    <p className="num text-[11px] font-bold text-ink">{table.activeOrder.code}</p>
                    <p className="num text-[12px] text-muted">{money(table.activeOrder.total)} live bill</p>
                  </>
                ) : (
                  <p className="text-[11px] text-muted">No open bill</p>
                )}
              </div>

              <div className="mt-3 flex items-center gap-1.5">
                <Button size="sm" variant="secondary" onClick={() => setSelected(table)} className="flex-1" icon={<QrCode className="size-3.5" />}>
                  QR card
                </Button>
                {table.status === 'AVAILABLE' ? (
                  <IconButton
                    label={`Seat ${table.name}`}
                    className="size-8"
                    onClick={() => setStatus.mutate({ id: table.id, status: 'OCCUPIED' })}
                  >
                    <Check className="size-3.5" />
                  </IconButton>
                ) : (
                  <IconButton
                    label={`Clear ${table.name}`}
                    className="size-8"
                    onClick={() => setStatus.mutate({ id: table.id, status: 'AVAILABLE' })}
                  >
                    <RefreshCw className="size-3.5" />
                  </IconButton>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Table ${selected.name}` : 'Table'}
        description={selected ? `${selected.zone} · ${selected.seats} seats · signed token` : undefined}
        width="max-w-[440px]"
        footer={
          <>
            <Button variant="secondary" onClick={download} icon={<Download className="size-3.5" />} disabled={!qr}>
              PNG
            </Button>
            <Button onClick={printTent} icon={<Printer className="size-3.5" />} disabled={!qr}>
              Print tent
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-line bg-surface p-3">
            <div className="flex items-center justify-between">
              <p className="text-[11.5px] font-semibold text-muted">Guest link</p>
              <button onClick={copy} className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-hover hover:text-amber-deep">
                {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="mt-1.5 break-all font-mono text-[10.5px] leading-4 text-ink-soft">{link}</p>
          </div>

          <div className="flex flex-col items-center rounded-lg border border-line bg-surface p-4">
            {qr ? (
              <img src={qr} alt={`QR code for table ${selected?.name}`} className="size-52" />
            ) : (
              <Skeleton className="size-52" />
            )}
            <p className="mt-2 text-center text-[11px] leading-4 text-muted">
              Print at 66 mm. The token is unguessable and can be rotated if a card is lost.
            </p>
          </div>

          <div className="flex items-center justify-between rounded-md border border-line bg-surface-sunk px-3 py-2.5">
            <div>
              <p className="text-[12px] font-semibold text-ink">Rotate QR token</p>
              <p className="text-[11px] text-muted">Invalidates every printed card for this table.</p>
            </div>
            <Button variant="secondary" size="sm" onClick={rotateToken} loading={rotate.isPending} icon={<Link2 className="size-3.5" />}>
              Rotate
            </Button>
          </div>

          <div className="flex items-center justify-between rounded-md border border-line px-3 py-2.5">
            <p className="text-[12px] font-semibold text-ink">Mark bill requested</p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => selected && setStatus.mutate({ id: selected.id, status: 'BILL_REQUESTED' })}
            >
              Bill asked
            </Button>
          </div>
        </div>
      </Drawer>

      <Drawer
        open={adding}
        onClose={() => setAdding(false)}
        title="Add a table"
        description="Each table gets its own signed QR token on creation."
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button onClick={addTable} loading={createTable.isPending}>
              Add table
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <Field label="Table name" hint="Printed on the stand">
            <Input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="T09" className="num" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Zone">
              <Select value={draft.zone} onChange={(event) => setDraft({ ...draft, zone: event.target.value })}>
                <option>Main</option>
                <option>Window</option>
                <option>Terrace</option>
                <option>Private</option>
              </Select>
            </Field>
            <Field label="Seats">
              <Input value={draft.seats} onChange={(event) => setDraft({ ...draft, seats: event.target.value })} inputMode="numeric" className="num" />
            </Field>
          </div>
        </div>
      </Drawer>
    </div>
  );
}
