import type { LocationSummary, Status } from '@ciberlab/contracts';
import { cn } from '@/lib/cn';
import { formatNumber, statusLabel } from '@/lib/format';

const STATUS_COLOR: Record<Status, string> = {
  NORMAL: '#15803d',
  INFO: '#1d4ed8',
  WARNING: '#b45309',
  CRITICAL: '#b91c1c',
};

const BORDER_COLOR: Record<Status, string> = {
  NORMAL: '#cbd5e1',
  INFO: '#bfdbfe',
  WARNING: '#b45309',
  CRITICAL: '#b91c1c',
};

function sensorValues(location: LocationSummary) {
  if (location.type === 'ZONE') {
    return {
      title: `${location.code} · ${location.name}`,
      primary:
        location.values.TEMPERATURE !== undefined
          ? `${formatNumber(location.values.TEMPERATURE, 1)} °C`
          : '—',
      secondary:
        location.values.HUMIDITY !== undefined
          ? `${formatNumber(location.values.HUMIDITY, 0)} % HR`
          : 'Sin datos',
    };
  }

  if (location.type === 'WORKSTATION') {
    const value = location.values.OCCUPANCY;
    return {
      title: location.code,
      primary: value !== undefined ? `${formatNumber(value, 0)} personas` : '—',
      secondary: location.name,
    };
  }

  return {
    title: 'Medidor general',
    primary:
      location.values.POWER !== undefined ? `${formatNumber(location.values.POWER, 0)} W` : '—',
    secondary: location.code,
  };
}

