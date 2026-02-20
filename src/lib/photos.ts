import { getPresignedUrl } from "@/lib/r2";

interface PhotoRow {
  id: string;
  listingId: string;
  url: string;
  key: string;
  sortOrder: number | null;
  createdAt: Date;
}

interface PhotoWithSignedUrl extends PhotoRow {
  url: string;
}

/**
 * Takes photo rows from the DB and replaces the `url` field
 * with a fresh presigned URL generated from the `key`.
 */
export async function withSignedUrls<T extends PhotoRow>(
  photos: T[]
): Promise<T[]> {
  return Promise.all(
    photos.map(async (photo) => ({
      ...photo,
      url: await getPresignedUrl(photo.key),
    }))
  );
}
