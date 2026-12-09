import type { H3Event } from 'h3'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import type { Database } from '~/db.types'

// A backend client that acts as the user who sent this request. The browser
// sends its session JWT as `Authorization: Bearer <token>`, and every query
// through this client runs as that user, so RLS decides what it can touch.
export function userBackend(event: H3Event) {
  const header = getHeader(event, 'authorization') ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token) throw createError({ statusCode: 401, message: 'Sign in first.' })

  const url = process.env.AMPLIFY_BACKEND_URL
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
  if (!url || !key) {
    throw createError({ statusCode: 500, message: 'The Amplify backend variables are not set. Start the app with `aws amplifygen3 local run`.' })
  }

  return createClient<Database>(url, key, { webTokenProvider: () => token })
}

// Turn a data API error into an HTTP error for the browser.
export function backendError(error: { message: string, code?: string }) {
  const statusCode = error.code === 'invalid_credential' ? 401 : 403
  return createError({ statusCode, message: error.message })
}
