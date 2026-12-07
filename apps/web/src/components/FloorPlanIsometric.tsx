import type { LocationSummary, Status } from '@ciberlab/contracts';
import { cn } from '@/lib/cn';
import { formatNumber, statusLabel } from '@/lib/format';

/**
 * Vista isométrica del plano.
 *
 * Proyecta las mismas coordenadas del esquema 2D a un espacio isométrico y
 * levanta cada elemento en volumen. No hay motor 3D ni dependencias: son
 * polígonos SVG ordenados de atrás hacia adelante. Comparte el modelo de
 * datos and la interacción (click/teclado) con la vista plana.
 */

const S = 0.54;
const OX = 336;
const OY = 150;
const W = 900;
const D = 500;
const WALL_H = 108;

const STATUS_COLOR: Record<Status, string> = {
  NORMAL: '#1B7F4B',
  INFO: '#2B6FA8',
  WARNING: '#B26A00',
  CRITICAL: '#C03A3A',
};

const STATUS_TINT: Record<Status, string> = {
  NORMAL: '#E4F5EA',
  INFO: '#E3EFF8',
  WARNING: '#FFF4DB',
  CRITICAL: '#FCE8E8',
};

const BRAND = '#3D97BC';
const CREAM = '#FFFBD5';

function proj(x: number, z: number, y = 0): [number, number] {
  return [OX + (x - z) * 0.866 * S, OY + (x + z) * 0.5 * S - y * S];
}

function poly(...corners: Array<[number, number, number]>): string {
  return corners
    .map(([x, z, y]) => {
      const [px, py] = proj(x, z, y);
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    })
    .join(' ');
}

/** Coordenada del esquema 2D a coordenada de mundo del laboratorio. */
function world(value: number): number {
  return value - 50;
}

type Face = { top: string; front: string; side: string };

const FACES: Record<'structure' | 'plate' | 'cream' | 'brand' | 'zone', Face> = {
  structure: { top: '#F7FBFC', front: '#DCE9F1', side: '#C3D7E4' },
  plate: { top: '#EDF6FA', front: '#CFE2ED', side: '#B4CEDE' },
  cream: { top: '#FFFDEB', front: '#F6E9A8', side: '#E3D284' },
  brand: { top: '#EAF5FA', front: '#C3DEEC', side: '#A6CBE0' },
  zone: { top: '#D8ECF7', front: '#AFD2E5', side: '#8FBBD3' },
};

function Block({
  x,
  z,
  w,
  d,
  h,
  face = 'structure',
  selected,
  accent,
  pulse,
}: {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  face?: keyof typeof FACES;
  selected?: boolean;
  accent?: string;
  pulse?: boolean;
}) {
  const f = FACES[face];
  const edge = selected ? BRAND : 'rgba(183,201,212,0.75)';
  const edgeWidth = selected ? 2.2 : 1;
  const [shadowX, shadowY] = proj(x + w / 2, z + d / 2, 10);
  return (
    <g>
      <ellipse
        cx={shadowX}
        cy={shadowY + 5}
        rx={(w + d) * 0.4}
        ry={(w + d) * 0.17}
        fill="#8FA6B4"
        opacity="0.16"
      />
      <polygon
        points={poly([x, z + d, h], [x + w, z + d, h], [x + w, z + d, 0], [x, z + d, 0])}
        fill={f.front}
        stroke={edge}
        strokeWidth={edgeWidth}
      />
      <polygon
        points={poly([x + w, z, h], [x + w, z + d, h], [x + w, z + d, 0], [x + w, z, 0])}
        fill={f.side}
        stroke={edge}
        strokeWidth={edgeWidth}
      />
      <polygon
        points={poly([x, z, h], [x + w, z, h], [x + w, z + d, h], [x, z + d, h])}
        fill={selected ? '#FFFFFF' : f.top}
        stroke={edge}
        strokeWidth={edgeWidth}
      />
      {accent ? (
        <polygon
          points={poly([x, z + d, h], [x + w, z + d, h], [x + w, z + d, h - 5], [x, z + d, h - 5])}
          fill={accent}
        />
      ) : null}
      {selected ? (
        <polygon
          points={poly([x + w, z, h], [x + w, z + d, h], [x + w, z + d, h - 5], [x + w, z, h - 5])}
          fill={CREAM}
        />
      ) : null}
      {face === 'zone' ? (
        <polygon
          points={poly(
            [x + 14, z + 14, h + 0.4],
            [x + w - 14, z + 14, h + 0.4],
            [x + w - 14, z + d - 14, h + 0.4],
            [x + 14, z + d - 14, h + 0.4],
          )}
          fill="none"
          stroke={CREAM}
          strokeOpacity="1"
          strokeWidth="2.2"
          strokeDasharray="8 6"
        />
      ) : null}
      {pulse ? (
        <circle
          cx={proj(x + w - 8, z + d - 2, h + 6)[0]}
          cy={proj(x + w - 8, z + d - 2, h + 6)[1]}
          r="3"
        >
          <animate attributeName="opacity" values="1;0.2;1" dur="1.6s" repeatCount="indefinite" />
        </circle>
      ) : null}
    </g>
  );
}

