import type { LiveStreamDto } from '@ciberlab/contracts';
import { ageSeconds } from './format';

/** Umbrales de frescura pensados para una ingesta cada 5 s. */
export const FRESH_SECONDS = 15;
export const STALE_SECONDS = 60;

export type LiveState = 'live' | 'delayed' | 'stale' | 'reconnecting';
export type StreamTone = 'live' | 'delayed' | 'stale';

/** Estado global de la vista a partir de la ultima lectura y del error de red. */
export function liveState(isError: boolean, lastReadingAt: string | null, now: Date): LiveState {
  if (isError) return 'reconnecting';
  if (!lastReadingAt) return 'stale';

  const age = ageSeconds(lastReadingAt, now);
  if (age <= FRESH_SECONDS) return 'live';
  if (age <= STALE_SECONDS) return 'delayed';
  return 'stale';
}

/** Frescura de un flujo individual; un flujo sin timestamp nunca esta "en vivo". */
export function streamTone(stream: Pick<LiveStreamDto, 'ts'>, now: Date): StreamTone {
  if (!stream.ts) return 'stale';

  const age = ageSeconds(stream.ts, now);
  if (age <= FRESH_SECONDS) return 'live';
  if (age <= STALE_SECONDS) return 'delayed';
  return 'stale';
}
