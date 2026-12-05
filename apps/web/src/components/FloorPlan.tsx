import type { LocationSummary, Status } from '@ciberlab/contracts';
import { cn } from '@/lib/cn';
import { formatNumber, statusLabel } from '@/lib/format';

const STATUS_COLOR: Record<Status, string> = {
  NORMAL: '#1B7F4B',
  INFO: '#2B6FA8',
  WARNING: '#B26A00',
  CRITICAL: '#C03A3A',
};

const BORDER_COLOR: Record<Status, string> = {
  NORMAL: '#CFDDE7',
  INFO: '#B6D3EA',
  WARNING: '#F2D69B',
  CRITICAL: '#F3BFBF',
};

const BRAND = '#3D97BC';
const CREAM = '#FFFBD5';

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
  /** Las tres líneas se calculan sobre la altura real para que nunca se salgan. */
  const titleY = y + height * 0.3;
  const primaryY = y + height * 0.63;
  const secondaryY = y + height * 0.87;

  return (
    <g
      className={cn(
        'group transition-opacity duration-300 ease-soft',
        onSelect ? 'cursor-pointer' : undefined,
      )}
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
      {selected ? (
        <rect
          x={x - 2}
          y={y - 2}
          width={width + 4}
          height={height + 4}
          rx="6"
          fill="none"
          stroke={BRAND}
          strokeOpacity="0.32"
          strokeWidth="3"
        />
      ) : null}
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx="7"
        fill="#FFFFFF"
        stroke={selected ? BRAND : BORDER_COLOR[location.status]}
        strokeWidth={selected ? 2 : 1}
        filter="url(#fp-card-shadow)"
      />
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx="7"
        fill={BRAND}
        className="pointer-events-none opacity-0 transition-opacity duration-300 ease-soft group-hover:opacity-[0.07]"
      />
      <rect
        x={x}
        y={y + 1}
        width="4"
        height={height - 2}
        rx="2"
        fill={STATUS_COLOR[location.status]}
      />
      {selected ? (
        <rect x={x + width - 4} y={y + 1} width="4" height={height - 2} rx="2" fill={CREAM} />
      ) : null}
      <text
        x={x + 12}
        y={titleY}
        fill="#4B6876"
        fontSize="10.5"
        fontFamily="Chillax, 'Inter Variable', system-ui, sans-serif"
      >
        {values.title}
      </text>
      <text
        x={x + 12}
        y={primaryY}
        fill="#17303D"
        fontSize="14"
        fontFamily="Toreno, ui-monospace, monospace"
      >
        {values.primary}
      </text>
      <text
        x={x + 12}
        y={secondaryY}
        fill="#7C93A0"
        fontSize="9.5"
        fontFamily="Chillax, 'Inter Variable', system-ui, sans-serif"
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
      <defs>
        <filter id="fp-card-shadow" x="-15%" y="-25%" width="130%" height="160%">
          <feDropShadow
            dx="0"
            dy="1.6"
            stdDeviation="1.8"
            floodColor="#94A8B6"
            floodOpacity="0.38"
          />
        </filter>
        <linearGradient id="fp-floor" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFDF2" />
          <stop offset="100%" stopColor="#FBF6DE" />
        </linearGradient>
      </defs>

      <rect width="1000" height="620" fill="#F6FAFC" />

      {/* Muros exteriores */}
      <rect
        x="50"
        y="50"
        width="900"
        height="500"
        fill="url(#fp-floor)"
        stroke="#C4D8E4"
        strokeWidth="2"
      />

      {/* Ventanas superiores */}
      {[170, 390, 610].map((x) => (
        <g key={x}>
          <line x1={x} y1="50" x2={x + 130} y2="50" stroke="#3D97BC" strokeWidth="5" />
          <line x1={x + 8} y1="44" x2={x + 8} y2="56" stroke="#B7C9D4" strokeWidth="1" />
          <line x1={x + 122} y1="44" x2={x + 122} y2="56" stroke="#B7C9D4" strokeWidth="1" />
        </g>
      ))}

      {/* Divisiones */}
      <line x1="500" y1="50" x2="500" y2="310" stroke="#CFDDE7" strokeWidth="1.5" />
      <line x1="50" y1="310" x2="950" y2="310" stroke="#CFDDE7" strokeWidth="1.5" />

      {/* Zona 01 */}
      <rect x="70" y="70" width="410" height="220" rx="10" fill="#F1F8FC" stroke="#C9E0EE" />
      <text
        x="88"
        y="96"
        fill="#17303D"
        fontSize="13"
        fontFamily="Robox Std, Chillax, system-ui, sans-serif"
      >
        Zona 01 · Electrónica
      </text>
      <text x="88" y="113" fill="#7C93A0" fontSize="10">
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
      <rect x="520" y="70" width="410" height="220" rx="10" fill="#F1F8FC" stroke="#C9E0EE" />
      <text
        x="538"
        y="96"
        fill="#17303D"
        fontSize="13"
        fontFamily="Robox Std, Chillax, system-ui, sans-serif"
      >
        Zona 02 · Cómputo
      </text>
      <text x="538" y="113" fill="#7C93A0" fontSize="10">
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
      <rect x="850" y="86" width="64" height="130" rx="2" fill="#F6FAFC" stroke="#B7C9D4" />
      {[0, 1, 2, 3].map((index) => (
        <g key={index}>
          <rect
            x="858"
            y={96 + index * 28}
            width="48"
            height="20"
            rx="1"
            fill="#DEE8EF"
            stroke="#CFDDE7"
          />
          <circle cx="896" cy={106 + index * 28} r="1.8" fill="#1B7F4B" />
        </g>
      ))}
      <text x="882" y="230" textAnchor="middle" fill="#7C93A0" fontSize="9">
        Rack
      </text>

      {/* Puestos de trabajo */}
      <rect x="70" y="330" width="860" height="200" rx="10" fill="#F1F8FC" stroke="#C9E0EE" />
      <text
        x="88"
        y="356"
        fill="#17303D"
        fontSize="13"
        fontFamily="Robox Std, Chillax, system-ui, sans-serif"
      >
        Puestos de trabajo
      </text>
      <text x="88" y="373" fill="#7C93A0" fontSize="10">
        P01 a P04 · capacidad autorizada: 20 personas
      </text>

      {workstations.map((location) => (
        <g key={location.id} className="transition-opacity duration-300 ease-soft">
          <rect
            x={location.x - 62}
            y={location.y - 4}
            width="124"
            height="36"
            rx="7"
            fill="#FFFFFF"
            stroke={selectedCode === location.code ? BRAND : '#CFDDE7'}
            strokeWidth={selectedCode === location.code ? 2 : 1}
            filter="url(#fp-card-shadow)"
          />
          <rect
            x={location.x - 20}
            y={location.y - 26}
            width="40"
            height="16"
            rx="3"
            fill="#FFFBD5"
            stroke="#E9DFA4"
          />
          <line
            x1={location.x - 12}
            y1={location.y - 18}
            x2={location.x + 12}
            y2={location.y - 18}
            stroke="#C9B96A"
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
          className={cn(
            'group transition-opacity duration-300 ease-soft',
            onSelect ? 'cursor-pointer' : undefined,
          )}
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
          {selectedCode === lab.code ? (
            <rect
              x={lab.x - 80}
              y={lab.y - 40}
              width="160"
              height="42"
              rx="5"
              fill="none"
              stroke={BRAND}
              strokeOpacity="0.32"
              strokeWidth="3"
            />
          ) : null}
          <rect
            x={lab.x - 78}
            y={lab.y - 38}
            width="156"
            height="38"
            rx="3"
            fill="#F6FAFC"
            stroke={selectedCode === lab.code ? BRAND : BORDER_COLOR[lab.status]}
            strokeWidth={selectedCode === lab.code ? 2 : 1}
          />
          <rect
            x={lab.x - 78}
            y={lab.y - 38}
            width="156"
            height="38"
            rx="3"
            fill={BRAND}
            className="pointer-events-none opacity-0 transition-opacity duration-300 ease-soft group-hover:opacity-[0.07]"
          />
          <rect
            x={lab.x - 78}
            y={lab.y - 38}
            width="4"
            height="38"
            fill={STATUS_COLOR[lab.status]}
          />
          {selectedCode === lab.code ? (
            <rect x={lab.x + 74} y={lab.y - 38} width="4" height="38" fill={CREAM} />
          ) : null}
          {lab.status === 'CRITICAL' ? (
            <circle
              cx={lab.x + 66}
              cy={lab.y - 28}
              r="3"
              fill="#C03A3A"
              className="animate-pulse"
            />
          ) : null}
          <text
            x={lab.x - 66}
            y={lab.y - 23}
            fill="#4B6876"
            fontSize="10"
            fontFamily="Chillax, 'Inter Variable', system-ui, sans-serif"
          >
            Medidor general
          </text>
          <text
            x={lab.x - 66}
            y={lab.y - 10}
            fill="#17303D"
            fontSize="11"
            fontFamily="Toreno, ui-monospace, monospace"
          >
            {lab.values.POWER !== undefined ? `${formatNumber(lab.values.POWER, 0)} W` : '—'}
          </text>
        </g>
      ) : null}

      {/* Acceso */}
      <line x1="430" y1="550" x2="530" y2="550" stroke="#EDF3F7" strokeWidth="7" />
      <path
        d="M430 550 A100 100 0 0 1 530 450"
        fill="none"
        stroke="#B7C9D4"
        strokeDasharray="4 4"
      />
      <text x="480" y="580" textAnchor="middle" fill="#7C93A0" fontSize="10">
        Acceso
      </text>

      {/* Nota de escala */}
      <text x="938" y="540" textAnchor="end" fill="#7C93A0" fontSize="9">
        Esquema sin escala
      </text>
    </svg>
  );
}
