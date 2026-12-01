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
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[232px] flex-col border-r border-line bg-surface lg:flex">
        <div className="flex items-center gap-2.5 border-b border-line px-4 py-4">
          <LabMark className="h-8 w-8" />
          <div>
            <p className="text-[14px] font-semibold text-ink-strong">CiberLab Vital</p>
            <p className="mt-0.5 text-[10px] text-ink-muted">
              Laboratorio de Cibernética Electrónica
            </p>
          </div>
        </div>

        <nav className="flex-1 px-2 py-3">
          <p className="label px-2 pb-2">Monitoreo</p>
          <div className="space-y-0.5">
            {visibleItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 rounded-md border-l-2 px-2.5 py-2 text-[13px] transition',
                    isActive
                      ? 'border-brand bg-brand-light font-medium text-brand'
                      : 'border-transparent text-ink-muted hover:bg-slate-50 hover:text-ink',
                  )
                }
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span className="flex-1">{item.label}</span>
                {item.badge ? (
                  <span className="rounded bg-danger px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    {item.badge}
                  </span>
                ) : null}
              </NavLink>
            ))}
          </div>
        </nav>

        <div className="border-t border-line p-3">
          <div className="flex items-center gap-2.5 rounded-md px-1 py-1.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-[11px] font-semibold text-ink-muted">
              {initials || 'CB'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium leading-tight text-ink">{user.name}</p>
              <p className="text-[10px] text-ink-muted">{roleLabel(user.role)}</p>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={logout.isPending}
              className="focus-ring rounded p-1.5 text-ink-soft transition hover:bg-danger-bg hover:text-danger"
              aria-label="Cerrar sesión"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[232px]">
        <header className="sticky top-0 z-30 border-b border-line bg-surface">
          <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2">
              <div className="lg:hidden">
                <LabMark className="h-7 w-7" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] text-ink-soft">
                  <span className="hidden sm:inline">Laboratorio de Cibernética Electrónica</span>
                  <ChevronRight className="hidden h-3 w-3 sm:inline" />
                  <span className="font-medium text-ink-muted">{title}</span>
                </div>
                <p className="truncate text-[13px] font-medium text-ink-strong sm:hidden">
                  {title}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden rounded border border-line bg-slate-50 px-2 py-1 text-[10px] font-medium text-ink-muted sm:inline">
                Datos simulados
              </span>
              <span className="hidden text-[11px] text-ink-soft md:inline">
                Actualizado: {lastUpdate ? formatTime(lastUpdate) : '—'}
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-ink-muted lg:hidden">
                {initials || 'CB'}
              </div>
            </div>
          </div>

          <nav className="flex gap-1 overflow-x-auto border-t border-line px-3 py-2 lg:hidden">
            {visibleItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex shrink-0 items-center gap-1.5 rounded px-2.5 py-1.5 text-[11px] font-medium transition',
                    isActive
                      ? 'bg-brand-light text-brand'
                      : 'text-ink-muted hover:bg-slate-50 hover:text-ink',
                  )
                }
              >
                <item.icon className="h-3.5 w-3.5" />
                {item.label}
                {item.badge ? (
                  <span className="rounded bg-danger px-1 text-[9px] font-semibold text-white">
                    {item.badge}
                  </span>
                ) : null}
              </NavLink>
            ))}
          </nav>
        </header>

        <main className="mx-auto max-w-[1420px] px-4 py-6 sm:px-6 lg:px-8">{children}</main>

        <footer className="mx-auto flex max-w-[1420px] flex-wrap items-center justify-between gap-2 px-4 pb-6 text-[10px] text-ink-soft sm:px-6 lg:px-8">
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
