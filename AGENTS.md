# Whisker Notes

A Nuxt 4 app for keeping notes about your cats, each with an optional photo and alt text.

## Browser support

This project's Baseline target is Baseline Widely available. Newly available features are fine when they are feature-detected with a graceful fallback.

## Where data lives

All reads and writes go through `app/composables/useNotes.ts`. Components never touch storage directly, so swapping the storage layer only changes that file (plus any server routes it calls).

## Conventions

- Plain CSS in `app/assets/css/main.css` with custom properties. No CSS framework.
- Use built-in platform UI (`<dialog>`, `popover`) before reaching for JS.
- Every photo needs alt text before a note can be saved.
