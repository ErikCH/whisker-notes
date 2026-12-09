import type { NewNote, Note } from '~/types'

// Storage layer. Everything about where notes and photos live is in this file.
// Right now notes go to localStorage and photos are downscaled to data URLs,
// so nothing leaves the browser.

const STORAGE_KEY = 'whisker-notes:v1'
const MAX_PHOTO_EDGE = 900

const seedNotes: Note[] = [
  {
    id: 'seed-1',
    catName: 'Biscuit',
    title: 'Knocked the plant off the shelf again',
    body: 'Third time this week. Moved the pothos to the top of the bookcase. She was up there within an hour.',
    photoUrl: null,
    photoAlt: null,
    createdAt: '2026-12-05T08:12:00.000Z',
  },
  {
    id: 'seed-2',
    catName: 'Mochi',
    title: 'Vet checkup',
    body: 'Weighed 4.6 kg. Vet says cut back on the treats. Next booster is due in March.',
    photoUrl: null,
    photoAlt: null,
    createdAt: '2026-12-03T17:40:00.000Z',
  },
  {
    id: 'seed-3',
    catName: 'Biscuit',
    title: 'New favorite spot',
    body: 'The cardboard box from the monitor delivery. The expensive cat bed sits empty next to it.',
    photoUrl: null,
    photoAlt: null,
    createdAt: '2026-11-29T20:05:00.000Z',
  },
]

const notes = ref<Note[]>([])
const loaded = ref(false)

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes.value))
  }
  catch {
    throw new Error('Your browser storage is full. Delete a few notes with photos and try again.')
  }
}

async function photoToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_PHOTO_EDGE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.82)
}

export function useNotes() {
  async function load() {
    if (loaded.value) return
    const saved = localStorage.getItem(STORAGE_KEY)
    notes.value = saved ? JSON.parse(saved) : structuredClone(seedNotes)
    loaded.value = true
  }

  async function addNote(input: NewNote) {
    const note: Note = {
      id: crypto.randomUUID(),
      catName: input.catName.trim(),
      title: input.title.trim(),
      body: input.body.trim(),
      photoUrl: input.photo ? await photoToDataUrl(input.photo) : null,
      photoAlt: input.photo ? input.photoAlt.trim() : null,
      createdAt: new Date().toISOString(),
    }
    notes.value = [note, ...notes.value]
    try {
      persist()
    }
    catch (error) {
      notes.value = notes.value.filter(n => n.id !== note.id)
      throw error
    }
  }

  async function removeNote(id: string) {
    notes.value = notes.value.filter(n => n.id !== id)
    persist()
  }

  return {
    notes: readonly(notes),
    loaded: readonly(loaded),
    load,
    addNote,
    removeNote,
  }
}
