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
  TEMPERATURE: '#b45309',
  HUMIDITY: '#0e7490',
  OCCUPANCY: '#6d28d9',
  POWER: '#1f4e79',
};

export function VariableIcon({ variable, className }: { variable: Variable; className?: string }) {
  const Icon = ICONS[variable];
  return <Icon className={cn('h-4 w-4', className)} />;
}
