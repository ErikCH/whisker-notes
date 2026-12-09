import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime'

// Write one sentence of alt text for a photo with the model pinned by the
// Amplify Bedrock integration. BEDROCK_REGION and BEDROCK_MODEL_ID come from the
// integration. Deployed, the call signs as the app's role, which may only invoke
// that model. Locally, it uses your own AWS credentials.

const MAX_IMAGE_BYTES = 3 * 1024 * 1024

const PROMPT = `Write alt text for this photo for someone using a screen reader.
One sentence, under 25 words. Describe the cat (or cats) and what they are doing, plus anything in the scene that matters.
Don't start with "A photo of" or "An image of". Reply with only the alt text.`

let client: BedrockRuntimeClient | undefined

export default defineEventHandler(async (event) => {
  // Only signed-in users can spend model tokens. The data API rejects a token
  // that isn't a valid session for this backend.
  const backend = userBackend(event)
  const { error: authError } = await backend.from('notes').select('id').limit(1)
  if (authError) throw backendError(authError)

  const modelId = process.env.BEDROCK_MODEL_ID
  if (!modelId) {
    throw createError({ statusCode: 500, message: 'BEDROCK_MODEL_ID is not set. Connect the Bedrock integration with a pinned model and download the env vars.' })
  }

  const { image } = await readBody<{ image?: string }>(event)
  if (typeof image !== 'string' || !image) {
    throw createError({ statusCode: 400, message: 'Send the photo as base64 JPEG in "image".' })
  }
  const bytes = Buffer.from(image, 'base64')
  if (bytes.length > MAX_IMAGE_BYTES) {
    throw createError({ statusCode: 413, message: 'That photo is too large.' })
  }

  client ??= new BedrockRuntimeClient({ region: process.env.BEDROCK_REGION })
  let response
  try {
    response = await client.send(new ConverseCommand({
    modelId,
    messages: [{
      role: 'user',
      content: [
        { image: { format: 'jpeg', source: { bytes } } },
        { text: PROMPT },
      ],
    }],
    inferenceConfig: { maxTokens: 120, temperature: 0.2 },
    }))
  }
  catch (err) {
    // Pass Bedrock's reason through, such as a model that can't read images.
    const message = err instanceof Error ? err.message : String(err)
    console.error('[alt-text] Bedrock call failed:', message)
    throw createError({ statusCode: 502, message: `Bedrock (${modelId}): ${message}` })
  }

  const altText = response.output?.message?.content
    ?.map(block => block.text ?? '')
    .join('')
    .trim()
    .replace(/^"|"$/g, '')
  if (!altText) throw createError({ statusCode: 502, message: 'The model returned no alt text. Try again.' })

  return { altText: altText.slice(0, 300) }
})
