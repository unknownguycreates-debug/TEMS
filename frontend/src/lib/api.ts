/** True when the website runs with the Spring Boot backend. The public demo runs without it and keeps everything in the browser. */
export const BACKEND = import.meta.env.VITE_BACKEND === '1'

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const cookie = (name: string) => document.cookie.split('; ').find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1) ?? ''

/** Sends one request. A refusal becomes an ApiError with a message that can be shown as it is. */
export async function api<T = void>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  // A file upload sets its own content type.
  const form = body instanceof FormData
  let response: Response
  try {
    // Signing out removes the token that every change needs. Any read brings a new one.
    if (method !== 'GET' && !cookie('XSRF-TOKEN')) await fetch('/api/auth/me')
    response = await fetch(`/api${path}`, {
      method,
      headers: { ...(!form && { 'Content-Type': 'application/json' }), 'X-XSRF-TOKEN': decodeURIComponent(cookie('XSRF-TOKEN')) },
      body: body === undefined ? undefined : form ? body : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'The portal could not be reached. Check your connection and try again.')
  }
  const text = await response.text()
  let data: unknown
  try {
    data = text ? JSON.parse(text) : undefined
  } catch {
    data = undefined // Not from the backend, for example an error page of the server in front of it.
  }
  if (response.ok) return data as T
  throw new ApiError(response.status, (data as { error?: string } | undefined)?.error ?? 'The portal is not answering right now. Try again in a minute.')
}

export const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.')
