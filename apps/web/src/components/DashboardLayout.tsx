import type { SessionUser } from '@ciberlab/contracts';
import {
  Activity,
  Bell,
  ChevronRight,
  Cpu,
  History,
  LayoutDashboard,
  LogOut,
  Map,
  Settings2,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LabMark } from '@/components/LabMark';
import { LiveDot } from '@/components/StatusBadge';
import { cn } from '@/lib/cn';
import { formatRelative, roleLabel } from '@/lib/format';
import { useLogout, useSummary } from '@/lib/queries';

const PAGE_TITLES: Record<string, string> = {
  '/': 'Resumen operativo',
  '/plano': 'Plano vivo',
  '/historico': 'Histórico de variables',
  '/alertas': 'Centro de alertas',
  '/admin': 'Administración',
};

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
  adminOnly?: boolean;
  badge?: number;
}

export function DashboardLayout({ user, children }: { user: SessionUser; children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const logout = useLogout();
  const summary = useSummary();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const activeAlerts = summary.data?.activeAlerts ?? 0;
  const navItems: NavItem[] = [
    { to: '/', label: 'Resumen', icon: LayoutDashboard, end: true },
    { to: '/plano', label: 'Plano vivo', icon: Map },
    { to: '/historico', label: 'Histórico', icon: History },
    { to: '/alertas', label: 'Alertas', icon: Bell, badge: activeAlerts },
    { to: '/admin', label: 'Administración', icon: Settings2, adminOnly: true },
  ];
  const visibleItems = navItems.filter((item) => !item.adminOnly || user.role === 'ADMIN');
  const title = PAGE_TITLES[location.pathname] ?? 'CiberLab Vital';
  const initials = user.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  const handleLogout = async () => {
    await logout.mutateAsync();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[272px] flex-col border-r border-white/[0.06] bg-ink-950/95 lg:flex">
        <div className="flex items-center gap-3 px-5 py-5">
          <LabMark className="h-11 w-11" />
          <div>
            <p className="text-sm font-semibold tracking-tight text-white">CiberLab Vital</p>
            <p className="label mt-0.5 text-[10px] text-accent/70">Monitoreo del laboratorio</p>
          </div>
        </div>

        <div className="mx-4 mb-4 flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
          <span className="flex items-center gap-2 text-[11px] text-slate-400">
            <Cpu className="h-3.5 w-3.5 text-accent" />
            LAB-01 · ULSA
          </span>
          <span className="rounded-md border border-mint/20 bg-mint/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-mint">
            SIM
          </span>
        </div>

        <nav className="flex-1 space-y-1 px-3">
          <p className="label px-3 pb-2 pt-3">Operación</p>
          {visibleItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'group flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition',
                  isActive
                    ? 'border-accent/20 bg-accent/10 text-accent shadow-[inset_0_1px_0_rgba(103,232,249,0.08)]'
                    : 'border-transparent text-slate-400 hover:border-white/[0.06] hover:bg-white/[0.04] hover:text-slate-100',
                )
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="flex-1">{item.label}</span>
              {item.badge ? (
                <span className="rounded-full bg-rose px-1.5 py-0.5 font-mono text-[9px] font-bold text-ink-950">
                  {item.badge}
                </span>
              ) : null}
            </NavLink>
          ))}
        </nav>

        <div className="mx-3 mb-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
          <div className="flex items-center gap-2">
            <LiveDot />
            <span className="text-[11px] font-semibold text-slate-200">Telemetría activa</span>
          </div>
          <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">
            {summary.data?.lastReadingAt
              ? `Última lectura ${formatRelative(summary.data.lastReadingAt)}`
              : summary.isError
                ? 'Sin conexión con la API'
                : 'Esperando la primera lectura'}
          </p>
          <div className="mt-2 flex items-center gap-2 text-[10px] text-slate-500">
            <ShieldCheck className="h-3 w-3 text-mint" />
            Sesión segura · rol {roleLabel(user.role)}
          </div>
        </div>

        <div className="border-t border-white/[0.06] p-3">
          <div className="flex items-center gap-3 rounded-xl px-2 py-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-accent/20 bg-accent/10 font-mono text-xs font-bold text-accent">
              {initials || 'CB'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-200">{user.name}</p>
              <p className="truncate text-[10px] text-slate-500">{roleLabel(user.role)}</p>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={logout.isPending}
              className="focus-ring rounded-lg p-2 text-slate-500 transition hover:bg-rose/10 hover:text-rose"
              aria-label="Cerrar sesión"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[272px]">
        <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-ink-950/80 backdrop-blur-xl">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <div className="lg:hidden">
                <LabMark className="h-8 w-8" />
              </div>
              <div className="min-w-0">
                <p className="hidden text-[10px] uppercase tracking-[0.18em] text-slate-600 sm:block">
                  Laboratorio de Cibernética Electrónica
                </p>
                <h1 className="truncate text-sm font-semibold text-white sm:text-base">{title}</h1>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <div className="hidden items-center gap-2 rounded-full border border-mint/20 bg-mint/5 px-3 py-1.5 md:flex">
                <LiveDot />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-mint">
                  En vivo
                </span>
              </div>
              <div className="hidden text-right sm:block">
                <p className="font-mono text-xs text-slate-300">
                  {new Intl.DateTimeFormat('es-MX', {
                    hour: '2-digit',
                    minute: '2-digit',
                  }).format(now)}
                </p>
                <p className="text-[10px] text-slate-600">
                  {new Intl.DateTimeFormat('es-MX', {
                    weekday: 'short',
                    day: '2-digit',
                    month: 'short',
                  }).format(now)}
                </p>
              </div>
              <Link
                to="/alertas"
                className="focus-ring relative rounded-xl border border-white/10 bg-white/[0.03] p-2.5 text-slate-400 transition hover:border-white/20 hover:text-white"
                aria-label="Ver alertas"
              >
                <Bell className="h-4 w-4" />
                {activeAlerts > 0 ? (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose px-1 font-mono text-[9px] font-bold text-ink-950">
                    {activeAlerts}
                  </span>
                ) : null}
              </Link>
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-accent/20 bg-accent/10 font-mono text-[10px] font-bold text-accent lg:hidden">
                {initials || 'CB'}
              </div>
            </div>
          </div>

          <nav className="flex gap-1 overflow-x-auto border-t border-white/[0.04] px-3 py-2 lg:hidden">
            {visibleItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-medium transition',
                    isActive
                      ? 'bg-accent/10 text-accent'
                      : 'text-slate-500 hover:bg-white/5 hover:text-slate-200',
                  )
                }
              >
                <item.icon className="h-3.5 w-3.5" />
                {item.label}
                {item.badge ? (
                  <span className="rounded-full bg-rose px-1 font-mono text-[8px] text-ink-950">
                    {item.badge}
                  </span>
                ) : null}
              </NavLink>
            ))}
          </nav>
        </header>

        <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8">{children}</main>

        <footer className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-2 px-4 pb-6 text-[10px] text-slate-600 sm:px-6 lg:px-8">
          <span className="flex items-center gap-1.5">
            <Activity className="h-3 w-3 text-accent/70" />
            CiberLab Vital v0.1.0 · simulación documentada
          </span>
          <span className="flex items-center gap-1">
            Fastify · React · PostgreSQL
            <ChevronRight className="h-3 w-3" />
            ULSA
          </span>
        </footer>
      </div>
    </div>
  );
}