function SensorCard({
  location,
  selected,
  onSelect,
  x,
  y,
  width,
  height,
}: {
  location: LocationSummary;
  selected: boolean;
  onSelect?: (code: string) => void;
  x: number;
  y: number;
  width: number;
  height: number;
}) {
  const values = sensorValues(location);
  const abnormal = location.status !== 'NORMAL';

  return (
    <g
      className={onSelect ? 'cursor-pointer' : undefined}
      onClick={() => onSelect?.(location.code)}
      role={onSelect ? 'button' : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onKeyDown={(event) => {
        if (onSelect && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          onSelect(location.code);
        }
      }}
    >
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx="4"
        fill="#ffffff"
        stroke={selected ? '#1f4e79' : BORDER_COLOR[location.status]}
        strokeWidth={selected ? 2 : 1}
      />
      <rect x={x} y={y} width="4" height={height} fill={STATUS_COLOR[location.status]} />
      <text
        x={x + 12}
        y={y + 18}
        fill="#334155"
        fontSize="11"
        fontFamily="Inter Variable, Inter, sans-serif"
        fontWeight="600"
      >
        {values.title}
      </text>
      <text
        x={x + 12}
        y={y + 36}
        fill="#0f172a"
        fontSize="14"
        fontFamily="JetBrains Mono Variable, monospace"
      >
        {values.primary}
      </text>
      <text
        x={x + 12}
        y={y + 51}
        fill="#64748b"
        fontSize="10"
        fontFamily="Inter Variable, Inter, sans-serif"
      >
        {abnormal ? statusLabel(location.status) : values.secondary}
      </text>
      <title>
        {location.name}: {values.primary} · {statusLabel(location.status)}
      </title>
    </g>
  );
}

export function FloorPlan({
  locations,
  selectedCode,
  onSelect,
  className,
}: {
  locations: LocationSummary[];
  selectedCode?: string | null;
  onSelect?: (code: string) => void;
  className?: string;
}) {
  const byCode = new Map(locations.map((location) => [location.code, location]));
  const zones = locations.filter((location) => location.type === 'ZONE');
  const workstations = locations.filter((location) => location.type === 'WORKSTATION');
  const lab = locations.find((location) => location.type === 'LAB');

  return (
    <svg
      viewBox="0 0 1000 620"
      className={cn('h-auto w-full select-none', className)}
      role="img"
      aria-label="Plano esquemático del Laboratorio de Cibernética Electrónica"
    >
      <rect width="1000" height="620" fill="#ffffff" />

      {/* Muros exteriores */}
      <rect
        x="50"
        y="50"
        width="900"
        height="500"
        fill="#fbfcfd"
        stroke="#334155"
        strokeWidth="2"
      />

      {/* Ventanas superiores */}
      {[170, 390, 610].map((x) => (
        <g key={x}>
          <line x1={x} y1="50" x2={x + 130} y2="50" stroke="#2563eb" strokeWidth="5" />
          <line x1={x + 8} y1="44" x2={x + 8} y2="56" stroke="#94a3b8" strokeWidth="1" />
          <line x1={x + 122} y1="44" x2={x + 122} y2="56" stroke="#94a3b8" strokeWidth="1" />
        </g>
      ))}

      {/* Divisiones */}
      <line x1="500" y1="50" x2="500" y2="310" stroke="#94a3b8" strokeWidth="1.5" />
      <line x1="50" y1="310" x2="950" y2="310" stroke="#94a3b8" strokeWidth="1.5" />

      {/* Zona 01 */}
      <rect x="70" y="70" width="410" height="220" rx="3" fill="#f8fafc" stroke="#d7dee6" />
      <text x="88" y="96" fill="#334155" fontSize="13" fontWeight="600">
        Zona 01 · Electrónica
      </text>
      <text x="88" y="113" fill="#94a3b8" fontSize="10">
        Instrumentación y bancos de trabajo
      </text>
      {(byCode.get('Z01') ? [byCode.get('Z01')] : zones.slice(0, 1)).map((location) =>
        location ? (
          <SensorCard
            key={location.id}
            location={location}
            selected={selectedCode === location.code}
            onSelect={onSelect}
            x={location.x - 92}
            y={location.y - 34}
            width={184}
            height={68}
          />
        ) : null,
      )}

      {/* Zona 02 */}
      <rect x="520" y="70" width="410" height="220" rx="3" fill="#f8fafc" stroke="#d7dee6" />
      <text x="538" y="96" fill="#334155" fontSize="13" fontWeight="600">
        Zona 02 · Cómputo
      </text>
      <text x="538" y="113" fill="#94a3b8" fontSize="10">
        Servidores, red y equipos de cómputo
      </text>
      {(byCode.get('Z02') ? [byCode.get('Z02')] : zones.slice(1, 2)).map((location) =>
        location ? (
          <SensorCard
            key={location.id}
            location={location}
            selected={selectedCode === location.code}
            onSelect={onSelect}
            x={location.x - 92}
            y={location.y - 34}
            width={184}
            height={68}
          />
        ) : null,
      )}

      {/* Rack */}
      <rect x="850" y="86" width="64" height="130" rx="2" fill="#ffffff" stroke="#94a3b8" />
      {[0, 1, 2, 3].map((index) => (
        <g key={index}>
          <rect
            x="858"
            y={96 + index * 28}
            width="48"
            height="20"
            rx="1"
            fill="#f1f5f9"
            stroke="#cbd5e1"
          />
          <circle cx="896" cy={106 + index * 28} r="1.8" fill="#15803d" />
        </g>
      ))}
      <text x="882" y="230" textAnchor="middle" fill="#64748b" fontSize="9">
        Rack
      </text>

      {/* Puestos de trabajo */}
      <rect x="70" y="330" width="860" height="200" rx="3" fill="#f8fafc" stroke="#d7dee6" />
      <text x="88" y="356" fill="#334155" fontSize="13" fontWeight="600">
        Puestos de trabajo
      </text>
      <text x="88" y="373" fill="#94a3b8" fontSize="10">
        P01 a P04 · capacidad autorizada: 20 personas
      </text>

      {workstations.map((location) => (
        <g key={location.id}>
          <rect
            x={location.x - 62}
            y={location.y - 4}
            width="124"
            height="36"
            rx="2"
            fill="#ffffff"
            stroke={selectedCode === location.code ? '#1f4e79' : '#cbd5e1'}
            strokeWidth={selectedCode === location.code ? 2 : 1}
          />
          <rect
            x={location.x - 20}
            y={location.y - 26}
            width="40"
            height="16"
            rx="1"
            fill="#f1f5f9"
            stroke="#94a3b8"
          />
          <line
            x1={location.x - 12}
            y1={location.y - 18}
            x2={location.x + 12}
            y2={location.y - 18}
            stroke="#64748b"
            strokeWidth="1.5"
          />
          <SensorCard
            location={location}
            selected={selectedCode === location.code}
            onSelect={onSelect}
            x={location.x - 58}
            y={location.y - 78}
            width={116}
            height={48}
          />
        </g>
      ))}

      {/* Medidor general */}
      {lab ? (
        <g
          className={onSelect ? 'cursor-pointer' : undefined}
          onClick={() => onSelect?.(lab.code)}
          role={onSelect ? 'button' : undefined}
          tabIndex={onSelect ? 0 : undefined}
          onKeyDown={(event) => {
            if (onSelect && (event.key === 'Enter' || event.key === ' ')) {
              event.preventDefault();
              onSelect(lab.code);
            }
          }}
        >
          <rect
            x={lab.x - 78}
            y={lab.y - 38}
            width="156"
            height="38"
            rx="3"
            fill="#ffffff"
            stroke={selectedCode === lab.code ? '#1f4e79' : BORDER_COLOR[lab.status]}
            strokeWidth={selectedCode === lab.code ? 2 : 1}
          />
          <rect
            x={lab.x - 78}
            y={lab.y - 38}
            width="4"
            height="38"
            fill={STATUS_COLOR[lab.status]}
          />
          <text
            x={lab.x - 66}
            y={lab.y - 23}
            fill="#334155"
            fontSize="10"
            fontFamily="Inter Variable, Inter, sans-serif"
            fontWeight="600"
          >
            Medidor general
          </text>
          <text
            x={lab.x - 66}
            y={lab.y - 10}
            fill="#0f172a"
            fontSize="11"
            fontFamily="JetBrains Mono Variable, monospace"
          >
            {lab.values.POWER !== undefined ? `${formatNumber(lab.values.POWER, 0)} W` : '—'}
          </text>
        </g>
      ) : null}

      {/* Acceso */}
      <line x1="430" y1="550" x2="530" y2="550" stroke="#ffffff" strokeWidth="7" />
      <path
        d="M430 550 A100 100 0 0 1 530 450"
        fill="none"
        stroke="#94a3b8"
        strokeDasharray="4 4"
      />
      <text x="480" y="580" textAnchor="middle" fill="#64748b" fontSize="10">
        Acceso
      </text>

      {/* Nota de escala */}
      <text x="938" y="540" textAnchor="end" fill="#94a3b8" fontSize="9">
        Esquema sin escala
      </text>
    </svg>
  );
}