function Label({
  x,
  z,
  y,
  width,
  code,
  value,
  secondary,
  status,
  selected,
  onSelect,
}: {
  x: number;
  z: number;
  y: number;
  width: number;
  code: string;
  value: string;
  secondary?: string;
  status: Status;
  selected: boolean;
  onSelect?: () => void;
}) {
  const [px, py] = proj(x, z, y);
  const height = 46;
  const accent = STATUS_COLOR[status];
  const left = px - width / 2;

  return (
    <g
      className={cn(
        'transition-opacity duration-300 ease-soft',
        onSelect ? 'cursor-pointer' : undefined,
      )}
      onClick={onSelect}
      role={onSelect ? 'button' : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onKeyDown={(event) => {
        if (onSelect && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          onSelect();
        }
      }}
    >
      <line
        x1={px}
        y1={py + height / 2}
        x2={px}
        y2={py + height / 2 + 20}
        stroke={selected ? BRAND : '#B7C9D4'}
        strokeWidth="1.2"
        strokeDasharray="3 3"
      />
      <circle cx={px} cy={py + height / 2 + 21} r="2.8" fill={accent}>
        <animate
          attributeName="opacity"
          values={status === 'NORMAL' ? '0.9;0.9;0.9' : '1;0.3;1'}
          dur="2.2s"
          repeatCount="indefinite"
        />
      </circle>
      <rect
        x={left}
        y={py - height / 2}
        width={width}
        height={height}
        rx="8"
        fill={selected ? '#FFFFFF' : '#F9FCFE'}
        stroke={selected ? BRAND : 'rgba(183,201,212,0.8)'}
        strokeWidth={selected ? 2 : 1}
      />
      <rect x={left} y={py - height / 2} width="4" height={height} rx="2" fill={accent} />
      <text
        x={left + 12}
        y={py - 6}
        fill="#3F5A68"
        fontSize="11"
        fontFamily="Chillax, system-ui, sans-serif"
      >
        {code} · {statusLabel(status)}
      </text>
      <text
        x={left + 12}
        y={py + 12}
        fill="#0E2430"
        fontSize="14"
        fontFamily="Toreno, system-ui, sans-serif"
      >
        {value}
      </text>
      {secondary ? (
        <text
          x={left + width - 12}
          y={py + 12}
          textAnchor="end"
          fill="#3F5A68"
          fontSize="10.5"
          fontFamily="Chillax, system-ui, sans-serif"
        >
          {secondary}
        </text>
      ) : null}
      {selected ? (
        <rect
          x={left + width - 4}
          y={py - height / 2}
          width="4"
          height={height}
          rx="2"
          fill={CREAM}
        />
      ) : null}
    </g>
  );
}

function primaryValue(location: LocationSummary): string {
  if (location.type === 'ZONE') {
    const temperature = location.values.TEMPERATURE;
    return temperature !== undefined ? `${formatNumber(temperature, 1)} °C` : '—';
  }
  if (location.type === 'WORKSTATION') {
    const occupancy = location.values.OCCUPANCY;
    return occupancy !== undefined ? `${formatNumber(occupancy, 0)} pers.` : '—';
  }
  const power = location.values.POWER;
  return power !== undefined ? `${formatNumber(power, 0)} W` : '—';
}

/** Segunda lectura de la zona: sin ella el plano 3D perdería la humedad. */
function secondaryValue(location: LocationSummary): string | undefined {
  if (location.type !== 'ZONE') return undefined;
  const humidity = location.values.HUMIDITY;
  return humidity !== undefined ? `${formatNumber(humidity, 0)} % HR` : undefined;
}

export function FloorPlanIsometric({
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
  const geoms: Record<LocationSummary['type'], { w: number; d: number; h: number }> = {
    ZONE: { w: 400, d: 210, h: 9 },
    WORKSTATION: { w: 124, d: 64, h: 26 },
    LAB: { w: 156, d: 64, h: 34 },
  };

  const placed = locations
    .map((location) => {
      const g = geoms[location.type];
      const cx = world(location.x);
      const cz = world(location.y);
      return {
        location,
        x: cx - g.w / 2,
        z: cz - g.d / 2,
        w: g.w,
        d: g.d,
        h: g.h,
        depth: cx + cz,
      };
    })
    .sort((a, b) => a.depth - b.depth);

  const structures = placed.filter((item) => item.location.type !== 'ZONE');
  const zones = placed.filter((item) => item.location.type === 'ZONE');
  const rack = placed.find((item) => item.location.code === 'Z02');

  return (
    <svg
      viewBox="60 60 730 520"
      className={cn('h-auto w-full select-none', className)}
      role="img"
      aria-label="Vista isométrica en volumen del Laboratorio de Cibernética Electrónica"
    >
      <defs>
        <linearGradient id="isoPlanFloor" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFDF2" />
          <stop offset="100%" stopColor="#FBF6DE" />
        </linearGradient>
      </defs>

      {/* Losa y muros traseros */}
      <g className="animate-iso-rise">
        <polygon
          points={poly([0, 0, 10], [W, 0, 10], [W, D, 10], [0, D, 10])}
          fill="url(#isoPlanFloor)"
          stroke="#B7C9D4"
          strokeWidth="1.4"
        />
        <polygon
          points={poly([0, D, 10], [W, D, 10], [W, D, 0], [0, D, 0])}
          fill="#BBD6E5"
          stroke="#B7C9D4"
        />
        <polygon
          points={poly([W, 0, 10], [W, D, 10], [W, D, 0], [W, 0, 0])}
          fill="#9FC3D8"
          stroke="#B7C9D4"
        />
        {[180, 360, 540, 720].map((x) => (
          <line
            key={`grid-x-${x}`}
            x1={proj(x, 0, 10)[0]}
            y1={proj(x, 0, 10)[1]}
            x2={proj(x, D, 10)[0]}
            y2={proj(x, D, 10)[1]}
            stroke="#FFFFFF"
            strokeOpacity="0.6"
          />
        ))}
        {[125, 250, 375].map((z) => (
          <line
            key={`grid-z-${z}`}
            x1={proj(0, z, 10)[0]}
            y1={proj(0, z, 10)[1]}
            x2={proj(W, z, 10)[0]}
            y2={proj(W, z, 10)[1]}
            stroke="#FFFFFF"
            strokeOpacity="0.4"
          />
        ))}
      </g>

      {/* Muros */}
      <g className="animate-iso-rise" style={{ animationDelay: '0.08s' }}>
        <polygon
          points={poly([0, 0, 10], [W, 0, 10], [W, 0, WALL_H], [0, 0, WALL_H])}
          fill="#DCEBF3"
          fillOpacity="0.9"
          stroke="#B7C9D4"
        />
        <polygon
          points={poly([0, 0, 10], [0, D, 10], [0, D, WALL_H], [0, 0, WALL_H])}
          fill="#CCE0EC"
          fillOpacity="0.92"
          stroke="#B7C9D4"
        />
        {/* ventanas */}
        {[110, 330, 550].map((x) => (
          <polygon
            key={`win-${x}`}
            points={poly([x, 0, 46], [x + 130, 0, 46], [x + 130, 0, 84], [x, 0, 84])}
            fill={CREAM}
            fillOpacity="0.9"
          />
        ))}
      </g>

      {/* Plataformas de zona */}
      {zones.map((item, index) => (
        <g
          key={item.location.id}
          className="animate-iso-rise"
          style={{ animationDelay: `${0.16 + index * 0.06}s` }}
        >
          <Block
            x={item.x}
            z={item.z}
            w={item.w}
            d={item.d}
            h={item.h}
            face="zone"
            selected={selectedCode === item.location.code}
            accent={STATUS_COLOR[item.location.status]}
          />
        </g>
      ))}

      {/* Rack de servidores */}
      {rack ? (
        <g className="animate-iso-rise" style={{ animationDelay: '0.3s' }}>
          <Block x={rack.x + rack.w - 78} z={rack.z + 18} w={54} d={64} h={86} face="structure" />
          {[0, 1, 2, 3, 4].map((i) => (
            <circle
              key={i}
              cx={proj(rack.x + rack.w - 26, rack.z + 30 + i * 10, 74)[0]}
              cy={proj(rack.x + rack.w - 26, rack.z + 30 + i * 10, 74)[1]}
              r="1.8"
              fill={i === 4 ? '#B26A00' : '#1B7F4B'}
            >
              <animate
                attributeName="opacity"
                values="1;0.3;1"
                dur={`${1.8 + i * 0.3}s`}
                repeatCount="indefinite"
              />
            </circle>
          ))}
        </g>
      ) : null}

      {/* Puestos y medidor */}
      {structures.map((item, index) => {
        const isDesk = item.location.type === 'WORKSTATION';
        const [tx, ty] = proj(item.x + item.w / 2, item.z + item.d / 2, item.h + 2);
        return (
          <g
            key={item.location.id}
            className={cn(
              'animate-iso-rise transition-opacity duration-300 ease-soft',
              onSelect ? 'cursor-pointer' : undefined,
            )}
            style={{ animationDelay: `${0.34 + index * 0.05}s` }}
            onClick={onSelect ? () => onSelect(item.location.code) : undefined}
            role={onSelect ? 'button' : undefined}
            tabIndex={onSelect ? 0 : undefined}
            onKeyDown={(event) => {
              if (onSelect && (event.key === 'Enter' || event.key === ' ')) {
                event.preventDefault();
                onSelect(item.location.code);
              }
            }}
          >
            <Block
              x={item.x}
              z={item.z}
              w={item.w}
              d={item.d}
              h={item.h}
              face={item.location.type === 'LAB' ? 'cream' : 'structure'}
              selected={selectedCode === item.location.code}
              accent={STATUS_COLOR[item.location.status]}
              pulse={item.location.status === 'CRITICAL'}
            />
            {isDesk ? (
              <Block
                x={item.x + item.w / 2 - 26}
                z={item.z + item.d - 18}
                w={52}
                d={6}
                h={item.h + 18}
                face="brand"
              />
            ) : null}
            <text
              x={tx}
              y={ty - 4}
              textAnchor="middle"
              fill="#3F5A68"
              fontSize="9.5"
              fontFamily="Chillax, system-ui, sans-serif"
            >
              {item.location.code}
            </text>
            <text
              x={tx}
              y={ty + 8}
              textAnchor="middle"
              fill="#0E2430"
              fontSize="12.5"
              fontFamily="Toreno, system-ui, sans-serif"
            >
              {primaryValue(item.location)}
            </text>
            <title>
              {item.location.name}: {primaryValue(item.location)} ·{' '}
              {statusLabel(item.location.status)}
            </title>
          </g>
        );
      })}

      {/* Chips sobre las zonas */}
      {zones.map((item, index) => (
        <g
          key={`label-${item.location.id}`}
          className="animate-fade-up"
          style={{ animationDelay: `${0.55 + index * 0.06}s` }}
        >
          <Label
            x={item.x + item.w / 2}
            z={item.z + item.d / 2}
            y={item.h + 96}
            width={198}
            code={item.location.code}
            value={primaryValue(item.location)}
            secondary={secondaryValue(item.location)}
            status={item.location.status}
            selected={selectedCode === item.location.code}
            onSelect={onSelect ? () => onSelect(item.location.code) : undefined}
          />
        </g>
      ))}

      <g className="animate-iso-rise" style={{ animationDelay: '0.7s' }}>
        <text
          x={proj(W / 2, D + 120, 0)[0]}
          y={proj(W / 2, D + 120, 0)[1]}
          textAnchor="middle"
          fill="#566A77"
          fontSize="11"
          fontFamily="Chillax, system-ui, sans-serif"
        >
          Acceso · esquema volumétrico sin escala
        </text>
      </g>
    </svg>
  );
}
