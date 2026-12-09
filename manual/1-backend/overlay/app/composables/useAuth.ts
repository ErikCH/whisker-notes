interface SignedInUser {
  id: string
  name: string | null
  email: string | null
}

const user = ref<SignedInUser | null>(null)
const ready = ref(false)

export function useAuth() {
  // Reads the session. After GitHub sends the user back, creating the client on
  // this root page finishes the sign-in, so this sees the new session.
  async function init() {
    if (ready.value) return
    const { data } = await backend().auth.getSession()
    const sessionUser = data.session?.user
    user.value = sessionUser
      ? { id: sessionUser.id, name: sessionUser.name ?? null, email: sessionUser.email ?? null }
      : null
    ready.value = true
  }

  async function signInWithGitHub() {
    const { data, error } = await backend().auth.signIn.social({
      provider: 'github',
      callbackURL: `${location.origin}/`,
    })
    if (error) throw new Error(error.message ?? 'GitHub sign-in failed.')
    if (data?.url) location.assign(data.url)
  }

  async function signOut() {
    await backend().auth.signOut()
    user.value = null
  }

  // The short-lived JWT our own server routes forward to the backend, so they
  // run as this user and row-level security applies.
  async function accessToken() {
    const { data } = await backend().auth.getSession()
    const token = data.session?.access_token
    if (!token) throw new Error('Sign in first.')
    return token
  }

  return {
    user: readonly(user),
    ready: readonly(ready),
    init,
    signInWithGitHub,
    signOut,
    accessToken,
  }
}
