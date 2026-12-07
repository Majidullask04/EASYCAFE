import { useEffect, useState } from 'react';
import { CreditCard, Plus, Receipt, ShieldCheck, Store, Users, Volume2 } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useCreateStaff, useSaveSettings, useSettings, useStaff, useUpdateStaff } from '../lib/queries';
import { rupeesToPaise, money } from '../lib/format';
import type { CafeSettings, Role } from '../lib/types';
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  SectionHeader,
  Select,
  Skeleton,
  Tabs,
  Textarea,
  Toggle,
  useToast,
} from '../components/ui';

type TabKey = 'profile' | 'tax' | 'staff' | 'payments' | 'printer';

const TABS: { value: TabKey; label: string; icon: typeof Store }[] = [
  { value: 'profile', label: 'Cafe profile', icon: Store },
  { value: 'tax', label: 'Tax & billing', icon: Receipt },
  { value: 'staff', label: 'Staff & roles', icon: Users },
  { value: 'payments', label: 'Payments', icon: CreditCard },
  { value: 'printer', label: 'KOT & audio', icon: Volume2 },
];

export function SettingsPage() {
  const { user, reload } = useAuth();
  const { data, isLoading } = useSettings();
  const { data: staff } = useStaff();
  const save = useSaveSettings();
  const createStaff = useCreateStaff();
  const updateStaff = useUpdateStaff();
  const { push } = useToast();

  const [tab, setTab] = useState<TabKey>('profile');
  const [form, setForm] = useState<Partial<CafeSettings>>({});
  const [adding, setAdding] = useState(false);
  const [newStaff, setNewStaff] = useState({ name: '', email: '', password: '', role: 'CASHIER' as Role });

  useEffect(() => {
    if (data?.settings) setForm(data.settings);
  }, [data?.settings]);

  const update = <K extends keyof CafeSettings>(key: K, value: CafeSettings[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const commit = () => {
    const payload: Partial<CafeSettings> = {
      cafeName: form.cafeName,
      legalName: form.legalName ?? undefined,
      gstin: form.gstin ?? undefined,
      fssai: form.fssai ?? undefined,
      address: form.address ?? undefined,
      city: form.city ?? undefined,
      phone: form.phone ?? undefined,
      invoicePrefix: form.invoicePrefix,
      cgstRate: Number(form.cgstRate),
      sgstRate: Number(form.sgstRate),
      serviceFee: Number(form.serviceFee),
      feeModel: form.feeModel,
      kotHeader: form.kotHeader,
      kotFooter: form.kotFooter,
      openTime: form.openTime,
      closeTime: form.closeTime,
      soundEnabled: form.soundEnabled,
      razorpayKeyId: form.razorpayKeyId ?? undefined,
    };
    save.mutate(payload, {
      onSuccess: () => {
        push({ title: 'Settings saved', description: 'New prices and tax rules apply to the next order.', tone: 'success' });
        void reload();
      },
      onError: (cause) => push({ title: 'Could not save', description: cause.message, tone: 'error' }),
    });
  };

  const addStaff = () => {
    createStaff.mutate(newStaff, {
      onSuccess: () => {
        push({ title: 'Staff account created', description: `${newStaff.email} can sign in now.`, tone: 'success' });
        setAdding(false);
        setNewStaff({ name: '', email: '', password: '', role: 'CASHIER' });
      },
      onError: (cause) => push({ title: 'Could not create staff', description: cause.message, tone: 'error' }),
    });
  };

  if (isLoading || !data) return <Skeleton className="h-96" />;

  const serviceFeeRupees = (form.serviceFee ?? 0) / 100;

  return (
    <div className="space-y-4">
      <Tabs value={tab} onChange={setTab} options={TABS} />

      {tab === 'profile' && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <Card>
            <SectionHeader title="Cafe identity" description="Printed on KOT slips, GST bills and table tents" />
            <div className="grid gap-3.5 px-5 py-4 sm:grid-cols-2">
              <Field label="Display name">
                <Input value={form.cafeName ?? ''} onChange={(event) => update('cafeName', event.target.value)} />
              </Field>
              <Field label="Legal entity">
                <Input value={form.legalName ?? ''} onChange={(event) => update('legalName', event.target.value)} />
              </Field>
              <Field label="Address" className="sm:col-span-2">
                <Input value={form.address ?? ''} onChange={(event) => update('address', event.target.value)} />
              </Field>
              <Field label="City">
                <Input value={form.city ?? ''} onChange={(event) => update('city', event.target.value)} />
              </Field>
              <Field label="Phone">
                <Input value={form.phone ?? ''} onChange={(event) => update('phone', event.target.value)} className="num" />
              </Field>
              <Field label="GSTIN">
                <Input value={form.gstin ?? ''} onChange={(event) => update('gstin', event.target.value.toUpperCase())} className="num" />
              </Field>
              <Field label="FSSAI licence">
                <Input value={form.fssai ?? ''} onChange={(event) => update('fssai', event.target.value)} className="num" />
              </Field>
              <Field label="Opens">
                <Input type="time" value={form.openTime ?? '08:00'} onChange={(event) => update('openTime', event.target.value)} className="num" />
              </Field>
              <Field label="Closes">
                <Input type="time" value={form.closeTime ?? '23:00'} onChange={(event) => update('closeTime', event.target.value)} className="num" />
              </Field>
            </div>
            <div className="flex justify-end border-t border-line px-5 py-3">
              <Button onClick={commit} loading={save.isPending}>
                Save profile
              </Button>
            </div>
          </Card>

          <Card className="p-4">
            <p className="text-[11.5px] font-semibold text-muted">Workspace</p>
            <dl className="mt-2.5 space-y-2 text-[13px]">
              <div className="flex justify-between">
                <dt className="text-ink-soft">Tenant slug</dt>
                <dd className="num font-semibold text-ink">{data.tenant.slug}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-soft">Signed in as</dt>
                <dd className="font-semibold text-ink">{user?.role}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-soft">Staff accounts</dt>
                <dd className="num font-semibold text-ink">{staff?.length ?? 0}</dd>
              </div>
            </dl>
            <p className="mt-3 rounded-md border border-emerald/20 bg-emerald-tint px-2.5 py-2 text-[11.5px] leading-4 text-emerald">
              <ShieldCheck className="mr-1 inline size-3" />
              Every request is scoped by the JWT tenant. A client cannot switch cafes with a header.
            </p>
          </Card>
        </div>
      )}

      {tab === 'tax' && (
        <Card>
          <SectionHeader title="Tax & service fee" description="Applied server-side to every new order, client totals are ignored" />
          <div className="grid gap-3.5 px-5 py-4 sm:grid-cols-2 xl:grid-cols-4">
            <Field label="CGST (basis points)" hint="250 = 2.5%">
              <Input type="number" value={form.cgstRate ?? 250} onChange={(event) => update('cgstRate', Number(event.target.value))} className="num" />
            </Field>
            <Field label="SGST (basis points)" hint="250 = 2.5%">
              <Input type="number" value={form.sgstRate ?? 250} onChange={(event) => update('sgstRate', Number(event.target.value))} className="num" />
            </Field>
            <Field label="Service fee (₹)">
              <Input
                type="number"
                value={serviceFeeRupees}
                onChange={(event) => update('serviceFee', rupeesToPaise(event.target.value))}
                className="num"
              />
            </Field>
            <Field label="Invoice prefix">
              <Input value={form.invoicePrefix ?? 'EC'} onChange={(event) => update('invoicePrefix', event.target.value.toUpperCase())} className="num" />
            </Field>
            <Field label="Fee model" className="sm:col-span-2">
              <Select value={form.feeModel ?? 'CUSTOMER_FACED'} onChange={(event) => update('feeModel', event.target.value as CafeSettings['feeModel'])}>
                <option value="CUSTOMER_FACED">Guest pays the service fee</option>
                <option value="CAFE_FACED">Cafe absorbs the service fee</option>
              </Select>
            </Field>
            <div className="rounded-md border border-line bg-surface-sunk px-3 py-2 text-[12px] text-ink-soft sm:col-span-2">
              A ₹500 dish is billed at{' '}
              <span className="num font-semibold text-ink">
                {money(50000 + Math.round((50000 * (Number(form.cgstRate ?? 250) + Number(form.sgstRate ?? 250))) / 10000) + (form.feeModel === 'CUSTOMER_FACED' ? Number(form.serviceFee ?? 0) : 0))}
              </span>{' '}
              including tax and fee.
            </div>
          </div>
          <div className="flex justify-end border-t border-line px-5 py-3">
            <Button onClick={commit} loading={save.isPending}>
              Save tax rules
            </Button>
          </div>
        </Card>
      )}

      {tab === 'staff' && (
        <Card className="overflow-hidden">
          <SectionHeader
            title="Staff & roles"
            description="Owner and manager can edit the catalogue; kitchen can move tickets"
            action={
              <Button size="sm" variant="secondary" onClick={() => setAdding(true)} icon={<Plus className="size-3.5" />}>
                Add staff
              </Button>
            }
          />
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left">
              <thead>
                <tr className="border-y border-line bg-surface-sunk/60 text-[11.5px] font-semibold text-muted">
                  <th className="px-4 py-2">Name</th>
                  <th className="px-3 py-2">Email</th>
                  <th className="px-3 py-2">Role</th>
                  <th className="px-4 py-2 text-right">Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {(staff ?? []).map((member) => (
                  <tr key={member.id}>
                    <td className="px-4 py-2.5 text-[13px] font-semibold text-ink">{member.name}</td>
                    <td className="num px-3 py-2.5 text-[12px] text-muted">{member.email}</td>
                    <td className="px-3 py-2.5">
                      <Select
                        value={member.role}
                        className="h-8 w-32 text-[12px]"
                        onChange={(event) =>
                          updateStaff.mutate({ id: member.id, input: { role: event.target.value } })
                        }
                      >
                        {(['OWNER', 'MANAGER', 'CASHIER', 'KITCHEN'] as Role[]).map((role) => (
                          <option key={role} value={role}>
                            {role}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Toggle
                        checked={member.isActive}
                        label={`Active status for ${member.name}`}
                        onChange={(value) => updateStaff.mutate({ id: member.id, input: { isActive: value } })}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'payments' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card>
            <SectionHeader title="Razorpay" description="Online UPI and card capture for QR orders" />
            <div className="space-y-3.5 px-5 py-4">
              <div className="flex items-center gap-2">
                <Badge tone={data.razorpayConfigured ? 'emerald' : 'amber'}>
                  {data.razorpayConfigured ? 'Keys configured' : 'Sandbox mode'}
                </Badge>
                <span className="text-[12px] text-muted">
                  {data.razorpayConfigured ? 'Live capture enabled' : 'Orders settle without charging'}
                </span>
              </div>
              <Field label="Key ID" hint="Stored server-side in env">
                <Input
                  value={form.razorpayKeyId ?? ''}
                  onChange={(event) => update('razorpayKeyId', event.target.value)}
                  placeholder="rzp_test_xxxxxxxx"
                  className="num"
                />
              </Field>
              <p className="rounded-md border border-line bg-surface-sunk px-3 py-2 text-[11.5px] leading-4 text-ink-soft">
                The webhook verifies the HMAC-SHA256 signature against the raw body before any order is marked paid.
              </p>
            </div>
          </Card>
          <Card>
            <SectionHeader title="Counter methods" description="Recorded against each ticket" />
            <ul className="space-y-2 px-5 py-4 text-[13px] text-ink-soft">
              <li className="flex items-center justify-between border-b border-line pb-2">
                <span>Cash</span> <Badge tone="emerald">Enabled</Badge>
              </li>
              <li className="flex items-center justify-between border-b border-line pb-2">
                <span>UPI (static QR at counter)</span> <Badge tone="emerald">Enabled</Badge>
              </li>
              <li className="flex items-center justify-between">
                <span>Card terminal</span> <Badge tone="emerald">Enabled</Badge>
              </li>
            </ul>
          </Card>
        </div>
      )}

      {tab === 'printer' && (
        <Card>
          <SectionHeader title="KOT printer & audio" description="80 mm thermal layout and kitchen chime" />
          <div className="grid gap-3.5 px-5 py-4">
            <Field label="KOT header">
              <Input value={form.kotHeader ?? ''} onChange={(event) => update('kotHeader', event.target.value)} />
            </Field>
            <Field label="KOT footer">
              <Textarea value={form.kotFooter ?? ''} onChange={(event) => update('kotFooter', event.target.value)} />
            </Field>
            <label className="flex items-center justify-between rounded-md border border-line bg-surface-sunk px-3 py-2.5">
              <span>
                <span className="block text-[13px] font-semibold text-ink">New-order chime</span>
                <span className="block text-[11.5px] text-muted">Two-tone bell on the kitchen display</span>
              </span>
              <Toggle checked={form.soundEnabled ?? true} label="Kitchen chime" onChange={(value) => update('soundEnabled', value)} />
            </label>
          </div>
          <div className="flex justify-end border-t border-line px-5 py-3">
            <Button onClick={commit} loading={save.isPending}>
              Save printer settings
            </Button>
          </div>
        </Card>
      )}

      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="Add a staff account"
        description="They sign in with this email and password."
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button onClick={addStaff} loading={createStaff.isPending}>
              Create account
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Name">
            <Input value={newStaff.name} onChange={(event) => setNewStaff({ ...newStaff, name: event.target.value })} />
          </Field>
          <Field label="Email">
            <Input type="email" value={newStaff.email} onChange={(event) => setNewStaff({ ...newStaff, email: event.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Temporary password" hint="8+ chars">
              <Input type="text" value={newStaff.password} onChange={(event) => setNewStaff({ ...newStaff, password: event.target.value })} />
            </Field>
            <Field label="Role">
              <Select value={newStaff.role} onChange={(event) => setNewStaff({ ...newStaff, role: event.target.value as Role })}>
                <option value="MANAGER">Manager</option>
                <option value="CASHIER">Cashier</option>
                <option value="KITCHEN">Kitchen</option>
              </Select>
            </Field>
          </div>
        </div>
      </Modal>
    </div>
  );
}
