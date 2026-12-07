export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);

  // Fastify rechaza con 400 un cuerpo vacío si declaramos JSON (FST_ERR_CTP_EMPTY_JSON_BODY),
  // así que solo anunciamos el tipo de contenido cuando realmente enviamos datos.
  if (init.body != null && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`/api${path}`, {
    credentials: 'include',
    ...init,
    headers,
  });

  if (!response.ok) {
    let message = response.statusText;
    try {
      const body = (await response.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // Sin cuerpo JSON: se conserva el statusText.
    }
    throw new ApiError(response.status, message || 'Error de comunicación con la API');
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export function exportUrl(params: {
  variable?: string;
  from?: string;
  to?: string;
  locationCode?: string;
}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value);
  }
  const query = search.toString();
  return `/api/export${query ? `?${query}` : ''}`;
}
