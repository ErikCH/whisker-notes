import { S3Client } from '@aws-sdk/client-s3'

// BUCKET_NAME and BUCKET_REGION come from the Amplify S3 integration. Deployed,
// the client signs as the app's role, scoped to this one bucket. Locally, it
// uses your own AWS credentials, with the variables from
// `aws amplifygen3 var download .env --env preview`.
let client: S3Client | undefined

export function s3() {
  client ??= new S3Client({
    region: process.env.BUCKET_REGION,
    // Newer SDKs add a CRC32 checksum to every PutObject. On a presigned URL that
    // is the checksum of an empty body, so S3 rejects the real photo. Only add
    // checksums when S3 requires them.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  })
  return client
}

export function bucketName() {
  const name = process.env.BUCKET_NAME
  if (!name) {
    throw createError({ statusCode: 500, message: 'BUCKET_NAME is not set. Connect the S3 integration and download the env vars.' })
  }
  return name
}

export function photoKey(ownerId: string, fileId: string) {
  return `${ownerId}/${fileId}`
}
