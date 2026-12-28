import { api } from "@/lib/api";
import { fileExtension } from "@/lib/file-hash";

export async function uploadBiographyImage(
  memorialId: string,
  file: File
): Promise<{ fileKey: string; imageUrl: string }> {
  const contentType = (file.type || "").split(";")[0].trim() || "image/jpeg";
  const { fileKey, uploadUrl } = await api.memorials.presignBiographyImage(
    memorialId,
    {
      contentType,
      fileSize: file.size,
      fileExtension: fileExtension(file.name),
    }
  );
  const uploadRes = await fetch(uploadUrl, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": contentType },
  });
  if (!uploadRes.ok) throw new Error("Image upload failed");
  return api.memorials.confirmBiographyImage(memorialId, fileKey);
}
