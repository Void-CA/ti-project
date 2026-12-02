import type { SessionUser } from '@ciberlab/contracts';
import {
  ChevronRight,
  History,
  LayoutDashboard,
  LogOut,
  Map,
  Settings2,
  Bell,
  Activity,
} from 'lucide-react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LabMark } from '@/components/LabMark';
import { cn } from '@/lib/cn';
import { formatTime, roleLabel } from '@/lib/format';
import { useLogout, useSummary } from '@/lib/queries';
import type { ReactNode } from 'react';

const PAGE_TITLES: Record<string, string> = {
  '/': 'Resumen',
  '/plano': 'Plano del laboratorio',
  '/historico': 'Histórico',
  '/alertas': 'Alertas',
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

  const activeAlerts = summary.data?.activeAlerts ?? 0;
  const lastUpdate = summary.data?.generatedAt;
  const navItems: NavItem[] = [
    { to: '/', label: 'Resumen', icon: LayoutDashboard, end: true },
    { to: '/plano', label: 'Plano del laboratorio', icon: Map },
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
    <div className="min-h-screen bg-canvas">
      <aside className="surface-brand fixed inset-y-0 left-0 z-40 hidden w-[232px] flex-col border-r border-white/60 shadow-[8px_0_24px_-12px_rgba(148,168,182,0.55)] lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-[3px] bg-gradient-to-b from-brand/70 via-brand/25 to-cream/90"
        />
        <div className="relative flex items-center gap-2.5 px-4 py-4 shadow-[0_1px_0_0_rgba(255,255,255,0.85)]">
          <div className="animate-float-y rounded-xl bg-cream/70 p-1 shadow-cream-glow">
            <LabMark className="h-7 w-7 drop-shadow-[0_6px_14px_rgba(61,151,188,0.35)]" />
          </div>
          <div>
            <p className="font-display text-[14px] tracking-tight text-ink-strong">
              CiberLab Vital
            </p>
            <p className="mt-0.5 font-sans text-[10px] leading-tight text-ink-muted">
              Laboratorio de Cibernética Electrónica
            </p>
          </div>
          <span
            aria-hidden="true"
            className="brand-rule absolute inset-x-3 bottom-0 h-[2px] rounded-full opacity-70"
          />
        </div>

        <nav className="animate-fade-left flex-1 px-2 py-3">
          <p className="label flex items-center gap-2 px-2 pb-2 pt-1">
            <span aria-hidden="true" className="h-[2px] w-4 rounded-full bg-brand" />
            Monitoreo
          </p>
          <div className="stagger space-y-1">
            {visibleItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-all duration-300 ease-soft',
                    'before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-cream before:shadow-cream-glow before:transition-opacity before:duration-300 before:ease-soft',
                    isActive
                      ? 'bg-brand-light/80 font-medium text-brand-deeper shadow-neo-md before:opacity-100'
                      : 'text-ink-muted before:opacity-0 hover:-translate-y-px hover:bg-white/60 hover:text-ink hover:shadow-neo-sm',
                  )
                }
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span className="flex-1">{item.label}</span>
                {item.badge ? (
                  <span className="animate-breathe rounded-full bg-danger px-1.5 py-0.5 text-[10px] text-white shadow-[0_4px_12px_rgba(192,58,58,0.45)]">
                    {item.badge}
                  </span>
                ) : null}
              </NavLink>
            ))}
          </div>
        </nav>

        <div className="border-t border-white/70 p-3">
          <div className="surface-brand flex items-center gap-2.5 rounded-xl px-2 py-1.5 shadow-neo-sm transition-all duration-300 ease-soft hover:shadow-neo-md">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-[11px] text-brand-deeper shadow-neo-sm">
              {initials || 'CB'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium leading-tight text-ink">{user.name}</p>
              <p className="font-sans text-[10px] text-ink-muted">{roleLabel(user.role)}</p>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={logout.isPending}
              className="focus-ring rounded-lg p-1.5 text-ink-muted transition-all duration-300 ease-soft hover:bg-danger-bg hover:text-danger hover:shadow-neo-xs"
              aria-label="Cerrar sesión"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[232px]">
        <header className="sticky top-0 z-30 border-b border-white/70 bg-surface/80 shadow-[0_6px_18px_-14px_rgba(148,168,182,0.9)] backdrop-blur-md">
          <div
            aria-hidden="true"
            className="brand-rule absolute inset-x-0 bottom-0 h-[2px] opacity-80"
          />
          <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2">
              <div className="lg:hidden">
                <LabMark className="h-7 w-7 drop-shadow-[0_4px_10px_rgba(61,151,188,0.32)]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
                  <span className="hidden sm:inline">Laboratorio de Cibernética Electrónica</span>
                  <ChevronRight className="hidden h-3 w-3 text-ink-muted/60 sm:inline" />
                  <span className="hidden font-medium text-ink-muted sm:inline">{title}</span>
                </div>
                <p className="truncate font-display text-[13px] text-ink-strong sm:hidden">
                  {title}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden rounded-full bg-neo-sunken px-2.5 py-1 font-sans text-[10px] text-ink-muted shadow-neo-inset-sm sm:inline">
                Datos simulados
              </span>
              <span className="hidden rounded-full bg-neo-sunken px-2.5 py-1 font-sans text-[11px] text-ink-muted shadow-neo-inset-sm md:inline">
                Actualizado: {lastUpdate ? formatTime(lastUpdate) : '—'}
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-[10px] text-brand-deeper shadow-neo-sm lg:hidden">
                {initials || 'CB'}
              </div>
            </div>
          </div>

          <nav className="no-scrollbar flex gap-1.5 overflow-x-auto border-t border-white/60 px-3 py-2 lg:hidden">
            {visibleItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 font-sans text-[11px] transition-all duration-300 ease-soft',
                    isActive
                      ? 'bg-surface font-medium text-brand-deeper shadow-neo-sm'
                      : 'text-ink-muted hover:-translate-y-px hover:bg-white/60 hover:text-ink hover:shadow-neo-xs',
                  )
                }
              >
                <item.icon className="h-3.5 w-3.5" />
                {item.label}
                {item.badge ? (
                  <span className="rounded-full bg-danger px-1 text-[9px] text-white shadow-[0_4px_12px_rgba(192,58,58,0.45)]">
                    {item.badge}
                  </span>
                ) : null}
              </NavLink>
            ))}
          </nav>
        </header>

        <main className="mx-auto max-w-[1420px] px-4 py-6 sm:px-6 lg:px-8">{children}</main>

        <footer className="mx-auto flex max-w-[1420px] flex-wrap items-center justify-between gap-2 px-4 pb-6 font-sans text-[10px] text-ink-muted sm:px-6 lg:px-8">
          <span className="flex items-center gap-1.5">
            <Activity className="h-3 w-3" />
            CiberLab Vital v0.1.0 · Proyecto académico con datos simulados
          </span>
          <span>ULSA · Tecnología de la Información</span>
        </footer>
      </div>
    </div>
  );
}
