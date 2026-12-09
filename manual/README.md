# Manual path: files to copy in

These are the finished files for each step of the video, for doing the step by hand instead of prompting Kiro. Each step has an `overlay/` folder that mirrors the app, so one copy command drops every file into place. Some steps also have SQL to paste into a new migration, or a config block to paste into `amplify.jsonc`.

Apply the steps in order, from the repo root. The full commands for each step are in the main [README](../README.md#manual-steps).

| Step | Copy | Paste | Packages |
|---|---|---|---|
| `0-deploy` | `cp -r manual/0-deploy/overlay/. .` | Nothing. Run `aws amplifygen3 create --name whisker-notes --yes` first | `@aws-amplifygen3/adapter-nuxt` (dev, `create --yes` installs it) |
| `1-backend` | `cp -r manual/1-backend/overlay/. .` | `create-notes.sql` into a new migration. Run `uv run manual/1-backend/add-auth.py <client-id>` for the auth block, or paste `amplify-auth.jsonc` | `@aws-amplifygen3/backend-client-js`, `@aws-amplifygen3/adapter-nuxt` (dev) |
| `2-s3` | `cp -r manual/2-s3/overlay/. .` | `create-files.sql` into a new migration | `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner` |
| `3-bedrock` | `cp -r manual/3-bedrock/overlay/. .` | Nothing | `@aws-sdk/client-bedrock-runtime` |

## What each step changes

**0-deploy: the starter, live on Amplify**
- `nuxt.config.ts` gets the Amplify Nitro preset. Nothing else changes, and notes stay in localStorage.

**1-backend: Postgres and GitHub sign-in**
- `nuxt.config.ts` gets the Amplify Nitro preset and passes `AMPLIFY_BACKEND_URL` and the publishable key to the browser through `runtimeConfig.public`.
- `app/composables/backend.ts` creates one client per tab, and `useAuth.ts` handles GitHub sign-in, sign-out and the session token.
- `useNotes.ts` reads and writes the `notes` table. Photos are off for this step.
- `app.vue` adds the sign-in screen and account controls, with styles in `assets/css/auth.css`.
- `create-notes.sql` creates the `notes` table with owner-only RLS policies.
- `backend.ts` creates the client as `createClient<Database>`, and `useNotes.ts` types rows with `Tables<'notes'>`. Both import `app/db.types.ts`, which you generate with `aws amplifygen3 local gen-types --output-file app/db.types.ts` once `local run` has applied the migration. Rerun it after the S3 migration.

**2-s3: photos in S3**
- `server/utils/userBackend.ts` makes a backend client that acts as the user who sent the request, using their Bearer token.
- `server/api/photos/upload-url.post.ts` inserts a `files` row as that user, then returns a presigned PUT URL. The key is `<owner_id>/<file_id>`.
- `server/api/photos/view-urls.post.ts` returns presigned GET URLs, but only for files the user's RLS lets them read.
- `server/api/photos/[id].delete.ts` deletes the row and then the object.
- `useNotes.ts` scales photos down to 1200px JPEG and uploads them before it saves the note. The photo field is back in `NoteDialog.vue`.
- `create-files.sql` creates the `files` table and adds `photo_file_id` and `photo_alt` to `notes`.

**3-bedrock: alt text**
- `server/api/alt-text.post.ts` checks the user's token, then calls `BEDROCK_MODEL_ID` with the Converse API and returns one sentence.
- `NoteDialog.vue` gets a Generate button that fills in the alt text. You can still edit the field, and the note won't save while it's empty.
