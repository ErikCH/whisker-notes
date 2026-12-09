<script setup lang="ts">
import type { NewNote } from '~/types'

// Adds a Generate button that asks Bedrock (through /api/alt-text) for alt
// text. The field stays editable, and saving still needs it filled in.

// `save` is a prop instead of an emit so the dialog can await it and show errors.
const props = defineProps<{
  cats: string[]
  save: (note: NewNote) => Promise<void>
}>()

const { accessToken } = useAuth()

const dialogEl = useTemplateRef('dialogEl')
const formEl = useTemplateRef('formEl')

const catName = ref('')
const title = ref('')
const body = ref('')
const photo = ref<File | null>(null)
const photoAlt = ref('')
const previewUrl = ref<string | null>(null)
const saving = ref(false)
const generating = ref(false)
const error = ref('')
const altStatus = ref('')

// Keep aria-invalid in step with :user-invalid, so screen readers only hear
// "invalid" after the user has interacted with a field.
function syncInvalid(event: Event) {
  const field = event.target as HTMLElement
  if (!field.matches('input, textarea')) return
  field.setAttribute('aria-invalid', String(field.matches(':user-invalid')))
}

function onPhotoChange(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0] ?? null
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  photo.value = file
  previewUrl.value = file ? URL.createObjectURL(file) : null
}

function clearPhoto() {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  photo.value = null
  previewUrl.value = null
  photoAlt.value = ''
  altStatus.value = ''
}

function reset() {
  formEl.value?.reset()
  formEl.value?.querySelectorAll('[aria-invalid]').forEach(el => el.setAttribute('aria-invalid', 'false'))
  catName.value = ''
  title.value = ''
  body.value = ''
  error.value = ''
  clearPhoto()
}

async function generateAltText() {
  if (!photo.value) return
  generating.value = true
  error.value = ''
  altStatus.value = 'Writing alt text…'
  try {
    const image = await blobToBase64(await downscalePhoto(photo.value))
    const { altText } = await $fetch<{ altText: string }>('/api/alt-text', {
      method: 'POST',
      headers: { Authorization: `Bearer ${await accessToken()}` },
      body: { image },
    })
    photoAlt.value = altText
    altStatus.value = 'Alt text added. Check it before you save.'
  }
  catch (err) {
    altStatus.value = ''
    // $fetch puts the server's message in err.data; err.message is only the status line.
    const data = (err as { data?: { message?: string } }).data
    error.value = data?.message ?? (err instanceof Error ? err.message : 'Could not generate alt text.')
  }
  finally {
    generating.value = false
  }
}

async function submit() {
  saving.value = true
  error.value = ''
  try {
    await props.save({
      catName: catName.value,
      title: title.value,
      body: body.value,
      photo: photo.value,
      photoAlt: photoAlt.value,
    })
    dialogEl.value?.close()
  }
  catch (err) {
    error.value = err instanceof Error ? err.message : 'Something went wrong saving that note.'
  }
  finally {
    saving.value = false
  }
}

// No light dismiss on purpose: a stray click outside shouldn't throw away a
// half-written note. Esc, Cancel and the close button still close it.
defineExpose({
  open: () => dialogEl.value?.showModal(),
})
</script>

<template>
  <dialog ref="dialogEl" class="note-dialog" aria-labelledby="note-dialog-title" @close="reset">
    <form
      ref="formEl"
      class="note-form"
      @submit.prevent="submit"
      @input="syncInvalid"
      @change="syncInvalid"
      @focusout="syncInvalid"
      @invalid.capture="syncInvalid"
    >
      <header class="note-form__header">
        <h1 id="note-dialog-title">New note</h1>
        <button class="button button--ghost button--icon" type="button" aria-label="Close" @click="dialogEl?.close()">
          ✕
        </button>
      </header>

      <div class="field">
        <label for="cat-name">Cat</label>
        <input
          id="cat-name"
          v-model="catName"
          list="cat-names"
          required
          maxlength="40"
          autocomplete="off"
          autofocus
          aria-invalid="false"
        >
        <datalist id="cat-names">
          <option v-for="cat in cats" :key="cat" :value="cat" />
        </datalist>
      </div>

      <div class="field">
        <label for="note-title">Title</label>
        <input id="note-title" v-model="title" required maxlength="80" aria-invalid="false">
      </div>

      <div class="field">
        <label for="note-body">Note</label>
        <textarea id="note-body" v-model="body" rows="3" maxlength="2000" />
      </div>

      <div class="field">
        <span class="field__label">Photo</span>
        <div v-if="previewUrl" class="photo-preview">
          <img :src="previewUrl" alt="Preview of the selected photo">
          <button class="button button--small" type="button" @click="clearPhoto">Remove photo</button>
        </div>
        <label v-else class="dropzone">
          <input type="file" accept="image/*" class="visually-hidden" @change="onPhotoChange">
          <span>Choose a photo</span>
          <small>JPG, PNG or WebP</small>
        </label>
      </div>

      <div v-if="photo" class="field">
        <div class="field__row">
          <label for="photo-alt">Alt text</label>
          <button
            class="button button--small"
            type="button"
            :disabled="generating"
            @click="generateAltText"
          >
            <span aria-hidden="true">✨</span> {{ generating ? 'Generating…' : 'Generate' }}
          </button>
        </div>
        <textarea
          id="photo-alt"
          v-model="photoAlt"
          rows="2"
          required
          maxlength="300"
          aria-invalid="false"
          aria-describedby="photo-alt-hint"
          :aria-busy="generating"
        />
        <small id="photo-alt-hint" class="field__hint">
          Describe the photo for people using screen readers, or let Bedrock draft it.
        </small>
        <p class="visually-hidden" role="status">{{ altStatus }}</p>
      </div>

      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <footer class="note-form__actions">
        <button class="button" type="button" @click="dialogEl?.close()">Cancel</button>
        <button class="button button--primary" type="submit" :disabled="saving || generating">
          {{ saving ? 'Saving…' : 'Save note' }}
        </button>
      </footer>
    </form>
  </dialog>
</template>

<style>
.field__row {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  justify-content: space-between;

  label {
    font-size: 0.875rem;
    font-weight: 600;
  }
}
</style>
