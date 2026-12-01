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
    <div className="rounded-md border border-line p-3">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <p className="text-[12px] font-medium text-ink">{meta.label}</p>
          <p className="mt-0.5 text-[10px] text-ink-muted">{meta.unit}</p>
        </div>
        <span className="text-[10px] text-ink-soft">
          Actualizado {formatRelative(threshold.updatedAt)}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="mb-1 block text-[10px] text-ink-muted">Mínimo</span>
          <Input
            type="number"
            step={threshold.variable === 'POWER' ? 50 : 0.1}
            value={min}
            onChange={(event) => setMin(event.target.value)}
            placeholder="Sin mínimo"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[10px] text-ink-muted">Máximo</span>
          <Input
            type="number"
            step={threshold.variable === 'POWER' ? 50 : 0.1}
            value={max}
            onChange={(event) => setMax(event.target.value)}
            placeholder="Sin máximo"
          />
        </label>
      </div>
      <div className="mt-2 grid grid-cols-[1fr_auto] items-end gap-2">
        <label className="block">
          <span className="mb-1 block text-[10px] text-ink-muted">Severidad</span>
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
        <p className="mt-2 text-[10px] text-danger">El mínimo debe ser menor que el máximo.</p>
      ) : null}
      {error ? <p className="mt-2 text-[10px] text-danger">{error}</p> : null}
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
          subtitle="Esta sección está disponible únicamente para el rol de administrador."
        />
        <Card className="mx-auto max-w-xl">
          <EmptyState
            icon={<ShieldAlert className="h-7 w-7 text-warn" />}
            title="Acceso restringido"
            description="Tu rol permite consultar el panel y operar alertas, pero no modificar umbrales, horarios ni usuarios."
            action={
              <Link
                to="/"
                className="inline-flex h-9 items-center rounded-md border border-line bg-surface px-3 text-[12px] font-medium text-ink hover:bg-slate-50"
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
        subtitle="Ajusta los umbrales operativos, revisa el horario autorizado y consulta la bitácora de acciones."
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
        />
        {thresholds.isLoading ? (
          <div className="grid gap-3 p-4 lg:grid-cols-2">
            <Skeleton className="h-40" />
            <Skeleton className="h-40" />
            <Skeleton className="h-40" />
            <Skeleton className="h-40" />
          </div>
        ) : thresholds.isError ? (
          <EmptyState
            icon={<AlertTriangle className="h-7 w-7" />}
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
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Día</th>
                    <th>Apertura</th>
                    <th>Cierre</th>
                    <th className="text-right">Aforo</th>
                  </tr>
                </thead>
                <tbody>
                  {(schedules.data ?? []).map((schedule) => (
                    <tr key={schedule.id}>
                      <td>{dayLabel(schedule.dayOfWeek)}</td>
                      <td className="mono">{formatMinutes(schedule.startMinute)}</td>
                      <td className="mono">{formatMinutes(schedule.endMinute)}</td>
                      <td className="mono text-right">{schedule.capacity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="border-t border-line px-3 py-2 text-[10px] text-ink-soft">
                Domingo: cerrado · sin ventana de ocupación.
              </p>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Usuarios y roles"
            subtitle="Cuentas de demostración registradas en la base."
          />
          {users.isLoading ? (
            <div className="p-4">
              <Skeleton className="h-48" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Usuario</th>
                    <th>Rol</th>
                    <th className="text-right">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {(users.data ?? []).map((user) => (
                    <tr key={user.id}>
                      <td>
                        <span className="block font-medium text-ink">{user.name}</span>
                        <span className="block font-mono text-[10px] text-ink-soft">
                          {user.email}
                        </span>
                      </td>
                      <td className="text-ink-muted">{roleLabel(user.role)}</td>
                      <td className="text-right">
                        <span
                          className={
                            user.isActive
                              ? 'rounded border border-ok-border bg-ok-bg px-1.5 py-0.5 text-[10px] font-medium text-ok'
                              : 'rounded border border-line bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-ink-muted'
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
          <p className="border-t border-line px-3 py-2 text-[10px] text-ink-soft">
            Los usuarios se crean desde el seed; el alta y edición de usuarios no forman parte de
            esta versión.
          </p>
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
          <div className="max-h-[420px] overflow-auto">
            <table className="table-base">
              <thead className="sticky top-0 bg-slate-50">
                <tr>
                  <th>Fecha</th>
                  <th>Acción</th>
                  <th>Entidad</th>
                  <th>Usuario</th>
                </tr>
              </thead>
              <tbody>
                {(audit.data ?? []).map((entry) => (
                  <tr key={entry.id}>
                    <td className="whitespace-nowrap text-ink-muted">
                      {formatDateTime(entry.createdAt)}
                    </td>
                    <td>
                      <span className="rounded border border-line bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-ink">
                        {entry.action}
                      </span>
                    </td>
                    <td className="text-ink-muted">
                      {entry.entity}
                      {entry.entityId ? (
                        <span className="ml-1 font-mono text-[9px] text-ink-soft">
                          {entry.entityId.slice(0, 8)}
                        </span>
                      ) : null}
                    </td>
                    <td className="text-ink-muted">{entry.user?.name ?? 'Sistema'}</td>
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
