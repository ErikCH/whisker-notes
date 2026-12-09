import type { NewNote, Note } from '~/types'
import type { Tables } from '~/db.types'

// Storage layer. Notes live in the Amplify backend's Postgres database, and
// photos live in the S3 bucket from the Amplify S3 integration. The browser
// never gets AWS credentials: our server routes check the user against the
// files table (RLS) and hand back short-lived presigned URLs.

// The columns we select from notes, typed from the generated schema.
type NoteRow = Pick<Tables<'notes'>, 'id' | 'cat_name' | 'title' | 'body' | 'photo_file_id' | 'photo_alt' | 'created_at'>

const NOTE_COLUMNS = 'id, cat_name, title, body, photo_file_id, photo_alt, created_at'

function toNote(row: NoteRow, photoUrl: string | null = null): Note {
  return {
    id: row.id,
    catName: row.cat_name,
    title: row.title,
    body: row.body,
    photoUrl,
    photoAlt: row.photo_alt,
    photoFileId: row.photo_file_id,
    createdAt: row.created_at,
  }
}

const notes = ref<Note[]>([])
const loaded = ref(false)

export function useNotes() {
  const { accessToken } = useAuth()

  async function authHeaders() {
    return { Authorization: `Bearer ${await accessToken()}` }
  }

  async function viewUrls(fileIds: string[]): Promise<Record<string, string>> {
    if (!fileIds.length) return {}
    return $fetch('/api/photos/view-urls', {
      method: 'POST',
      headers: await authHeaders(),
      body: { fileIds },
    })
  }

  async function uploadPhoto(photo: File): Promise<{ fileId: string, previewUrl: string }> {
    const blob = await downscalePhoto(photo)
    const { fileId, uploadUrl } = await $fetch('/api/photos/upload-url', {
      method: 'POST',
      headers: await authHeaders(),
      body: { contentType: blob.type },
    })
    const upload = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': blob.type },
      body: blob,
    })
    if (!upload.ok) throw new Error(`Photo upload failed (${upload.status}). Check the bucket's CORS rules.`)
    return { fileId, previewUrl: URL.createObjectURL(blob) }
  }

  async function load() {
    const { data, error } = await backend()
      .from('notes')
      .select(NOTE_COLUMNS)
      .order('created_at', { ascending: false })
    if (error) throw new Error(error.message)
    const rows = data
    const urls = await viewUrls(rows.flatMap(r => (r.photo_file_id ? [r.photo_file_id] : [])))
    notes.value = rows.map(r => toNote(r, r.photo_file_id ? urls[r.photo_file_id] ?? null : null))
    loaded.value = true
  }

  async function addNote(input: NewNote) {
    const photo = input.photo ? await uploadPhoto(input.photo) : null
    const { data, error } = await backend()
      .from('notes')
      .insert({
        cat_name: input.catName.trim(),
        title: input.title.trim(),
        body: input.body.trim(),
        photo_file_id: photo?.fileId ?? null,
        photo_alt: photo ? input.photoAlt.trim() : null,
      })
      .select(NOTE_COLUMNS)
      .single()
    if (error) throw new Error(error.message)
    notes.value = [toNote(data, photo?.previewUrl ?? null), ...notes.value]
  }

  async function removeNote(id: string) {
    const note = notes.value.find(n => n.id === id)
    const { error } = await backend().from('notes').delete().eq('id', id)
    if (error) throw new Error(error.message)
    if (note?.photoFileId) {
      await $fetch(`/api/photos/${note.photoFileId}`, { method: 'DELETE', headers: await authHeaders() })
    }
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
