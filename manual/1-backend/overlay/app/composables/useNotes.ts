import type { NewNote, Note } from '~/types'
import type { Tables } from '~/db.types'

// Storage layer. Notes now live in the Amplify backend's Postgres database.
// Every query runs as the signed-in user, and row-level security on the notes
// table means each user only ever gets their own rows back.

// The columns we select from notes, typed from the generated schema.
type NoteRow = Pick<Tables<'notes'>, 'id' | 'cat_name' | 'title' | 'body' | 'created_at'>

function toNote(row: NoteRow): Note {
  return {
    id: row.id,
    catName: row.cat_name,
    title: row.title,
    body: row.body,
    photoUrl: null,
    photoAlt: null,
    createdAt: row.created_at,
  }
}

const notes = ref<Note[]>([])
const loaded = ref(false)

export function useNotes() {
  async function load() {
    const { data, error } = await backend()
      .from('notes')
      .select('id, cat_name, title, body, created_at')
      .order('created_at', { ascending: false })
    if (error) throw new Error(error.message)
    notes.value = data.map(toNote)
    loaded.value = true
  }

  async function addNote(input: NewNote) {
    const { data, error } = await backend()
      .from('notes')
      .insert({
        cat_name: input.catName.trim(),
        title: input.title.trim(),
        body: input.body.trim(),
      })
      .select('id, cat_name, title, body, created_at')
      .single()
    if (error) throw new Error(error.message)
    notes.value = [toNote(data), ...notes.value]
  }

  async function removeNote(id: string) {
    const { error } = await backend().from('notes').delete().eq('id', id)
    if (error) throw new Error(error.message)
    notes.value = notes.value.filter(n => n.id !== id)
  }

  return {
    notes: readonly(notes),
    loaded: readonly(loaded),
    load,
    addNote,
    removeNote,
  }
}
