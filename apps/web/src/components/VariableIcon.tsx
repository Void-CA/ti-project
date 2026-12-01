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
  TEMPERATURE: '#fb923c',
  HUMIDITY: '#38bdf8',
  OCCUPANCY: '#a78bfa',
  POWER: '#fbbf24',
};

export function VariableIcon({ variable, className }: { variable: Variable; className?: string }) {
  const Icon = ICONS[variable];
  return <Icon className={cn('h-5 w-5', className)} />;
}
