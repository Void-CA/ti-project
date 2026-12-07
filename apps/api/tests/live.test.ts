import { describe, expect, it } from 'vitest';
import {
  buildLiveStreams,
  buildRecentFeed,
  latestStreamTs,
  liveSeries,
  type LiveLatestRow,
  type LiveLocation,
  type LiveRawReading,
} from '../src/lib/live';

const locations: LiveLocation[] = [
  { id: 'lab', code: 'LAB', name: 'Medidor general', type: 'LAB' },
  { id: 'z02', code: 'Z02', name: 'Cómputo', type: 'ZONE' },
  { id: 'z01', code: 'Z01', name: 'Electrónica', type: 'ZONE' },
  { id: 'p01', code: 'P01', name: 'Puesto 01', type: 'WORKSTATION' },
];

const t0 = new Date('2026-12-06T18:00:00.000Z');
const t1 = new Date('2026-12-06T18:00:05.000Z');

let nextId = 1;
function raw(
  locationId: string,
  variable: LiveRawReading['variable'],
  value: number,
  ts: Date,
): LiveRawReading {
  return { id: nextId++, locationId, variable, value, ts };
}

describe('construccion de flujos en vivo', () => {
  it('incluye todas las combinaciones ubicacion/variable, incluso sin datos', () => {
    const streams = buildLiveStreams(locations, [], []);

    expect(streams.map((stream) => `${stream.locationCode}:${stream.variable}`)).toEqual([
      'Z01:TEMPERATURE',
      'Z01:HUMIDITY',
      'Z02:TEMPERATURE',
      'Z02:HUMIDITY',
      'P01:OCCUPANCY',
      'LAB:POWER',
    ]);
    expect(streams.every((stream) => stream.value === null)).toBe(true);
    expect(streams.every((stream) => stream.ts === null)).toBe(true);
    expect(streams.every((stream) => stream.series.length === 0)).toBe(true);
  });

  it('usa la ultima fila del rollup cuando no hay crudo mas nuevo', () => {
    const latest: LiveLatestRow[] = [
      { locationId: 'z01', variable: 'TEMPERATURE', last: 23.44, lastTs: t0 },
    ];
    const readings = [raw('z01', 'TEMPERATURE', 23.2, new Date(t0.getTime() - 5_000))];

    const stream = buildLiveStreams(locations, latest, readings).find(
      (item) => item.locationId === 'z01' && item.variable === 'TEMPERATURE',
    );

    expect(stream?.value).toBe(23.4);
    expect(stream?.ts).toBe(t0.toISOString());
  });

  it('prefiere el crudo mas nuevo que el ultimo rollup', () => {
    const latest: LiveLatestRow[] = [
      { locationId: 'z01', variable: 'TEMPERATURE', last: 22, lastTs: t0 },
    ];
    const readings = [raw('z01', 'TEMPERATURE', 25.16, t1)];

    const stream = buildLiveStreams(locations, latest, readings).find(
      (item) => item.locationId === 'z01' && item.variable === 'TEMPERATURE',
    );

    expect(stream?.value).toBe(25.2);
    expect(stream?.ts).toBe(t1.toISOString());
    expect(stream?.series).toEqual([{ ts: t1.toISOString(), value: 25.2 }]);
  });

  it('redondea cada variable segun su metadata', () => {
    const readings = [raw('p01', 'OCCUPANCY', 3.4, t0), raw('lab', 'POWER', 812.6, t0)];

    const streams = buildLiveStreams(locations, [], readings);
    const occupancy = streams.find((item) => item.variable === 'OCCUPANCY');
    const power = streams.find((item) => item.variable === 'POWER');

    expect(occupancy?.value).toBe(3);
    expect(power?.value).toBe(813);
  });

  it('calcula lastReadingAt como el timestamp maximo', () => {
    const readings = [raw('z01', 'TEMPERATURE', 22, t0), raw('lab', 'POWER', 800, t1)];
    const streams = buildLiveStreams(locations, [], readings);

    expect(latestStreamTs(streams)).toBe(t1.toISOString());
    expect(latestStreamTs(buildLiveStreams(locations, [], []))).toBeNull();
  });
});

describe('series agregadas de la ventana corta', () => {
  it('promedia temperatura entre zonas y suma ocupacion', () => {
    const readings = [
      raw('z01', 'TEMPERATURE', 22, t0),
      raw('z02', 'TEMPERATURE', 26, t0),
      raw('p01', 'OCCUPANCY', 4, t0),
    ];

    const series = liveSeries(readings);

    expect(series.TEMPERATURE).toEqual([{ ts: t0.toISOString(), value: 24 }]);
    expect(series.OCCUPANCY).toEqual([{ ts: t0.toISOString(), value: 4 }]);
    expect(series.POWER).toEqual([]);
  });
});

describe('feed de lecturas', () => {
  it('convierte las filas con ubicacion y redondea', () => {
    const feed = buildRecentFeed([
      {
        id: 7,
        variable: 'TEMPERATURE',
        value: 23.46,
        ts: t0,
        location: { code: 'Z01', name: 'Electrónica' },
      },
    ]);

    expect(feed).toEqual([
      {
        id: 7,
        locationCode: 'Z01',
        locationName: 'Electrónica',
        variable: 'TEMPERATURE',
        value: 23.5,
        unit: '\u00b0C',
        ts: t0.toISOString(),
      },
    ]);
  });
});
