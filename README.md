# Whisker Notes

A Nuxt 4 notes app for cats, and the sample app for my video on the new AWS Amplify:

**Video:** https://www.youtube.com/watch?v=2EaIH-gFHoE

The starter in this repo saves everything to the browser's localStorage. In the video I put it on [AWS Amplify](https://aws.amazon.com/amplify/?trk=1ad04439-1c50-4fdd-a845-d07d2655fe7a&sc_channel=el) and add, one step at a time:

1. Hosting, with a preview environment
2. A Postgres database with row-level security, and GitHub sign-in
3. Photo uploads to an S3 bucket you already have
4. Alt text for each photo, written by Amazon Bedrock
5. A production environment

Every step has its finished files in [`manual/`](manual/), so you can copy them in instead of writing the code yourself. You can also ask a coding agent to do each step. The prompts I used are below.

## Prerequisites

- Node.js 22.12 or later
- The latest [AWS CLI v2](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html?trk=1ad04439-1c50-4fdd-a845-d07d2655fe7a&sc_channel=el). Amplify's commands are under `aws amplifygen3`. If that answers `invalid choice`, update the CLI.
- An AWS account, signed in with `aws login`
- Docker, running. The local backend runs in containers.
- A GitHub account, for sign-in
- [uv](https://docs.astral.sh/uv/), for one small helper script (optional)

Check that everything works:

```bash
aws amplifygen3 app list   # "No apps found" is fine
docker info > /dev/null && echo "docker ok"
node -v
```

Pick one AWS Region and use it for everything. An app you create in one Region doesn't show up in another Region's `app list`.

## Run the starter

```bash
git clone https://github.com/ErikCH/whisker-notes.git
cd whisker-notes
npm install
npm run dev
```

Open http://localhost:3000. It starts with a few seed notes for Biscuit and Mochi. Every photo needs alt text before a note can be saved.

## Optional: let your agent do it

The Amplify skill teaches a coding agent the `aws amplifygen3` commands. Install it, restart your agent, then send the prompts below one at a time instead of following the manual steps:

```bash
aws agent-toolkit add-skill --skill-name aws-amplify --agent kiro
```

Drop `--agent kiro` to install it for every agent the toolkit finds.

| Step | Prompt |
|---|---|
| 0 | Deploy this app to Amplify as whisker-notes and give me the preview URL. |
| 1 | Add an Amplify backend to this app. Notes go in a Postgres notes table, and each user only sees their own notes. Generate TypeScript types from the database with aws amplifygen3 local gen-types and use them in the client. Sign-in is GitHub only, no email and password. The GitHub client ID is YOUR_GITHUB_CLIENT_ID, and I'll put the secret in .secrets/client_secrets.env myself. Move useNotes.ts off localStorage onto the backend. Photos get their own step next, so turn photo upload off until then. Run it locally and show me it works. |
| 2 | I made an S3 bucket called YOUR_BUCKET_NAME. Connect it to this app as an Amplify S3 integration on the preview environment, then turn photo upload back on and store note photos in the bucket. Follow the Amplify docs pattern: a files table with RLS, and a server route that returns a presigned upload URL only for the signed-in user. Download the env vars so it works locally. |
| 3 | Connect Amazon Bedrock as an Amplify integration pinned to YOUR_MODEL_ARN on the preview environment. Add a server route that sends the uploaded photo to the model and returns one sentence of alt text. In the new-note dialog, add a Generate button next to the alt text field that fills it in, and keep the field editable so I can fix it before saving. |
| 4 | Deploy the app and its new backend to the preview environment and give me the URL. |

You still need to create the GitHub OAuth app, the S3 bucket and pick a Bedrock model yourself. Those are covered in the manual steps.

## Manual steps

Run everything from the repo root. Commit after each step, and `git diff` shows exactly what it changed.

### Step 0: Deploy the starter

```bash
aws amplifygen3 create --name whisker-notes --yes   # detects Nuxt, writes amplify.jsonc, installs the Nuxt adapter
cp -r manual/0-deploy/overlay/. .                    # adds the Amplify preset to nuxt.config.ts
npm run build                                        # optional check: writes .amplify/
aws amplifygen3 deploy                               # deploys to the preview environment
```

Open the `Visit:` URL it prints. The app works, but the notes still live in your browser's localStorage.

### Step 1: Postgres and GitHub sign-in

**Create a GitHub OAuth app.** Go to GitHub → Settings → Developer settings → OAuth Apps → New OAuth App. Use `http://localhost:3000` as the homepage URL. Put any URL in the callback field for now, because you'll replace it once the local backend is running. Copy the **Client ID**, then generate a **client secret** and copy it too. GitHub only shows the secret once.

**Add the backend and the app code:**

```bash
aws amplifygen3 local backend add    # turns on the backend in amplify.jsonc, creates migrations/ and .secrets/
npm install @aws-amplifygen3/backend-client-js   # only if backend add didn't install it
cp -r manual/1-backend/overlay/. .
npx nuxt prepare

# Create the notes migration and copy the SQL into it in one go
aws amplifygen3 local migration create --description "create notes" \
  && cp manual/1-backend/create-notes.sql "$(ls -t migrations/*_create_notes.sql | head -1)"
```

Copy the SQL in before your next `local run`. `local run` applies every pending migration, including an empty one. If an empty one gets applied, don't edit it, because an applied file can't change. Create a new migration with the same SQL and run `aws amplifygen3 local migration apply`.

**Add GitHub sign-in to `amplify.jsonc`.** No CLI command writes the `auth` block, so this script does it and keeps the rest of the file:

```bash
uv run manual/1-backend/add-auth.py YOUR_GITHUB_CLIENT_ID
```

Without uv, paste the `auth` object from `manual/1-backend/amplify-auth.jsonc` into the `backend` block yourself. The client secret never goes in `amplify.jsonc`. It goes in a gitignored file:

```bash
echo 'GITHUB_CLIENT_SECRET=YOUR_GITHUB_CLIENT_SECRET' >> .secrets/client_secrets.env
```

**Run it locally:**

```bash
aws amplifygen3 local run --port 3001
```

This starts Postgres, auth and the data API in Docker, applies the migration and starts the dev server. `--port 3001` keeps the backend on the same port every run.

In a second terminal:

```bash
aws amplifygen3 local status   # shows the local console URL
aws amplifygen3 local gen-types --output-file app/db.types.ts
```

`gen-types` reads your tables and writes TypeScript types for them, which `backend.ts` and `useNotes.ts` import. Rerun it after every migration.

Open the local console and go to **Authentication** → **GitHub**. Copy the callback URL it shows, for example `http://localhost:3001/auth/callback/github`, into your GitHub OAuth app.

Now open http://localhost:3000, sign in with GitHub, add a note and refresh. To see the row in Postgres:

```bash
aws amplifygen3 local db query "select cat_name, title, owner_id from notes order by created_at desc"
```

`db query` logs in as an admin that skips row-level security, so it shows every user's rows. The app only ever gets yours.

### Step 2: Photos in S3

**Create a bucket and allow browser uploads.** Bucket names are global, so pick your own. Outside `us-east-1`, the `LocationConstraint` part is required:

```bash
aws s3api create-bucket --bucket YOUR_BUCKET_NAME --region YOUR_REGION --create-bucket-configuration LocationConstraint=YOUR_REGION
```

The browser uploads straight to S3 with a presigned URL, so the bucket needs CORS rules for your app's origin. Save this as `cors.json` outside the repo:

```json
{
  "CORSRules": [
    {
      "AllowedOrigins": ["http://localhost:3000"],
      "AllowedMethods": ["PUT", "GET"],
      "AllowedHeaders": ["*"],
      "MaxAgeSeconds": 3000
    }
  ]
}
```

```bash
aws s3api put-bucket-cors --bucket YOUR_BUCKET_NAME --cors-configuration file://cors.json
```

If `local run` starts the dev server on a port other than 3000, add that origin too. If you don't, the upload fails with "Failed to fetch".

**Add the code, the migration and the integration.** Stop `local run` first with Ctrl+C.

```bash
npm install @aws-sdk/client-s3 @aws-sdk/s3-request-presigner
cp -r manual/2-s3/overlay/. .
npx nuxt prepare

aws amplifygen3 local migration create --description "create files and note photos" \
  && cp manual/2-s3/create-files.sql "$(ls -t migrations/*_create_files_and_note_photos.sql | head -1)"

# Connect the bucket. Amplify gives the app BUCKET_NAME and BUCKET_REGION, and
# access to only this bucket, starting with the next deploy.
aws amplifygen3 integration connect s3 --name whisker-photos --app whisker-notes --id YOUR_BUCKET_NAME --env preview
aws amplifygen3 var download .env --env preview   # the same variables, for local runs

aws amplifygen3 local run --port 3001
```

In a second terminal, rerun `aws amplifygen3 local gen-types --output-file app/db.types.ts`. Then add a note with a photo. The object lands in the bucket under `<owner_id>/<file_id>`:

```bash
aws s3 ls s3://YOUR_BUCKET_NAME --recursive
```

Locally, uploads are signed with your own AWS credentials. Once deployed, they're signed with the app's role.

### Step 3: Alt text with Bedrock

**Pick a model that accepts images.** A text-only model fails with `This model doesn't support the image content block`. I used Amazon Nova 2 Lite. To list the options:

```bash
aws bedrock list-foundation-models --region YOUR_REGION --by-inference-type INFERENCE_PROFILE \
  --query "modelSummaries[?contains(inputModalities,'IMAGE') && modelLifecycle.status=='ACTIVE'].modelId" --output text
```

The integration takes a system-defined inference profile ARN:

```
arn:aws:bedrock:YOUR_REGION:YOUR_ACCOUNT_ID:inference-profile/us.amazon.nova-2-lite-v1:0
```

You can't change the model after you create the integration. Call the model once yourself first, for example in the Bedrock console playground, so your account can use it.

**Add the code and the integration.** Stop `local run` first.

```bash
npm install @aws-sdk/client-bedrock-runtime
cp -r manual/3-bedrock/overlay/. .
npx nuxt prepare

aws amplifygen3 integration connect bedrock --name whisker-ai --app whisker-notes --arn YOUR_MODEL_ARN --env preview
aws amplifygen3 var download .env --env preview   # adds BEDROCK_REGION and BEDROCK_MODEL_ID

aws amplifygen3 local run --port 3001
```

Pick a photo in the new-note dialog and click **Generate**. You can edit the text before you save.

### Step 4: Deploy to preview

Store the GitHub secret for preview, then deploy:

```bash
printf %s 'YOUR_GITHUB_CLIENT_SECRET' | aws amplifygen3 var set GITHUB_CLIENT_SECRET --secret --scope BACKEND --env preview
npm run build
aws amplifygen3 deploy
```

This deploy creates the backend and applies both migrations before the new version goes live. Then:

1. Add the preview URL (the `Visit:` line, with no trailing slash) to the bucket's CORS rules, and run `put-bucket-cors` again.
2. In the Amplify console, open the app → **Authentication** with the preview environment selected → **GitHub**. Copy the callback URL into your GitHub OAuth app as another redirect URI.
3. Open the preview URL and sign in with GitHub. Preview has its own database and users, so it starts empty.

### Step 5: Production

Production is a separate environment, with its own database, users, secret and integration connections. Nothing carries over from preview.

```bash
printf %s 'YOUR_GITHUB_CLIENT_SECRET' | aws amplifygen3 var set GITHUB_CLIENT_SECRET --secret --scope BACKEND --env production
aws amplifygen3 integration connect --name whisker-photos --env production
aws amplifygen3 integration connect --name whisker-ai --env production
aws amplifygen3 deploy --env production
```

Then add the production URL to the bucket's CORS rules, and production's GitHub callback URL to the OAuth app, the same way as for preview.

## Troubleshooting

| What you see | Fix |
|---|---|
| `column notes.photo_file_id does not exist` | An empty migration got applied. Put the SQL in a new migration and run `aws amplifygen3 local migration apply`. |
| "Failed to fetch" when saving a photo | The bucket's CORS rules don't include the page's origin. Check the dev server's port, or add the deployed URL. |
| Generate says the model doesn't support images | The integration is pinned to a text-only model. Disconnect and delete it, then connect a vision model. |
| `BEDROCK_MODEL_ID is not set` on a deployed environment | The integration isn't connected to that environment. Connect it, then deploy again. |
| `no session policy allows the bedrock:InvokeModel action` right after connecting | Deploy again. The first deploy after connecting can keep old permissions. |
| GitHub sign-in fails with `invalid_code` | The secret for that environment is missing or out of date. `var set` it again, then deploy. A secret changed in the console also only goes live on the next deploy. |
| The editor can't find `~/db.types` | Run `aws amplifygen3 local gen-types --output-file app/db.types.ts` while `local run` is up. |

To read a deployed environment's errors:

```bash
aws amplifygen3 logs get --env preview --since 1h --filter '"ERROR"'
```

## Clean up

```bash
aws amplifygen3 local destroy --yes                     # deletes the local containers and database
aws amplifygen3 integration disconnect --name whisker-photos --env preview
aws amplifygen3 integration disconnect --name whisker-ai --env preview
aws amplifygen3 integration disconnect --name whisker-photos --env production
aws amplifygen3 integration disconnect --name whisker-ai --env production
aws amplifygen3 app delete --app whisker-notes --yes    # permanent: environments, backends, databases and users
aws amplifygen3 integration delete --name whisker-photos --yes
aws amplifygen3 integration delete --name whisker-ai --yes
aws s3 rb s3://YOUR_BUCKET_NAME --force                 # permanent: deletes the bucket and every photo in it
```

Then delete the GitHub OAuth app, or at least revoke its client secret.

## Project layout

| Path | What's there |
|---|---|
| `app/composables/useNotes.ts` | The only file that touches storage. Each step swaps out its internals. |
| `app/components/NoteDialog.vue` | The new-note form, in a native `<dialog>` |
| `app/components/NoteCard.vue` | A note card with its photo, an ALT badge and a two-step delete |
| `app/assets/css/main.css` | Plain CSS with light and dark themes |
| `manual/` | The finished files for each step. See [`manual/README.md`](manual/README.md). |
| `AGENTS.md` | The browser support target and project conventions, for coding agents |

## Learn more

- [Deploy with AI coding agents](https://docs.aws.amazon.com/amplify/latest/userguide/deploy-with-ai-agents.html?trk=1ad04439-1c50-4fdd-a845-d07d2655fe7a&sc_channel=el)
- [Amplify backend](https://docs.aws.amazon.com/amplify/latest/userguide/deploy-backend.html?trk=1ad04439-1c50-4fdd-a845-d07d2655fe7a&sc_channel=el)
- [Integrations](https://docs.aws.amazon.com/amplify/latest/userguide/integrations.html?trk=1ad04439-1c50-4fdd-a845-d07d2655fe7a&sc_channel=el)
- [Nuxt on Amplify](https://docs.aws.amazon.com/amplify/latest/userguide/nuxt-support.html?trk=1ad04439-1c50-4fdd-a845-d07d2655fe7a&sc_channel=el)
