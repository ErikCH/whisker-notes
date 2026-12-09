import { GetObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

// Return a presigned GET URL for each photo the signed-in user owns. The files
// query runs as the user, so IDs that belong to someone else come back empty
// and never get a URL.
export default defineEventHandler(async (event) => {
  const backend = userBackend(event)
  const { fileIds } = await readBody<{ fileIds?: unknown }>(event)
  if (!Array.isArray(fileIds) || fileIds.length > 200 || !fileIds.every(id => typeof id === 'string')) {
    throw createError({ statusCode: 400, message: 'fileIds must be a list of up to 200 IDs.' })
  }
  if (!fileIds.length) return {}

  const { data: files, error } = await backend
    .from('files')
    .select('id, owner_id')
    .in('id', fileIds)
  if (error) throw backendError(error)

  const urls: Record<string, string> = {}
  await Promise.all(files.map(async (file) => {
    urls[file.id] = await getSignedUrl(
      s3(),
      new GetObjectCommand({ Bucket: bucketName(), Key: photoKey(file.owner_id, file.id) }),
      { expiresIn: 3600 },
    )
  }))
  return urls
})
