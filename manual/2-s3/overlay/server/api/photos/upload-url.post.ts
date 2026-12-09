import { PutObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

// Record the photo in the files table as the signed-in user, then return a
// presigned URL the browser uses to PUT the photo straight into S3. If RLS
// rejects the insert, no URL is signed.
export default defineEventHandler(async (event) => {
  const backend = userBackend(event)
  const bucket = bucketName() // fail before writing a files row if the integration isn't connected
  const { contentType } = await readBody<{ contentType?: string }>(event)
  if (contentType !== 'image/jpeg') {
    throw createError({ statusCode: 400, message: 'Photos are uploaded as JPEG.' })
  }

  const { data: file, error } = await backend
    .from('files')
    .insert({ content_type: contentType })
    .select('id, owner_id')
    .single()
  if (error) throw backendError(error)

  const uploadUrl = await getSignedUrl(
    s3(),
    new PutObjectCommand({
      Bucket: bucket,
      Key: photoKey(file.owner_id, file.id),
      ContentType: contentType,
    }),
    { expiresIn: 300 },
  )

  return { fileId: file.id as string, uploadUrl }
})
