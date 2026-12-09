import { DeleteObjectCommand } from '@aws-sdk/client-s3'

// Delete a photo the signed-in user owns: the files row first (RLS checks the
// owner), then the S3 object.
export default defineEventHandler(async (event) => {
  const backend = userBackend(event)
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, message: 'Missing photo ID.' })

  const { data: file, error } = await backend
    .from('files')
    .delete()
    .eq('id', id)
    .select('id, owner_id')
    .maybeSingle()
  if (error) throw backendError(error)
  if (!file) throw createError({ statusCode: 404, message: 'Photo not found.' })

  await s3().send(new DeleteObjectCommand({ Bucket: bucketName(), Key: photoKey(file.owner_id, file.id) }))
  return { deleted: true }
})
