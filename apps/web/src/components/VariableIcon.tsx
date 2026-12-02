import type { Variable } from '@ciberlab/contracts';
import { Droplets, Thermometer, Users, Zap } from 'lucide-react';
import { cn } from '@/lib/cn';

const ICONS = {
  TEMPERATURE: Thermometer,
  HUMIDITY: Droplets,
  OCCUPANCY: Users,
  POWER: Zap,
} as const;

export const VARIABLE_COLORS: Record<Variable, string> = {
  TEMPERATURE: '#D98324',
  HUMIDITY: '#2E8FA8',
  OCCUPANCY: '#7C5BC7',
  POWER: '#3D97BC',
};

export function VariableIcon({ variable, className }: { variable: Variable; className?: string }) {
  const Icon = ICONS[variable];
  return <Icon className={cn('h-4 w-4', className)} />;
}
