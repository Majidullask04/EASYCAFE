import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChefHat,
  Command,
  CreditCard,
  LayoutGrid,
  LogOut,
  Menu as MenuIcon,
  Package,
  QrCode,
  Receipt,
  Search,
  Settings,
  Users,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { useMenu, useOrders } from '../../lib/queries';
import { sound } from '../../lib/sound';
import { cn, IconButton } from '../ui';

const PAGES = [
  { to: '/overview', label: 'Overview', icon: LayoutGrid, roles: ['OWNER', 'MANAGER', 'CASHIER', 'KITCHEN'] },
  { to: '/orders', label: 'Live orders', icon: Receipt, roles: ['OWNER', 'MANAGER', 'CASHIER', 'KITCHEN'] },
  { to: '/pos', label: 'Counter POS', icon: CreditCard, roles: ['OWNER', 'MANAGER', 'CASHIER'] },
  { to: '/menu', label: 'Menu', icon: UtensilsCrossed, roles: ['OWNER', 'MANAGER', 'CASHIER', 'KITCHEN'] },
  { to: '/tables', label: 'Tables & QR', icon: QrCode, roles: ['OWNER', 'MANAGER', 'CASHIER'] },
  { to: '/inventory', label: 'Inventory', icon: Package, roles: ['OWNER', 'MANAGER', 'KITCHEN', 'CASHIER'] },
  { to: '/customers', label: 'Customers', icon: Users, roles: ['OWNER', 'MANAGER', 'CASHIER'] },
  { to: '/settings', label: 'Settings', icon: Settings, roles: ['OWNER', 'MANAGER'] },
] as const;

const TITLES: Record<string, { title: string; subtitle: string }> = {
  '/overview': { title: 'Service overview', subtitle: 'What is happening on the floor right now' },
  '/orders': { title: 'Kitchen display', subtitle: 'Live tickets across QR, counter and takeaway' },
  '/pos': { title: 'Counter POS', subtitle: 'Ring up walk-ins and takeaway in seconds' },
  '/menu': { title: 'Menu catalogue', subtitle: 'Dishes, modifiers and instant 86’ing' },
  '/tables': { title: 'Tables & QR', subtitle: 'Floor plan and printable table stands' },
  '/inventory': { title: 'Inventory', subtitle: 'Par levels, restocks and wastage' },
  '/customers': { title: 'Customers', subtitle: 'Visit history, spend and loyalty' },
  '/settings': { title: 'Settings', subtitle: 'Cafe profile, tax, staff and payments' },
};

