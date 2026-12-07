import { useState, type ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { Button, Field, Input } from '../components/ui';

export function AuthLayout({
  children,
  footer,
}: {
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)]">
      {/* Espresso panel: the only place the product shows its work */}
      <aside className="relative hidden overflow-hidden bg-espresso px-12 py-10 lg:flex lg:flex-col">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-md border border-espresso-line bg-espresso-well">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" aria-hidden>
              <path d="M6 8h10v7a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V8Z" stroke="#E8A33D" strokeWidth="1.6" />
              <path d="M16 10h1.6a2.4 2.4 0 0 1 0 4.8H16" stroke="#E8A33D" strokeWidth="1.6" />
              <path d="M9 5.4c0-.8.9-1.2.9-2M12.4 5.4c0-.8.9-1.2.9-2" stroke="#8C7F72" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </span>
          <div>
            <p className="text-sm font-bold text-white">EasyCafe</p>
            <p className="text-[11px] text-espresso-ink">Cafe operations</p>
          </div>
        </div>

        <div className="mt-auto max-w-xl">
          <h1 className="text-[38px] font-bold leading-[1.08] tracking-[-0.03em] text-white">
            A guest scans the table card. The kitchen sees the ticket before the ice melts.
          </h1>

          <ol className="mt-7 space-y-3 text-[13px] text-espresso-ink">
            {[
              ['01', 'Guest scans the table QR and orders from their phone. No app, no login.'],
              ['02', 'The ticket lands on the kitchen display with a live prep clock.'],
              ['03', 'Stock decrements as the dish is accepted; the bill is GST-ready at the counter.'],
            ].map(([step, copy]) => (
              <li key={step} className="flex gap-3">
                <span className="num mt-0.5 text-[11px] font-bold text-amber">{step}</span>
                <span className="leading-5">{copy}</span>
              </li>
            ))}
          </ol>

          <div className="mt-8 rounded-lg border border-espresso-line bg-espresso-well/60 p-3.5">
            <p className="text-[11px] font-semibold text-espresso-ink">Order path</p>
            <div className="mt-2.5 flex items-stretch gap-1.5">
              {[
                ['Table QR', 'Menu opens'],
                ['Kitchen', 'SLA clock'],
                ['Counter', 'GST bill'],
              ].map(([title, detail], index) => (
                <div key={title} className="flex flex-1 items-stretch gap-1.5">
                  <div className="flex-1 rounded-md border border-espresso-line bg-espresso px-2.5 py-2">
                    <p className="text-[12px] font-semibold text-white">{title}</p>
                    <p className="mt-0.5 text-[11.5px] leading-4 text-espresso-ink">{detail}</p>
                  </div>
                  {index < 2 && <span className="self-center text-espresso-ink" aria-hidden>›</span>}
                </div>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-auto pt-8 text-[11.5px] leading-5 text-espresso-ink">
          Multi-tenant workspaces.
          <br />
          JWT staff access with per-table signed tokens.
        </p>
      </aside>

      <main className="flex min-h-screen flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-[380px]">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="flex size-9 items-center justify-center rounded-md bg-espresso">
              <svg viewBox="0 0 24 24" className="size-5" fill="none" aria-hidden>
                <path d="M6 8h10v7a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V8Z" stroke="#E8A33D" strokeWidth="1.6" />
                <path d="M16 10h1.6a2.4 2.4 0 0 1 0 4.8H16" stroke="#E8A33D" strokeWidth="1.6" />
              </svg>
            </span>
            <p className="text-sm font-bold text-ink">EasyCafe</p>
          </div>
          {children}
          {footer && <div className="mt-6 text-[13px] text-muted">{footer}</div>}
        </div>
      </main>
    </div>
  );
}

export function LoginPage() {
  const { login, user, ready } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('owner@easycafe.in');
  const [password, setPassword] = useState('EasyCafe@123');
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (ready && user) return <Navigate to="/overview" replace />;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password, remember);
      navigate('/overview', { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not sign in');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      footer={
        <>
          Opening a new cafe?{' '}
          <Link to="/register" className="font-semibold text-amber-hover hover:text-amber-deep">
            Create the workspace
          </Link>
        </>
      }
    >
      <div className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-muted">
        <ShieldCheck className="size-3 text-emerald" /> Staff sign in
      </div>
      <h2 className="mt-4 text-[26px] font-bold leading-tight tracking-[-0.03em] text-ink">
        Run the floor from one screen.
      </h2>
      <p className="mt-1.5 text-[13px] leading-5 text-muted">
        Kitchen display, counter POS and QR ordering share the same order state.
      </p>

      <form onSubmit={submit} className="mt-7 space-y-4">
        <Field label="Work email" htmlFor="email">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-3 size-4 text-faint" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="pl-9"
              placeholder="you@cafe.in"
            />
          </div>
        </Field>

        <Field label="Password" htmlFor="password">
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-3 size-4 text-faint" />
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="pl-9"
              placeholder="••••••••"
            />
          </div>
        </Field>

        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-soft">
          <input
            type="checkbox"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
            className="size-4 rounded border-line-strong accent-amber"
          />
          Keep me signed in on this device
        </label>

        {error && (
          <p role="alert" className="rounded-md border border-crimson/25 bg-crimson-tint px-3 py-2 text-[12px] font-normal text-crimson">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" loading={busy} className="w-full">
          Sign in
          <ArrowRight className="size-4" />
        </Button>
      </form>

      <div className="mt-6 rounded-lg border border-line bg-surface-sunk/60 px-3.5 py-3">
        <p className="text-[11.5px] font-semibold text-muted">Demo cafe</p>
        <p className="mt-1 text-[12px] leading-5 text-ink-soft">
          <span className="num">owner@easycafe.in</span> / EasyCafe@123
          <br />
          <span className="num">kitchen@easycafe.in</span> / EasyCafe@123 (kitchen role)
        </p>
      </div>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const { register, user, ready } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ ownerName: '', cafeName: '', email: '', password: '', city: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (ready && user) return <Navigate to="/overview" replace />;

  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await register({ ...form, city: form.city || undefined });
      navigate('/overview', { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create the workspace');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      footer={
        <>
          Already have a staff account?{' '}
          <Link to="/login" className="font-semibold text-amber-hover hover:text-amber-deep">
            Sign in
          </Link>
        </>
      }
    >
      <h2 className="text-[26px] font-bold leading-tight tracking-[-0.03em] text-ink">
        Create your cafe workspace.
      </h2>
      <p className="mt-1.5 text-[13px] leading-5 text-muted">
        We set up your owner account, four starter categories and six table QR cards.
      </p>

      <form onSubmit={submit} className="mt-6 space-y-3.5">
        <Field label="Your name" htmlFor="ownerName">
          <Input id="ownerName" required value={form.ownerName} onChange={update('ownerName')} placeholder="Majid Ullas" />
        </Field>
        <Field label="Cafe name" htmlFor="cafeName">
          <Input id="cafeName" required value={form.cafeName} onChange={update('cafeName')} placeholder="Bean Theory" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="City" htmlFor="city">
            <Input id="city" value={form.city} onChange={update('city')} placeholder="Bengaluru" />
          </Field>
          <Field label="Work email" htmlFor="email">
            <Input id="email" type="email" required value={form.email} onChange={update('email')} placeholder="you@cafe.in" />
          </Field>
        </div>
        <Field label="Password" hint="8+ characters, 1 number" htmlFor="password">
          <Input
            id="password"
            type="password"
            required
            minLength={8}
            value={form.password}
            onChange={update('password')}
            placeholder="••••••••"
          />
        </Field>

        {error && (
          <p role="alert" className="rounded-md border border-crimson/25 bg-crimson-tint px-3 py-2 text-[12px] font-normal text-crimson">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" loading={busy} className="w-full">
          Create workspace
          <ArrowRight className="size-4" />
        </Button>
      </form>
    </AuthLayout>
  );
}
