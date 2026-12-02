/**
 * Escenario isométrico decorativo del laboratorio.
 *
 * Proyección isométrica pura en SVG —sin dependencias— para que el acceso
 * tenga un centro visual con movimiento propio sin cargar un motor 3D.
 * Es puramente decorativo: `aria-hidden`, sin estado ni interacción.
 */

const CX = 282;
const CY = 236;
const S = 1.02;

function P(x: number, z: number, y = 0) {
  return {
    x: CX + (x - z) * 0.866 * S,
    y: CY + (x + z) * 0.5 * S - y * S,
  };
}

function pt(x: number, z: number, y = 0): string {
  const p = P(x, z, y);
  return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
}

type Tone = 'brand' | 'slate' | 'cream';

const TONES: Record<Tone, { top: string; left: string; right: string }> = {
  brand: { top: '#EAF5FA', left: '#C3DEEC', right: '#A9CCE0' },
  slate: { top: '#F7FBFC', left: '#DDE9F0', right: '#C6D7E2' },
  cream: { top: '#FFFDEB', left: '#F7EDB4', right: '#E8DA95' },
};

function Box({
  x,
  z,
  w,
  d,
  h,
  tone = 'slate',
  opacity = 1,
}: {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  tone?: Tone;
  opacity?: number;
}) {
  const c = TONES[tone];
  return (
    <g opacity={opacity}>
      {/* cara frontal (mira a +z) */}
      <polygon
        points={`${pt(x, z + d, h)} ${pt(x + w, z + d, h)} ${pt(x + w, z + d, 0)} ${pt(x, z + d, 0)}`}
        fill={c.left}
      />
      {/* cara lateral (mira a +x) */}
      <polygon
        points={`${pt(x + w, z, h)} ${pt(x + w, z + d, h)} ${pt(x + w, z + d, 0)} ${pt(x + w, z, 0)}`}
        fill={c.right}
      />
      {/* tapa */}
      <polygon
        points={`${pt(x, z, h)} ${pt(x + w, z, h)} ${pt(x + w, z + d, h)} ${pt(x, z + d, h)}`}
        fill={c.top}
      />
    </g>
  );
}

function Chip({
  x,
  z,
  y,
  label,
  value,
  accent,
  delay,
}: {
  x: number;
  z: number;
  y: number;
  label: string;
  value: string;
  accent: string;
  delay: string;
}) {
  const p = P(x, z, y);
  const width = 98;
  const height = 36;
  return (
    <g className="animate-float-y" style={{ animationDelay: delay, animationDuration: '7s' }}>
      <line
        x1={p.x}
        y1={p.y + height / 2}
        x2={p.x}
        y2={p.y + height / 2 + 28}
        stroke={accent}
        strokeWidth="1.2"
        strokeDasharray="3 3"
        opacity="0.55"
      />
      <circle cx={p.x} cy={p.y + height / 2 + 29} r="2.6" fill={accent}>
        <animate attributeName="opacity" values="0.35;1;0.35" dur="2.6s" repeatCount="indefinite" />
      </circle>
      <rect
        x={p.x - width / 2}
        y={p.y - height / 2}
        width={width}
        height={height}
        rx="10"
        fill="#F9FCFE"
        stroke={accent}
        strokeOpacity="0.45"
      />
      <rect
        x={p.x - width / 2}
        y={p.y - height / 2}
        width="4"
        height={height}
        rx="2"
        fill={accent}
      />
      <text
        x={p.x - width / 2 + 12}
        y={p.y - 3}
        fill="#4B6876"
        fontSize="8.5"
        fontFamily="Chillax, system-ui, sans-serif"
      >
        {label}
      </text>
      <text
        x={p.x - width / 2 + 12}
        y={p.y + 12}
        fill="#17303D"
        fontSize="12.5"
        fontFamily="Toreno, system-ui, sans-serif"
      >
        {value}
      </text>
    </g>
  );
}

