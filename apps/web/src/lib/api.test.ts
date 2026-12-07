import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from './api';

function mockFetch(response: Response) {
  const spy = vi.fn().mockResolvedValue(response);
  vi.stubGlobal('fetch', spy);
  return spy;
}

function requestInit(spy: ReturnType<typeof mockFetch>): RequestInit {
  const [, init] = spy.mock.calls[0] as [string, RequestInit];
  return init;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('apiFetch', () => {
  it('no declara JSON cuando la peticion no lleva cuerpo', async () => {
    const fetchSpy = mockFetch(new Response(null, { status: 204 }));

    await apiFetch<void>('/auth/logout', { method: 'POST' });

    const init = requestInit(fetchSpy);
    expect(new Headers(init.headers).has('Content-Type')).toBe(false);
    expect(init.credentials).toBe('include');
  });

  it('declara JSON cuando la peticion lleva cuerpo', async () => {
    const fetchSpy = mockFetch(Response.json({ ok: true }));

    await apiFetch<{ ok: boolean }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@ciberlab.local' }),
    });

    const init = requestInit(fetchSpy);
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
  });

  it('resuelve undefined en respuestas 204', async () => {
    mockFetch(new Response(null, { status: 204 }));

    await expect(apiFetch<void>('/auth/logout', { method: 'POST' })).resolves.toBeUndefined();
  });
});
