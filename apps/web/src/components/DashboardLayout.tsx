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
  Radio,
} from 'lucide-react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
import { cn } from '@/lib/cn';
import { formatTime, roleLabel } from '@/lib/format';
import { useLogout, useSummary } from '@/lib/queries';
import type { ReactNode } from 'react';

const PAGE_TITLES: Record<string, string> = {
  '/': 'Resumen',
  '/monitoreo': 'Monitoreo en vivo',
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
    { to: '/monitoreo', label: 'En vivo', icon: Radio },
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
    try {
      await logout.mutateAsync();
      navigate('/login', { replace: true });
    } catch {
      // Si la API no responde, la cookie de sesión sigue activa: no se fuerza la salida.
    }
  };

  return (
    <div className="min-h-screen bg-canvas">
      <aside className="surface-sidebar fixed inset-y-0 left-0 z-40 hidden w-[232px] flex-col border-r border-white/10 shadow-[10px_0_30px_-18px_rgba(23,48,61,0.55)] lg:flex">
        <div className="relative flex items-center px-4 py-4">
          <BrandLogo className="h-8 w-auto" />
        </div>

        <nav className="flex-1 px-2 py-3">
          <p className="label px-2 pb-2 pt-1 text-cream">Monitoreo</p>
          <div className="space-y-1">
            {visibleItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[14px] transition-colors duration-150 ease-soft',
                    isActive
                      ? 'bg-cream font-medium text-brand-deeper shadow-sidebar-active'
                      : 'text-white hover:bg-white/10',
                  )
                }
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span className="flex-1">{item.label}</span>
                {item.badge ? (
                  <span className="rounded bg-danger px-1.5 py-0.5 text-[11px] text-white">
                    {item.badge}
                  </span>
                ) : null}
              </NavLink>
            ))}
          </div>
        </nav>

        <div className="border-t border-white/10 p-3">
          <div className="flex items-center gap-2.5 rounded-xl bg-white/10 px-2 py-1.5 shadow-sidebar-inset transition-colors duration-150 ease-soft hover:bg-white/15">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-cream text-[12px] text-brand-deeper shadow-neo-sm">
              {initials || 'CB'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-medium leading-tight text-white">{user.name}</p>
              <p className="font-sans text-[11px] text-white/85">{roleLabel(user.role)}</p>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={logout.isPending}
              className="focus-ring rounded-lg p-1.5 text-white/85 transition-colors duration-150 ease-soft hover:bg-white/15 hover:text-white"
              aria-label="Cerrar sesión"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[232px]">
        <header className="sticky top-0 z-30 border-b border-line/60 bg-surface/90 shadow-[0_4px_14px_-12px_rgba(148,168,182,0.9)] backdrop-blur-md">
          <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2">
              <div className="lg:hidden">
                <BrandLogo tone="brand" className="h-6 w-auto" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[12px] text-ink-muted">
                  <span className="hidden sm:inline">Laboratorio de Cibernética Electrónica</span>
                  <ChevronRight className="hidden h-3 w-3 text-ink-muted/70 sm:inline" />
                  <span className="hidden font-medium text-ink-muted sm:inline">{title}</span>
                </div>
                <p className="truncate font-display text-[14px] text-ink-strong sm:hidden">
                  {title}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden rounded-lg bg-neo-sunken px-2.5 py-1 font-sans text-[11px] text-ink-muted shadow-neo-inset-sm sm:inline">
                Datos simulados
              </span>
              <span className="hidden rounded-lg bg-neo-sunken px-2.5 py-1 font-sans text-[12px] text-ink-muted shadow-neo-inset-sm md:inline">
                Actualizado: {lastUpdate ? formatTime(lastUpdate) : '—'}
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-[11px] text-brand-deeper shadow-neo-sm lg:hidden">
                {initials || 'CB'}
              </div>
            </div>
          </div>

          <nav className="no-scrollbar flex gap-1.5 overflow-x-auto border-t border-line/50 px-3 py-2 lg:hidden">
            {visibleItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-sans text-[12px] transition-colors duration-150 ease-soft',
                    isActive
                      ? 'bg-gradient-to-br from-brand-dark to-brand-deeper font-medium text-white'
                      : 'text-ink-muted hover:bg-white/70 hover:text-ink',
                  )
                }
              >
                <item.icon className="h-3.5 w-3.5" />
                {item.label}
                {item.badge ? (
                  <span className="rounded bg-danger px-1 text-[11px] text-white">
                    {item.badge}
                  </span>
                ) : null}
              </NavLink>
            ))}
          </nav>
        </header>

        <main className="mx-auto max-w-[1420px] px-4 py-6 sm:px-6 lg:px-8">{children}</main>

        <footer className="mx-auto flex max-w-[1420px] flex-wrap items-center justify-between gap-2 px-4 pb-6 font-sans text-[11px] text-ink-muted sm:px-6 lg:px-8">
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
