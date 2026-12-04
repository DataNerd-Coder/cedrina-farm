export type ApiResult<T = Record<string, unknown>> = { ok: true; data: T } | { ok: false; error: string; fields?: Record<string, string> }

/**
 * POST JSON to a Worker route and normalise the answer. `fallback` handles the
 * call in the browser when there is no Worker behind the page (a static build
 * such as GitHub Pages answers /api/* with its 404 page, not JSON).
 */
export async function post<T = Record<string, unknown>>(
  path: string,
  body: unknown,
  fallback?: () => ApiResult<T>,
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    const text = await res.text().catch(() => '')
    let data: (T & { error?: string; fields?: Record<string, string> }) | null = null
    try {
      data = (text ? JSON.parse(text) : {}) as T & { error?: string; fields?: Record<string, string> }
    } catch {
      data = null
    }
    if (res.ok && data) return { ok: true, data }
    if (fallback && (data === null || res.status === 404 || res.status === 405 || res.status === 501)) return fallback()
    if (data) return { ok: false, error: data.error ?? 'Something went wrong. Try again.', fields: data.fields }
    return { ok: false, error: 'Something went wrong. Try again.' }
  } catch {
    if (fallback) return fallback()
    return { ok: false, error: 'You appear to be offline. Check your connection and try again.' }
  }
}
