import { api } from "@/lib/api";

function fileExtension(name: string): string {
  const parts = name.split(".");
  return parts.length > 1 ? parts.pop()!.toLowerCase() : "jpg";
}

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
