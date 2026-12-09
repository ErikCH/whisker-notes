<script setup lang="ts">
import type { NewNote } from '~/types'

// Photo upload is off in this step. It comes back with the S3 integration.

// `save` is a prop instead of an emit so the dialog can await it and show errors.
const props = defineProps<{
  cats: string[]
  save: (note: NewNote) => Promise<void>
}>()

const dialogEl = useTemplateRef('dialogEl')
const formEl = useTemplateRef('formEl')

const catName = ref('')
const title = ref('')
const body = ref('')
const saving = ref(false)
const error = ref('')

// Keep aria-invalid in step with :user-invalid, so screen readers only hear
// "invalid" after the user has interacted with a field.
function syncInvalid(event: Event) {
  const field = event.target as HTMLElement
  if (!field.matches('input, textarea')) return
  field.setAttribute('aria-invalid', String(field.matches(':user-invalid')))
}

function reset() {
  formEl.value?.reset()
  formEl.value?.querySelectorAll('[aria-invalid]').forEach(el => el.setAttribute('aria-invalid', 'false'))
  catName.value = ''
  title.value = ''
  body.value = ''
  error.value = ''
}

async function submit() {
  saving.value = true
  error.value = ''
  try {
    await props.save({ catName: catName.value, title: title.value, body: body.value })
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

      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <footer class="note-form__actions">
        <button class="button" type="button" @click="dialogEl?.close()">Cancel</button>
        <button class="button button--primary" type="submit" :disabled="saving">
          {{ saving ? 'Saving…' : 'Save note' }}
        </button>
      </footer>
    </form>
  </dialog>
</template>
