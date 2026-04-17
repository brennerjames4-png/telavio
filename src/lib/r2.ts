import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const s3 = new S3Client({
  region: process.env.B2_REGION!,
  endpoint: process.env.B2_ENDPOINT!,
  credentials: {
    accessKeyId: process.env.B2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.B2_SECRET_ACCESS_KEY!,
  },
  forcePathStyle: true,
});

export async function uploadFile(
  file: Buffer,
  key: string,
  contentType: string
): Promise<string> {
  await s3.send(
    new PutObjectCommand({
      Bucket: process.env.B2_BUCKET_NAME!,
      Key: key,
      Body: file,
      ContentType: contentType,
    })
  );
  // Return a presigned URL valid for 7 days (max for B2)
  return getPresignedUrl(key);
}

export async function deleteFile(key: string): Promise<void> {
  await s3.send(
    new DeleteObjectCommand({
      Bucket: process.env.B2_BUCKET_NAME!,
      Key: key,
    })
  );
}

export async function getPresignedUrl(
  key: string,
  expiresIn: number = 604800 // 7 days in seconds (B2 max)
): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: process.env.B2_BUCKET_NAME!,
    Key: key,
  });
  return getSignedUrl(s3, command, { expiresIn });
}

/**
 * Fetch an object's body from B2 straight into a Buffer. Used by the
 * submission-packet endpoint to bundle lease agreement + thread attachments
 * into a ZIP without round-tripping through a browser.
 */
export async function downloadFile(key: string): Promise<Buffer> {
  const res = await s3.send(
    new GetObjectCommand({
      Bucket: process.env.B2_BUCKET_NAME!,
      Key: key,
    })
  );
  if (!res.Body) {
    throw new Error(`Empty body for ${key}`);
  }
  // AWS SDK v3 returns a Web stream in Node 18+; we normalise to Buffer.
  const chunks: Uint8Array[] = [];
  // @ts-expect-error - Body is a ReadableStream or similar async iterable
  for await (const chunk of res.Body) {
    chunks.push(chunk as Uint8Array);
  }
  return Buffer.concat(chunks);
}
