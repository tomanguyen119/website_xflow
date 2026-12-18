let csrfToken: string | null = null

export class ApiError extends Error {
  status: number
  data: any
  constructor(status: number, data: any) {
    super(data?.error ?? `http_${status}`)
    this.status = status
    this.data = data
  }
}

async function ensureCsrf(force = false): Promise<string> {
  if (!csrfToken || force) {
    const res = await fetch('/api/auth/csrf', { credentials: 'same-origin' })
    const data = await res.json()
    csrfToken = data.token as string
  }
  return csrfToken!
}

export function resetCsrf() {
  csrfToken = null
}

export async function api<T = any>(url: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase()
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  let body = init.body
  if (init.json !== undefined) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(init.json)
  }
  const mutating = method !== 'GET' && method !== 'HEAD'
  if (mutating && url.startsWith('/api/') && !url.startsWith('/api/public/')) headers.set('X-XSRF-TOKEN', await ensureCsrf())

  let res = await fetch(url, { ...init, method, headers, body, credentials: 'same-origin' })
  if (res.status === 400 && mutating) {
    const clone = res.clone()
    const data = await clone.json().catch(() => null)
    if (data?.error === 'csrf_invalid') {
      headers.set('X-XSRF-TOKEN', await ensureCsrf(true))
      res = await fetch(url, { ...init, method, headers, body, credentials: 'same-origin' })
    }
  }
  const text = await res.text()
  const data = text ? safeJson(text) : null
  if (!res.ok) throw new ApiError(res.status, data)
  return data as T
}

function safeJson(t: string) {
  try {
    return JSON.parse(t)
  } catch {
    return t
  }
}
