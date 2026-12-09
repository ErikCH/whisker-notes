import { createClient } from '@aws-amplifygen3/backend-client-js'
// Generated from the database by `aws amplifygen3 local gen-types`. Rerun it after each migration.
import type { Database } from '~/db.types'

let client: ReturnType<typeof createClient<Database>> | undefined

// One Amplify backend client per browser tab. Only call this from browser code
// (onMounted, event handlers). A server-rendered page has no browser session.
export function backend() {
  if (!client) {
    const { amplifyBackendUrl: url, amplifyBackendPublishableKey: key } = useRuntimeConfig().public
    client = createClient<Database>(url, key)
  }
  return client
}
