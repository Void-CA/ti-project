import type {
  AlertDto,
  AlertStatus,
  AuditDto,
  LocationType,
  Severity,
  ThresholdDto,
  UserDto,
  Variable,
} from '@ciberlab/contracts';

interface AlertRecord {
  id: string;
  ruleCode: string;
  variable: Variable;
  severity: Severity;
  status: AlertStatus;
  value: number;
  thresholdSnapshot: unknown;
  firstSeenAt: Date;
  lastSeenAt: Date;
  acknowledgedAt: Date | null;
  resolvedAt: Date | null;
  notes: string | null;
  location: {
    id: string;
    code: string;
    name: string;
    type: LocationType;
  };
  acknowledgedBy: {
    id: string;
    name: string;
    email: string;
  } | null;
}

export function serializeAlert(alert: AlertRecord): AlertDto {
  return {
    id: alert.id,
    ruleCode: alert.ruleCode,
    variable: alert.variable,
    severity: alert.severity,
    status: alert.status,
    value: alert.value,
    thresholdSnapshot: (alert.thresholdSnapshot ?? {}) as Record<string, unknown>,
    firstSeenAt: alert.firstSeenAt.toISOString(),
    lastSeenAt: alert.lastSeenAt.toISOString(),
    acknowledgedAt: alert.acknowledgedAt?.toISOString() ?? null,
    resolvedAt: alert.resolvedAt?.toISOString() ?? null,
    notes: alert.notes,
    location: {
      id: alert.location.id,
      code: alert.location.code,
      name: alert.location.name,
      type: alert.location.type,
    },
    acknowledgedBy: alert.acknowledgedBy
      ? {
          id: alert.acknowledgedBy.id,
          name: alert.acknowledgedBy.name,
          email: alert.acknowledgedBy.email,
        }
      : null,
  };
}

interface ThresholdRecord {
  variable: Variable;
  min: number | null;
  max: number | null;
  severity: Severity;
  updatedAt: Date;
}

export function serializeThreshold(threshold: ThresholdRecord): ThresholdDto {
  return {
    variable: threshold.variable,
    min: threshold.min,
    max: threshold.max,
    severity: threshold.severity,
    updatedAt: threshold.updatedAt.toISOString(),
  };
}

interface UserRecord {
  id: string;
  email: string;
  name: string;
  role: UserDto['role'];
  isActive: boolean;
}

export function serializeUser(user: UserRecord): UserDto {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    isActive: user.isActive,
  };
}

interface AuditRecord {
  id: number;
  action: string;
  entity: string;
  entityId: string | null;
  metadata: unknown;
  createdAt: Date;
  user: { id: string; name: string; email: string } | null;
}

export function serializeAudit(entry: AuditRecord): AuditDto {
  return {
    id: entry.id,
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId,
    metadata: entry.metadata,
    createdAt: entry.createdAt.toISOString(),
    user: entry.user ? { id: entry.user.id, name: entry.user.name, email: entry.user.email } : null,
  };
}
