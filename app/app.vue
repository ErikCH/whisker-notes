<script setup lang="ts">
import type { NewNote } from '~/types'

const { notes, loaded, load, addNote, removeNote } = useNotes()

const dialog = useTemplateRef('dialog')
const search = ref('')
const activeCat = ref('all')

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
  await withTransition(() => removeNote(id))
  if (activeCat.value !== 'all' && !cats.value.includes(activeCat.value)) activeCat.value = 'all'
}

onMounted(load)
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
      <button class="button button--primary" type="button" @click="dialog?.open()">
        <span aria-hidden="true">+</span> New note
      </button>
    </header>

    <main>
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
    </main>

    <NoteDialog ref="dialog" :cats="cats" :save="handleSave" />
  </div>
</template>
