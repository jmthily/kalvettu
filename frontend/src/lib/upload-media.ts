import { api } from "@/lib/api";

type MediaType = "photo" | "video" | "audio" | "document";

export async function uploadMedia(
  memorialId: string,
  file: File,
  options: {
    mediaType: MediaType;
    contentType: string;
    fileExtension: string;
    caption?: string;
    privacyLevel?: "private" | "family" | "invited" | "public";
    contentHash?: string;
    uploadError?: (status: number) => string;
  }
) {
  const { mediaType, contentType, fileExtension, uploadError, ...metadata } =
    options;
  const { mediaId, fileKey, uploadUrl } = await api.media.presign(memorialId, {
    mediaType,
    contentType,
    fileSize: file.size,
    fileExtension,
  });
  const put = await fetch(uploadUrl, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": contentType },
  });
  if (!put.ok) {
    throw new Error(
      uploadError ? uploadError(put.status) : "Upload to storage failed"
    );
  }
  const saved = await api.media.confirm(memorialId, {
    mediaId,
    fileKey,
    mediaType,
    contentType,
    fileSize: file.size,
    fileExtension,
    ...metadata,
  });
  return { mediaId, saved };
}