function BrandMark() {
  return (
    <span className="flex size-9 items-center justify-center rounded-md border border-espresso-line bg-espresso-well">
      <svg viewBox="0 0 24 24" className="size-5" fill="none" aria-hidden>
        <path d="M6 8h10v7a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V8Z" stroke="#E8A33D" strokeWidth="1.6" />
        <path d="M16 10h1.6a2.4 2.4 0 0 1 0 4.8H16" stroke="#E8A33D" strokeWidth="1.6" />
        <path d="M9 5.4c0-.8.9-1.2.9-2M12.4 5.4c0-.8.9-1.2.9-2" stroke="#8C7F72" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </span>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, tenant, settings, logout } = useAuth();
  const { data: orders } = useOrders();
  const [muted, setMuted] = useState(() => sound.isMuted());

  const liveCount = useMemo(
    () => (orders ?? []).filter((order) => ['PENDING', 'ACCEPTED', 'PREPARING'].includes(order.status)).length,
    [orders],
  );

  const groups = [
    { label: 'Service', items: PAGES.slice(0, 4) },
    { label: 'Catalogue & floor', items: PAGES.slice(4, 7) },
    { label: 'Cafe', items: PAGES.slice(7) },
  ];

  const locationLabel = settings?.city
    ? settings.address
      ? `${settings.address.split(',').slice(-1)[0].trim()} · ${settings.city}`
      : settings.city
    : tenant?.slug ?? 'Cafe workspace';

  return (
    <div className="flex h-full flex-col bg-espresso">
      <div className="flex items-center gap-2.5 border-b border-espresso-line px-4 py-4">
        <BrandMark />
        <div className="min-w-0">
          <p className="truncate text-[13px] font-bold text-white">{tenant?.name ?? 'EasyCafe'}</p>
          <p className="truncate text-[11.5px] text-espresso-ink">{locationLabel}</p>
        </div>
      </div>

      <nav className="scrollbar-thin flex-1 overflow-y-auto px-2.5 py-3">
        {groups.map((group) => {
          const visible = group.items.filter((item) => user && (item.roles as readonly string[]).includes(user.role));
          if (!visible.length) return null;
          return (
            <div key={group.label} className="mb-4">
              <p className="mb-1.5 px-2.5 text-[11.5px] font-semibold text-espresso-ink">
                {group.label}
              </p>
              <ul className="space-y-0.5">
                {visible.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        cn(
                          'group flex items-center gap-2.5 rounded-md border px-2.5 py-2 text-[13px] font-semibold transition-colors',
                          isActive
                            ? 'border-espresso-line bg-espresso-well text-white'
                            : 'border-transparent text-espresso-ink hover:bg-espresso-well/60 hover:text-white',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <item.icon className={cn('size-4', isActive ? 'text-amber' : 'text-espresso-ink group-hover:text-espresso-ink')} strokeWidth={1.75} />
                          <span className="flex-1">{item.label}</span>
                          {item.to === '/orders' && liveCount > 0 && (
                            <span className="num rounded bg-amber/15 px-1.5 py-0.5 text-[10px] font-bold text-amber">
                              {liveCount}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-espresso-line p-2.5">
        <div className="flex items-center gap-2.5 rounded-md px-2 py-2">
          <span className="flex size-8 items-center justify-center rounded-full bg-espresso-well text-[11px] font-bold text-amber ring-1 ring-espresso-line">
            {user?.name?.slice(0, 2).toUpperCase() ?? 'EC'}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] font-semibold text-white">{user?.name}</p>
            <p className="truncate text-[11px] text-espresso-ink">{user?.role}</p>
          </div>
          <button
            type="button"
            aria-label={muted ? 'Unmute kitchen chime' : 'Mute kitchen chime'}
            title={muted ? 'Unmute kitchen chime' : 'Mute kitchen chime'}
            onClick={() => {
              const next = !muted;
              setMuted(next);
              sound.setMuted(next);
            }}
            className="flex size-10 items-center justify-center rounded text-espresso-ink transition-colors hover:bg-espresso-well hover:text-white"
          >
            {muted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
          </button>
          <button
            type="button"
            aria-label="Sign out"
            title="Sign out"
            onClick={() => void logout()}
            className="flex size-10 items-center justify-center rounded text-espresso-ink transition-colors hover:bg-espresso-well hover:text-white"
          >
            <LogOut className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data: menu } = useMenu();
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const results = useMemo(() => {
    const pages = PAGES.map((page) => ({
      id: page.to,
      label: page.label,
      hint: 'Go to page',
      icon: page.icon,
      run: () => navigate(page.to),
    }));
    const dishes = (menu?.items ?? []).map((item) => ({
      id: item.id,
      label: item.name,
      hint: item.isAvailable ? 'Add at counter' : 'Sold out',
      icon: UtensilsCrossed,
      run: () => navigate(`/pos?add=${item.id}`),
    }));

    const all = [...pages, ...dishes];
    if (!query.trim()) return all.slice(0, 8);
    const needle = query.toLowerCase();
    return all.filter((entry) => entry.label.toLowerCase().includes(needle)).slice(0, 9);
  }, [menu, navigate, query]);

  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Quick search">
      <button aria-label="Close search" tabIndex={-1} onClick={onClose} className="absolute inset-0 cursor-default bg-espresso/40 backdrop-blur-[1px]" />
      <div className="relative w-full max-w-lg overflow-hidden rounded-xl border border-line bg-surface shadow-lift">
        <div className="flex items-center gap-2 border-b border-line px-3.5">
          <Search className="size-4 text-muted" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search dishes, tables or pages…"
            className="h-11 flex-1 bg-transparent text-sm outline-none placeholder:text-faint"
          />
          <kbd className="rounded border border-line bg-surface-sunk px-1.5 py-0.5 text-[10px] font-semibold text-muted">ESC</kbd>
        </div>
        <ul className="max-h-72 overflow-y-auto p-1.5">
          {results.length === 0 && <li className="px-3 py-6 text-center text-[13px] text-muted">No matches for “{query}”</li>}
          {results.map((result) => (
            <li key={result.id}>
              <button
                onClick={() => {
                  result.run();
                  onClose();
                }}
                className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-surface-sunk"
              >
                <result.icon className="size-4 text-muted" strokeWidth={1.75} />
                <span className="flex-1 text-[13px] font-semibold text-ink">{result.label}</span>
                <span className="text-[11px] text-faint">{result.hint}</span>
                <ArrowRight className="size-3.5 text-faint" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function AppShell() {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const meta = TITLES[location.pathname] ?? TITLES['/overview'];

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((current) => !current);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[236px] border-r border-espresso-line lg:block">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button aria-label="Close navigation" onClick={() => setMobileOpen(false)} className="absolute inset-0 bg-espresso/45" />
          <div className="relative h-full w-[264px] border-r border-espresso-line">
            <button
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
              className="absolute right-2 top-2 z-10 flex size-9 items-center justify-center rounded text-espresso-ink hover:bg-espresso-well hover:text-white"
            >
              <X className="size-4" />
            </button>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      <div className="lg:pl-[236px]">
        <header className="sticky top-0 z-20 border-b border-line bg-canvas/95 backdrop-blur supports-[backdrop-filter]:bg-canvas/80">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="flex size-10 items-center justify-center rounded-md border border-line bg-surface text-ink-soft lg:hidden"
            >
              <MenuIcon className="size-4" />
            </button>

            <div className="min-w-0 flex-1">
              <h1 className="truncate text-[17px] font-bold leading-tight text-ink">{meta.title}</h1>
              <p className="hidden truncate text-[12px] text-muted sm:block">{meta.subtitle}</p>
            </div>

            <button
              onClick={() => setPaletteOpen(true)}
              className="hidden h-10 items-center gap-2 rounded-md border border-line bg-surface px-2.5 text-[12px] text-muted transition-colors hover:border-line-strong hover:text-ink md:flex"
            >
              <Search className="size-3.5" />
              <span>Search</span>
              <span className="ml-6 flex items-center gap-0.5 rounded border border-line bg-surface-sunk px-1 py-0.5 text-[10px] font-semibold">
                <Command className="size-2.5" />K
              </span>
            </button>

            <Link
              to="/pos"
              className="inline-flex h-10 items-center gap-1.5 rounded-md bg-amber-hover px-3 text-[13px] font-bold text-white transition-colors hover:bg-amber-deep"
            >
              <ChefHat className="size-4" strokeWidth={1.9} />
              <span className="hidden sm:inline">New order</span>
              <span className="sm:hidden">POS</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 sm:py-6">
          <Outlet />
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
