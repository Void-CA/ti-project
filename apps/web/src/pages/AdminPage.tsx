import {
  VARIABLE_META,
  type Severity,
  type ThresholdDto,
  type ThresholdUpdateInput,
  type Variable,
} from '@ciberlab/contracts';
import { AlertTriangle, RefreshCw, Save, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  Input,
  PageHeader,
  Select,
  Skeleton,
} from '@/components/ui';
import { dayLabel, formatDateTime, formatMinutes, formatRelative, roleLabel } from '@/lib/format';
import {
  useAudit,
  useMe,
  useSchedules,
  useThresholds,
  useUpdateThreshold,
  useUsers,
} from '@/lib/queries';

const VARIABLES: Variable[] = ['TEMPERATURE', 'HUMIDITY', 'OCCUPANCY', 'POWER'];
const SEVERITIES: Severity[] = ['WARNING', 'CRITICAL', 'INFO'];

function ThresholdRow({
  threshold,
  onSave,
  saving,
  error,
}: {
  threshold: ThresholdDto;
  onSave: (variable: Variable, input: ThresholdUpdateInput) => void;
  saving: boolean;
  error?: string;
}) {
  const meta = VARIABLE_META[threshold.variable];
  const [min, setMin] = useState(threshold.min?.toString() ?? '');
  const [max, setMax] = useState(threshold.max?.toString() ?? '');
  const [severity, setSeverity] = useState<Severity>(threshold.severity);

  useEffect(() => {
    setMin(threshold.min?.toString() ?? '');
    setMax(threshold.max?.toString() ?? '');
    setSeverity(threshold.severity);
  }, [threshold]);

  const parse = (value: string): number | null => {
    if (value.trim() === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const minValue = parse(min);
  const maxValue = parse(max);
  const invalidRange = minValue !== null && maxValue !== null && minValue >= maxValue;

  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-slate-200">{meta.label}</p>
          <p className="label mt-0.5 text-[9px]">{meta.unit}</p>
        </div>
        <span className="font-mono text-[9px] text-slate-600">
          {formatRelative(threshold.updatedAt)}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="label mb-1.5 block text-[9px]">Mínimo</span>
          <Input
            type="number"
            step={threshold.variable === 'POWER' ? 50 : 0.1}
            value={min}
            onChange={(event) => setMin(event.target.value)}
            placeholder="sin mínimo"
          />
        </label>
        <label className="block">
          <span className="label mb-1.5 block text-[9px]">Máximo</span>
          <Input
            type="number"
            step={threshold.variable === 'POWER' ? 50 : 0.1}
            value={max}
            onChange={(event) => setMax(event.target.value)}
            placeholder="sin máximo"
          />
        </label>
      </div>
      <div className="mt-2 grid grid-cols-[1fr_auto] items-end gap-2">
        <label className="block">
          <span className="label mb-1.5 block text-[9px]">Severidad</span>
          <Select
            value={severity}
            onChange={(event) => setSeverity(event.target.value as Severity)}
          >
            {SEVERITIES.map((item) => (
              <option key={item} value={item}>
                {item === 'CRITICAL'
                  ? 'Crítica'
                  : item === 'WARNING'
                    ? 'Advertencia'
                    : 'Informativa'}
              </option>
            ))}
          </Select>
        </label>
        <Button
          size="sm"
          variant="secondary"
          loading={saving}
          disabled={invalidRange}
          onClick={() => onSave(threshold.variable, { min: minValue, max: maxValue, severity })}
        >
          <Save className="h-3.5 w-3.5" />
          Guardar
        </Button>
      </div>
      {invalidRange ? (
        <p className="mt-2 text-[10px] text-rose">El mínimo debe ser menor que el máximo.</p>
      ) : null}
      {error ? <p className="mt-2 text-[10px] text-rose">{error}</p> : null}
    </div>
  );
}

export default function AdminPage() {
  const me = useMe();
  const thresholds = useThresholds();
  const schedules = useSchedules();
  const isAdmin = me.data?.user.role === 'ADMIN';
  const users = useUsers(isAdmin);
  const audit = useAudit(isAdmin);
  const update = useUpdateThreshold();

  if (!isAdmin) {
    return (
      <div>
        <PageHeader
          eyebrow="Configuración"
          title="Administración"
          subtitle="Esta sección solo esta disponible para el rol de administrador."
        />
        <Card className="mx-auto max-w-xl">
          <EmptyState
            icon={<ShieldAlert className="h-9 w-9 text-amber/70" />}
            title="Acceso restringido"
            description="Tu rol permite consultar el panel y gestionar alertas, pero no modificar umbrales, horarios ni usuarios. Inicia sesión como administrador para continuar."
            action={
              <Link
                to="/"
                className="inline-flex h-9 items-center rounded-xl border border-white/10 bg-white/[0.04] px-4 text-xs font-semibold text-slate-200 hover:bg-white/[0.08]"
              >
                Volver al resumen
              </Link>
            }
          />
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Configuración y auditoría"
        title="Administración"
        subtitle="Ajusta los umbrales operativos, revisa el horario autorizado y audita las acciones del equipo."
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void thresholds.refetch();
              void schedules.refetch();
              void users.refetch();
              void audit.refetch();
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Actualizar
          </Button>
        }
      />

      <Card className="mb-4">
        <CardHeader
          title="Umbrales de alerta"
          subtitle="Los cambios se aplican a las próximas lecturas y quedan registrados en la auditoría."
          action={
            <span className="rounded-full border border-mint/20 bg-mint/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-mint">
              Configuración activa
            </span>
          }
        />
        {thresholds.isLoading ? (
          <div className="grid gap-3 p-4 lg:grid-cols-2">
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
          </div>
        ) : thresholds.isError ? (
          <EmptyState
            icon={<AlertTriangle className="h-8 w-8" />}
            title="No se pudieron cargar los umbrales"
            description="Verifica la conexión con la API y vuelve a intentarlo."
          />
        ) : (
          <div className="grid gap-3 p-4 lg:grid-cols-2">
            {(thresholds.data ?? [])
              .slice()
              .sort((a, b) => VARIABLES.indexOf(a.variable) - VARIABLES.indexOf(b.variable))
              .map((threshold) => (
                <ThresholdRow
                  key={threshold.variable}
                  threshold={threshold}
                  saving={update.isPending && update.variables?.variable === threshold.variable}
                  error={
                    update.isError && update.variables?.variable === threshold.variable
                      ? update.error.message
                      : undefined
                  }
                  onSave={(variable, input) => update.mutate({ variable, input })}
                />
              ))}
          </div>
        )}
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Horario autorizado"
            subtitle="Fuera de estas ventanas, la ocupación genera una alerta."
          />
          {schedules.isLoading ? (
            <div className="p-4">
              <Skeleton className="h-48" />
            </div>
          ) : (
            <div className="overflow-auto">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-white/[0.06] text-slate-500">
                    <th className="px-4 py-2 font-medium">Día</th>
                    <th className="px-4 py-2 font-medium">Apertura</th>
                    <th className="px-4 py-2 font-medium">Cierre</th>
                    <th className="px-4 py-2 text-right font-medium">Aforo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {(schedules.data ?? []).map((schedule) => (
                    <tr key={schedule.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-2 text-slate-300">{dayLabel(schedule.dayOfWeek)}</td>
                      <td className="mono px-4 py-2 text-slate-400">
                        {formatMinutes(schedule.startMinute)}
                      </td>
                      <td className="mono px-4 py-2 text-slate-400">
                        {formatMinutes(schedule.endMinute)}
                      </td>
                      <td className="mono px-4 py-2 text-right text-slate-300">
                        {schedule.capacity}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="border-t border-white/[0.04] px-4 py-2 text-[10px] text-slate-500">
                Domingo: cerrado · sin ventana de ocupación.
              </div>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Usuarios y roles"
            subtitle="Cuentas de demostración sembradas en la base."
          />
          {users.isLoading ? (
            <div className="p-4">
              <Skeleton className="h-48" />
            </div>
          ) : (
            <div className="overflow-auto">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-white/[0.06] text-slate-500">
                    <th className="px-4 py-2 font-medium">Usuario</th>
                    <th className="px-4 py-2 font-medium">Rol</th>
                    <th className="px-4 py-2 text-right font-medium">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {(users.data ?? []).map((user) => (
                    <tr key={user.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-2">
                        <span className="block text-slate-300">{user.name}</span>
                        <span className="block font-mono text-[10px] text-slate-600">
                          {user.email}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-slate-400">{roleLabel(user.role)}</td>
                      <td className="px-4 py-2 text-right">
                        <span
                          className={
                            user.isActive
                              ? 'rounded-full border border-mint/20 bg-mint/10 px-2 py-0.5 text-[9px] font-semibold uppercase text-mint'
                              : 'rounded-full border border-slate-600/30 bg-slate-600/10 px-2 py-0.5 text-[9px] font-semibold uppercase text-slate-400'
                          }
                        >
                          {user.isActive ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Auditoría"
          subtitle="Últimas acciones sensibles registradas por el sistema."
        />
        {audit.isLoading ? (
          <div className="p-4">
            <Skeleton className="h-56" />
          </div>
        ) : (
          <div className="max-h-[420px] overflow-auto scrollbar-thin">
            <table className="w-full text-left text-[11px]">
              <thead className="sticky top-0 bg-ink-900/95">
                <tr className="border-b border-white/[0.06] text-slate-500">
                  <th className="px-4 py-2 font-medium">Fecha</th>
                  <th className="px-4 py-2 font-medium">Acción</th>
                  <th className="px-4 py-2 font-medium">Entidad</th>
                  <th className="px-4 py-2 font-medium">Usuario</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {(audit.data ?? []).map((entry) => (
                  <tr key={entry.id} className="hover:bg-white/[0.02]">
                    <td className="whitespace-nowrap px-4 py-2 text-slate-400">
                      {formatDateTime(entry.createdAt)}
                    </td>
                    <td className="px-4 py-2">
                      <span className="rounded-md border border-accent/15 bg-accent/5 px-1.5 py-0.5 font-mono text-[10px] text-accent">
                        {entry.action}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-slate-500">
                      {entry.entity}
                      {entry.entityId ? (
                        <span className="ml-1 font-mono text-[9px] text-slate-600">
                          {entry.entityId.slice(0, 8)}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-2 text-slate-400">{entry.user?.name ?? 'Sistema'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
