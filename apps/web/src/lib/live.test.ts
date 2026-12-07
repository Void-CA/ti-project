import { describe, expect, it } from 'vitest';
import { liveState, streamTone } from './live';

const now = new Date('2026-12-06T18:00:00.000Z');
const ago = (seconds: number) => new Date(now.getTime() - seconds * 1000).toISOString();

describe('estado global de la vista en vivo', () => {
  it('esta en vivo dentro de los primeros 15 s', () => {
    expect(liveState(false, ago(0), now)).toBe('live');
    expect(liveState(false, ago(15), now)).toBe('live');
  });

  it('pasa a con retraso entre 15 y 60 s', () => {
    expect(liveState(false, ago(16), now)).toBe('delayed');
    expect(liveState(false, ago(60), now)).toBe('delayed');
  });

  it('queda sin datos despues de 60 s o sin timestamp', () => {
    expect(liveState(false, ago(61), now)).toBe('stale');
    expect(liveState(false, null, now)).toBe('stale');
    expect(liveState(false, ago(60 * 60), now)).toBe('stale');
  });

  it('prioriza reconectando cuando falla la API', () => {
    expect(liveState(true, ago(0), now)).toBe('reconnecting');
    expect(liveState(true, ago(120), now)).toBe('reconnecting');
  });
});

describe('frescura de un flujo', () => {
  it('marca al dia, con retraso o sin datos', () => {
    expect(streamTone({ ts: ago(5) }, now)).toBe('live');
    expect(streamTone({ ts: ago(16) }, now)).toBe('delayed');
    expect(streamTone({ ts: ago(61) }, now)).toBe('stale');
    expect(streamTone({ ts: null }, now)).toBe('stale');
  });

  it('trata un timestamp futuro como ahora por skew de reloj', () => {
    expect(streamTone({ ts: new Date(now.getTime() + 60_000).toISOString() }, now)).toBe('live');
  });
});
