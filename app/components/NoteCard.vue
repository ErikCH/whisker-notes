<script setup lang="ts">
import type { Note } from '~/types'

const props = defineProps<{ note: Note }>()
const emit = defineEmits<{ delete: [id: string] }>()

const confirming = ref(false)
const keepButton = useTemplateRef('keepButton')
const deleteButton = useTemplateRef('deleteButton')

// The button the user pressed disappears, so move focus to the safe choice.
async function askToDelete() {
  confirming.value = true
  await nextTick()
  keepButton.value?.focus()
}

async function keep() {
  confirming.value = false
  await nextTick()
  deleteButton.value?.focus()
}

const dateLabel = computed(() =>
  new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
    .format(new Date(props.note.createdAt)),
)

// Cat names start with a letter, so the hue is stable per cat.
const hue = computed(() =>
  [...props.note.catName].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 360,
)
</script>

<template>
  <article class="card" :style="{ viewTransitionName: `note-${note.id}`, '--cat-hue': hue }">
    <figure v-if="note.photoUrl" class="card__photo">
      <img :src="note.photoUrl" :alt="note.photoAlt ?? ''" loading="lazy" decoding="async">
      <details v-if="note.photoAlt" class="alt-badge">
        <summary>ALT</summary>
        <p>{{ note.photoAlt }}</p>
      </details>
    </figure>
    <div v-else class="card__photo card__photo--empty" aria-hidden="true">
      <span>{{ note.catName.charAt(0) }}</span>
    </div>

    <div class="card__body">
      <p class="card__meta">
        <span class="cat-tag">{{ note.catName }}</span>
        <time :datetime="note.createdAt">{{ dateLabel }}</time>
      </p>
      <h2>{{ note.title }}</h2>
      <p v-if="note.body" class="card__text">{{ note.body }}</p>
    </div>

    <footer class="card__actions">
      <template v-if="confirming">
        <span class="card__confirm" role="status">Delete this note?</span>
        <button ref="keepButton" class="button button--small" type="button" @click="keep">Keep</button>
        <button class="button button--small button--danger" type="button" @click="emit('delete', note.id)">
          Delete
        </button>
      </template>
      <button
        v-else
        ref="deleteButton"
        class="button button--small button--ghost"
        type="button"
        :aria-label="`Delete note: ${note.title}`"
        @click="askToDelete"
      >
        Delete
      </button>
    </footer>
  </article>
</template>