export function IsoLabScene({ className }: { className?: string }) {
  const gridX = [-72, -36, 0, 36, 72];
  const gridZ = [-64, -32, 0, 32, 64];

  return (
    <svg
      viewBox="76 40 414 348"
      className={className}
      aria-hidden="true"
      role="presentation"
      fill="none"
    >
      <defs>
        <linearGradient id="isoFloor" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F4FAFD" />
          <stop offset="100%" stopColor="#D7E8F1" />
        </linearGradient>
        <radialGradient id="isoGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFBD5" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#FFFBD5" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="282" cy="318" rx="200" ry="56" fill="url(#isoGlow)" />

      <g className="animate-iso-rise" style={{ animationDelay: '0.02s' }}>
        <polygon
          points={`${pt(-104, -74, 6)} ${pt(104, -74, 6)} ${pt(104, 74, 6)} ${pt(-104, 74, 6)}`}
          fill="url(#isoFloor)"
        />
        <polygon
          points={`${pt(-104, 74, 6)} ${pt(104, 74, 6)} ${pt(104, 74, 0)} ${pt(-104, 74, 0)}`}
          fill="#BBD6E5"
        />
        <polygon
          points={`${pt(104, -74, 6)} ${pt(104, 74, 6)} ${pt(104, 74, 0)} ${pt(104, -74, 0)}`}
          fill="#9FC3D8"
        />
        {gridZ.map((g) => (
          <line
            key={`lx${g}`}
            x1={P(-104, g, 6).x}
            y1={P(-104, g, 6).y}
            x2={P(104, g, 6).x}
            y2={P(104, g, 6).y}
            stroke="#ffffff"
            strokeOpacity="0.6"
            strokeWidth="1"
          />
        ))}
        {gridX.map((g) => (
          <line
            key={`lz${g}`}
            x1={P(g, -74, 6).x}
            y1={P(g, -74, 6).y}
            x2={P(g, 74, 6).x}
            y2={P(g, 74, 6).y}
            stroke="#ffffff"
            strokeOpacity="0.35"
            strokeWidth="1"
          />
        ))}
      </g>

      <g className="animate-iso-rise" style={{ animationDelay: '0.1s' }}>
        <polygon
          points={`${pt(-104, -74, 6)} ${pt(104, -74, 6)} ${pt(104, -74, 56)} ${pt(-104, -74, 56)}`}
          fill="#DCEBF3"
          fillOpacity="0.8"
        />
        <polygon
          points={`${pt(-104, -74, 6)} ${pt(-104, 74, 6)} ${pt(-104, 74, 56)} ${pt(-104, -74, 56)}`}
          fill="#CCE0EC"
          fillOpacity="0.85"
        />
        <polygon
          points={`${pt(-72, -74, 24)} ${pt(-16, -74, 24)} ${pt(-16, -74, 48)} ${pt(-72, -74, 48)}`}
          fill="#FFFBD5"
          fillOpacity="0.9"
        />
        <polygon
          points={`${pt(4, -74, 24)} ${pt(60, -74, 24)} ${pt(60, -74, 48)} ${pt(4, -74, 48)}`}
          fill="#FFFBD5"
          fillOpacity="0.6"
        />
      </g>

      <g className="animate-iso-rise" style={{ animationDelay: '0.18s' }}>
        <Box x={-92} z={-62} w={80} d={52} h={9} tone="brand" />
        <Box x={6} z={-62} w={80} d={52} h={9} tone="brand" />
      </g>

      <g className="animate-iso-rise" style={{ animationDelay: '0.28s' }}>
        <Box x={-82} z={-46} w={26} d={14} h={8} tone="slate" />
        <Box x={-80} z={-44} w={14} d={2} h={20} tone="brand" opacity={0.95} />
        <Box x={-46} z={-46} w={26} d={14} h={8} tone="slate" />
        <Box x={-44} z={-44} w={14} d={2} h={20} tone="brand" opacity={0.95} />
      </g>

      <g className="animate-iso-rise" style={{ animationDelay: '0.34s' }}>
        <Box x={46} z={-56} w={24} d={34} h={48} tone="slate" />
        {[0, 1, 2, 3].map((i) => (
          <circle
            key={i}
            cx={P(70, -48 + i * 8, 36 - i * 3).x}
            cy={P(70, -48 + i * 8, 36 - i * 3).y}
            r="1.9"
            fill={i === 3 ? '#B26A00' : '#1B7F4B'}
          >
            <animate
              attributeName="opacity"
              values="1;0.35;1"
              dur={`${2 + i * 0.4}s`}
              repeatCount="indefinite"
            />
          </circle>
        ))}
      </g>

      <g className="animate-iso-rise" style={{ animationDelay: '0.42s' }}>
        <Box x={-78} z={20} w={158} d={26} h={7} tone="slate" />
        <Box x={-64} z={24} w={22} d={14} h={10} tone="cream" />
        <Box x={-22} z={24} w={22} d={14} h={10} tone="cream" />
        <Box x={20} z={24} w={22} d={14} h={10} tone="cream" />
        <Box x={58} z={24} w={22} d={14} h={10} tone="cream" />
      </g>

      <g className="animate-iso-rise" style={{ animationDelay: '0.5s' }}>
        {[
          { x: -88, z: -14, c: '#D98324' },
          { x: 4, z: -14, c: '#2E8FA8' },
          { x: 92, z: 40, c: '#3D97BC' },
        ].map((b) => (
          <g key={`${b.x}-${b.z}`}>
            <line
              x1={P(b.x, b.z, 8).x}
              y1={P(b.x, b.z, 8).y}
              x2={P(b.x, b.z, 30).x}
              y2={P(b.x, b.z, 30).y}
              stroke={b.c}
              strokeWidth="1.5"
              strokeOpacity="0.6"
            />
            <circle cx={P(b.x, b.z, 32).x} cy={P(b.x, b.z, 32).y} r="3.2" fill={b.c}>
              <animate attributeName="r" values="2.6;4;2.6" dur="3s" repeatCount="indefinite" />
            </circle>
          </g>
        ))}
      </g>

      <Chip
        x={-54}
        z={-36}
        y={78}
        label="Temperatura"
        value="22.1 °C"
        accent="#D98324"
        delay="0s"
      />
      <Chip x={44} z={-36} y={72} label="Humedad" value="58.5 %" accent="#2E8FA8" delay="-1.6s" />
      <Chip x={62} z={-54} y={128} label="Consumo" value="400 W" accent="#3D97BC" delay="-3.1s" />
      <Chip
        x={-12}
        z={34}
        y={60}
        label="Ocupación"
        value="3 pers."
        accent="#7C5BC7"
        delay="-2.2s"
      />
    </svg>
  );
}
