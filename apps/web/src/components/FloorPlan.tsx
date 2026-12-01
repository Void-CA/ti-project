import type { LocationSummary, Status } from '@ciberlab/contracts';
import { cn } from '@/lib/cn';
import { formatNumber, statusLabel } from '@/lib/format';

const STATUS_COLOR: Record<Status, string> = {
  NORMAL: '#34d399',
  INFO: '#22d3ee',
  WARNING: '#fbbf24',
  CRITICAL: '#fb7185',
};

function primaryDisplay(location: LocationSummary) {
  if (location.type === 'ZONE') {
    return {
      value: location.values.TEMPERATURE,
      unit: '\u00b0C',
      secondary:
        location.values.HUMIDITY !== undefined
          ? `HR ${formatNumber(location.values.HUMIDITY, 0)}%`
          : undefined,
      label: 'Temperatura',
    };
  }

  if (location.type === 'WORKSTATION') {
    return {
      value: location.values.OCCUPANCY,
      unit: 'pers.',
      secondary: undefined,
      label: 'Ocupación',
    };
  }

  return {
    value: location.values.POWER,
    unit: 'W',
    secondary: undefined,
    label: 'Consumo',
  };
}

export function FloorPlan({
  locations,
  selectedCode,
  onSelect,
  compact = false,
  className,
}: {
  locations: LocationSummary[];
  selectedCode?: string | null;
  onSelect?: (code: string) => void;
  compact?: boolean;
  className?: string;
}) {
  const byCode = new Map(locations.map((location) => [location.code, location]));
  const zone1 = byCode.get('Z01');
  const zone2 = byCode.get('Z02');
  const zone1Color = zone1 ? STATUS_COLOR[zone1.status] : '#22d3ee';
  const zone2Color = zone2 ? STATUS_COLOR[zone2.status] : '#22d3ee';

  return (
    <svg
      viewBox="0 0 1000 620"
      className={cn('h-auto w-full select-none', className)}
      role="img"
      aria-label="Plano esquematico del Laboratorio de Cibernética Electrónica"
    >
      <defs>
        <pattern id="plan-grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(148,163,184,0.07)" strokeWidth="1" />
        </pattern>
        <radialGradient id="plan-vignette" cx="50%" cy="45%" r="70%">
          <stop offset="0%" stopColor="#0b1a29" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#04070d" stopOpacity="1" />
        </radialGradient>
        <linearGradient id="plan-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#08121d" />
          <stop offset="100%" stopColor="#060c15" />
        </linearGradient>
        <filter id="plan-glow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect width="1000" height="620" fill="url(#plan-vignette)" />
      <rect width="1000" height="620" fill="url(#plan-grid)" opacity="0.55" />

      <rect
        x="38"
        y="34"
        width="924"
        height="548"
        rx="26"
        fill="url(#plan-floor)"
        stroke="#173043"
        strokeWidth="2"
      />
      <rect
        x="52"
        y="48"
        width="896"
        height="520"
        rx="20"
        fill="none"
        stroke="#0e2233"
        strokeWidth="1"
      />

      {/* Ventanas superiores */}
      {[180, 410, 660].map((x) => (
        <g key={x}>
          <rect x={x} y="29" width="150" height="8" rx="4" fill="#0e7490" opacity="0.45" />
          <rect x={x + 18} y="27" width="114" height="4" rx="2" fill="#22d3ee" opacity="0.35" />
        </g>
      ))}

      {/* Zonas */}
      <g>
        <rect
          x="72"
          y="84"
          width="410"
          height="220"
          rx="16"
          fill={zone1Color}
          fillOpacity="0.045"
          stroke={zone1Color}
          strokeOpacity="0.22"
        />
        <text
          x="96"
          y="114"
          fill="#94a3b8"
          fontSize="13"
          fontFamily="JetBrains Mono Variable, monospace"
          letterSpacing="2"
        >
          ZONA 01
        </text>
        {!compact ? (
          <text x="96" y="134" fill="#475569" fontSize="9" letterSpacing="1.6">
            ELECTRÓNICA / INSTRUMENTACIÓN
          </text>
        ) : null}
        <path
          d="M96 150h120"
          stroke={zone1Color}
          strokeOpacity="0.35"
          strokeWidth="1"
          strokeDasharray="2 6"
        />
      </g>

      <g>
        <rect
          x="518"
          y="84"
          width="410"
          height="220"
          rx="16"
          fill={zone2Color}
          fillOpacity="0.045"
          stroke={zone2Color}
          strokeOpacity="0.22"
        />
        <text
          x="542"
          y="114"
          fill="#94a3b8"
          fontSize="13"
          fontFamily="JetBrains Mono Variable, monospace"
          letterSpacing="2"
        >
          ZONA 02
        </text>
        {!compact ? (
          <text x="542" y="134" fill="#475569" fontSize="9" letterSpacing="1.6">
            CÓMPUTO / REDES / SERVIDORES
          </text>
        ) : null}
        <path
          d="M542 150h120"
          stroke={zone2Color}
          strokeOpacity="0.35"
          strokeWidth="1"
          strokeDasharray="2 6"
        />
      </g>

      {/* Área de puestos */}
      <rect
        x="72"
        y="326"
        width="856"
        height="226"
        rx="16"
        fill="#08121d"
        fillOpacity="0.45"
        stroke="#143044"
        strokeOpacity="0.8"
      />
      <text
        x="96"
        y="354"
        fill="#64748b"
        fontSize="11"
        fontFamily="JetBrains Mono Variable, monospace"
        letterSpacing="2.4"
      >
        PUESTOS DE TRABAJO
      </text>
      {!compact ? (
        <text x="96" y="371" fill="#3f4f63" fontSize="9" letterSpacing="1.4">
          BANCOS 01-04 · CAPACIDAD 20 PERSONAS
        </text>
      ) : null}

      {/* Rack de red */}
      <g>
        <rect x="848" y="112" width="60" height="150" rx="8" fill="#0a1622" stroke="#1e3a4a" />
        {[0, 1, 2, 3].map((index) => (
          <g key={index}>
            <rect
              x="856"
              y={124 + index * 32}
              width="44"
              height="20"
              rx="3"
              fill="#0f2233"
              stroke="#1e4a5a"
            />
            <circle cx="894" cy={134 + index * 32} r="2" fill="#34d399" opacity="0.8" />
            <circle cx="887" cy={134 + index * 32} r="2" fill="#22d3ee" opacity="0.55" />
          </g>
        ))}
        {!compact ? (
          <text
            x="878"
            y="276"
            textAnchor="middle"
            fill="#475569"
            fontSize="8"
            fontFamily="JetBrains Mono Variable, monospace"
            letterSpacing="1.6"
          >
            RACK
          </text>
        ) : null}
      </g>

      {/* Red lógica desde el medidor */}
      <g opacity="0.35" stroke="#164e63" strokeWidth="1" strokeDasharray="3 7">
        <path d="M500 330 L255 215" />
        <path d="M500 330 L745 215" />
        <path d="M500 330 L230 465" />
        <path d="M500 330 L800 465" />
      </g>

      {/* Puerta y ruta de acceso */}
      <rect x="150" y="576" width="100" height="12" fill="#050911" />
      <path
        d="M150 582 A100 100 0 0 1 250 482"
        stroke="#1e3a4a"
        fill="none"
        strokeDasharray="3 5"
      />
      {!compact ? (
        <text x="200" y="612" textAnchor="middle" fill="#334155" fontSize="8" letterSpacing="2">
          ACCESO
        </text>
      ) : null}

      {/* Rosa de los vientos y escala */}
      {!compact ? (
        <g opacity="0.55">
          <circle cx="918" cy="530" r="20" fill="none" stroke="#1e3a4a" />
          <path d="M918 514v32M902 530h32" stroke="#334155" strokeWidth="1" />
          <text x="918" y="509" textAnchor="middle" fill="#475569" fontSize="8">
            N
          </text>
          <path d="M820 548h60M820 544v8M880 544v8" stroke="#334155" />
          <text x="850" y="565" textAnchor="middle" fill="#475569" fontSize="8">
            0 · 1 · 2 m
          </text>
        </g>
      ) : null}

      {/* Puestos */}
      {locations
        .filter((location) => location.type === 'WORKSTATION')
        .map((location) => {
          const color = STATUS_COLOR[location.status];
          const display = primaryDisplay(location);
          const selected = selectedCode === location.code;

          return (
            <g key={location.id}>
              <rect
                x={location.x - 70}
                y={location.y - 6}
                width="140"
                height="48"
                rx="10"
                fill="#0a1724"
                stroke={selected ? '#e2e8f0' : '#1e3a4a'}
                strokeWidth={selected ? 1.6 : 1}
              />
              <rect
                x={location.x - 24}
                y={location.y - 42}
                width="48"
                height="28"
                rx="4"
                fill="#08111c"
                stroke={color}
                strokeOpacity="0.5"
              />
              <line
                x1={location.x - 15}
                y1={location.y - 28}
                x2={location.x + 15}
                y2={location.y - 28}
                stroke={color}
                strokeOpacity="0.7"
                strokeWidth="2"
              />
              <circle cx={location.x} cy={location.y + 60} r="11" fill="#0b1a27" stroke="#1e3a4a" />
              <circle cx={location.x} cy={location.y + 18} r="4" fill={color} />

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
                  x={location.x - 38}
                  y={location.y - 78}
                  width="76"
                  height="24"
                  rx="7"
                  fill="#071019"
                  stroke={selected ? '#e2e8f0' : color}
                  strokeOpacity={selected ? 1 : 0.55}
                />
                <text
                  x={location.x - 26}
                  y={location.y - 62}
                  fill="#e2e8f0"
                  fontSize="9"
                  fontFamily="JetBrains Mono Variable, monospace"
                  fontWeight="600"
                >
                  {location.code}
                </text>
                <text
                  x={location.x + 28}
                  y={location.y - 62}
                  textAnchor="end"
                  fill={color}
                  fontSize="9"
                  fontFamily="JetBrains Mono Variable, monospace"
                >
                  {display.value ?? '--'}
                </text>
                <title>
                  {location.name}: {display.value ?? '--'} {display.unit} ·{' '}
                  {statusLabel(location.status)}
                </title>
              </g>
            </g>
          );
        })}

      {/* Zonas ambientales */}
      {locations
        .filter((location) => location.type === 'ZONE')
        .map((location) => {
          const color = STATUS_COLOR[location.status];
          const display = primaryDisplay(location);
          const selected = selectedCode === location.code;

          return (
            <g
              key={location.id}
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
              <circle cx={location.x} cy={location.y} r="46" fill={color} opacity="0.05" />
              <circle cx={location.x} cy={location.y} r="28" fill={color} opacity="0.08" />
              <circle
                cx={location.x}
                cy={location.y}
                r="20"
                fill="none"
                stroke={color}
                strokeOpacity="0.35"
                strokeDasharray="2 4"
              />
              <circle cx={location.x} cy={location.y} r="6" fill={color} filter="url(#plan-glow)" />
              <circle
                cx={location.x}
                cy={location.y}
                r="13"
                fill="none"
                stroke={color}
                strokeOpacity="0.4"
                className="animate-pulse-slow"
              />

              <rect
                x={location.x - 58}
                y={location.y + 34}
                width="116"
                height="42"
                rx="10"
                fill="#071019"
                stroke={selected ? '#e2e8f0' : color}
                strokeOpacity={selected ? 1 : 0.5}
              />
              <text
                x={location.x}
                y={location.y + 51}
                textAnchor="middle"
                fill="#e2e8f0"
                fontSize="14"
                fontFamily="JetBrains Mono Variable, monospace"
                fontWeight="700"
              >
                {display.value !== undefined ? formatNumber(display.value, 1) : '--'}
                <tspan fill={color} fontSize="9">
                  {' '}
                  {display.unit}
                </tspan>
              </text>
              <text
                x={location.x}
                y={location.y + 66}
                textAnchor="middle"
                fill="#64748b"
                fontSize="8"
                fontFamily="JetBrains Mono Variable, monospace"
              >
                {display.secondary ?? location.code}
              </text>
              <title>
                {location.name}: {display.value ?? '--'} {display.unit} ·{' '}
                {statusLabel(location.status)}
              </title>
            </g>
          );
        })}

      {/* Medidor general */}
      {locations
        .filter((location) => location.type === 'LAB')
        .map((location) => {
          const color = STATUS_COLOR[location.status];
          const display = primaryDisplay(location);
          const selected = selectedCode === location.code;

          return (
            <g
              key={location.id}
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
              <circle cx={location.x} cy={location.y} r="34" fill={color} opacity="0.06" />
              <circle
                cx={location.x}
                cy={location.y}
                r="25"
                fill="#071019"
                stroke={selected ? '#e2e8f0' : color}
                strokeWidth="1.5"
              />
              <path
                d="M500 318l8 14h-5l8 14-14-9v-8l-8-11z"
                transform={`translate(${location.x - 500} ${location.y - 330})`}
                fill={color}
              />
              <text
                x={location.x}
                y={location.y + 44}
                textAnchor="middle"
                fill="#64748b"
                fontSize="8"
                fontFamily="JetBrains Mono Variable, monospace"
                letterSpacing="1.6"
              >
                MEDIDOR
              </text>
              <text
                x={location.x}
                y={location.y + 58}
                textAnchor="middle"
                fill={color}
                fontSize="10"
                fontFamily="JetBrains Mono Variable, monospace"
                fontWeight="600"
              >
                {display.value !== undefined ? formatNumber(display.value, 0) : '--'} W
              </text>
              <title>
                {location.name}: {display.value ?? '--'} W · {statusLabel(location.status)}
              </title>
            </g>
          );
        })}

      {!compact ? (
        <text
          x="500"
          y="67"
          textAnchor="middle"
          fill="#334155"
          fontSize="8"
          fontFamily="JetBrains Mono Variable, monospace"
          letterSpacing="3"
        >
          CIBERLAB · ELECTRONICS LAB · PLANTA ESQUEMÁTICA
        </text>
      ) : null}
    </svg>
  );
}
