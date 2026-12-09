<script setup lang="ts">
import type { NewNote } from '~/types'

const { user, ready, init, signInWithGitHub, signOut } = useAuth()
const { notes, loaded, load, addNote, removeNote } = useNotes()

const dialog = useTemplateRef('dialog')
const search = ref('')
const activeCat = ref('all')
const pageError = ref('')

const cats = computed(() => [...new Set(notes.value.map(n => n.catName))].sort())

const visibleNotes = computed(() => {
  const query = search.value.trim().toLowerCase()
  return notes.value.filter((note) => {
    if (activeCat.value !== 'all' && note.catName !== activeCat.value) return false
    if (!query) return true
    return [note.catName, note.title, note.body, note.photoAlt ?? '']
      .some(text => text.toLowerCase().includes(query))
  })
})

// Animate list changes with a view transition where the browser supports it.
async function withTransition(change: () => Promise<void> | void) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!document.startViewTransition || reduceMotion) {
    await change()
    return
  }
  const transition = document.startViewTransition(async () => {
    await change()
    await nextTick()
  })
  await transition.updateCallbackDone
}

async function handleSave(input: NewNote) {
  await withTransition(() => addNote(input))
  activeCat.value = 'all'
}

async function handleDelete(id: string) {
  try {
    await withTransition(() => removeNote(id))
  }
  catch (err) {
    pageError.value = err instanceof Error ? err.message : 'Could not delete that note.'
  }
  if (activeCat.value !== 'all' && !cats.value.includes(activeCat.value)) activeCat.value = 'all'
}

async function handleSignIn() {
  try {
    await signInWithGitHub()
  }
  catch (err) {
    pageError.value = err instanceof Error ? err.message : 'GitHub sign-in failed.'
  }
}

onMounted(async () => {
  try {
    await init()
    if (user.value) await load()
  }
  catch (err) {
    pageError.value = err instanceof Error ? err.message : 'Could not load your notes.'
  }
})
</script>

<template>
  <div class="shell">
    <header class="masthead">
      <div class="brand">
        <img src="/favicon.svg" alt="" width="36" height="36">
        <div>
          <h1>Whisker Notes</h1>
          <p>Everything your cats got up to, in one place.</p>
        </div>
      </div>
      <div v-if="user" class="account">
        <span class="account__name">{{ user.name ?? user.email }}</span>
        <button class="button button--ghost button--small" type="button" @click="signOut">Sign out</button>
        <button class="button button--primary" type="button" @click="dialog?.open()">
          <span aria-hidden="true">+</span> New note
        </button>
      </div>
    </header>

    <p v-if="pageError" class="form-error" role="alert">{{ pageError }}</p>

    <main>
      <p v-if="!ready" class="status">Loading…</p>

      <section v-else-if="!user" class="sign-in" aria-labelledby="sign-in-title">
        <h2 id="sign-in-title">Sign in to see your cats</h2>
        <p>Your notes are private to your account.</p>
        <button class="button button--github" type="button" @click="handleSignIn">
          <svg aria-hidden="true" viewBox="0 0 16 16" width="18" height="18"><path fill="currentColor" d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.92-.89-1.17-.89-1.17-.73-.5.06-.49.06-.49.8.06 1.23.83 1.23.83.72 1.22 1.88.87 2.33.66.07-.52.28-.87.5-1.07-1.77-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0Z" /></svg>
          Sign in with GitHub
        </button>
      </section>

      <template v-else>
        <div class="toolbar">
          <label class="search">
            <span class="visually-hidden">Search notes</span>
            <input v-model="search" type="search" placeholder="Search notes, cats, photos…">
          </label>

          <fieldset v-if="cats.length > 1" class="chips">
            <legend class="visually-hidden">Filter by cat</legend>
            <label class="chip">
              <input v-model="activeCat" type="radio" name="cat" value="all">
              <span>All cats</span>
            </label>
            <label v-for="cat in cats" :key="cat" class="chip">
              <input v-model="activeCat" type="radio" name="cat" :value="cat">
              <span>{{ cat }}</span>
            </label>
          </fieldset>
        </div>

        <p v-if="!loaded" class="status">Loading notes…</p>

        <section v-else-if="visibleNotes.length" class="grid" aria-label="Notes">
          <NoteCard
            v-for="note in visibleNotes"
            :key="note.id"
            :note="note"
            @delete="handleDelete"
          />
        </section>

        <div v-else class="empty">
          <p v-if="notes.length">No notes match that search.</p>
          <template v-else>
            <p>No notes yet. Your cats are suspiciously well behaved.</p>
            <button class="button" type="button" @click="dialog?.open()">Write the first one</button>
          </template>
        </div>
      </template>
    </main>

    <NoteDialog v-if="user" ref="dialog" :cats="cats" :save="handleSave" />
  </div>
</template>
