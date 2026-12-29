import { api } from "@/lib/api";
import type { StaticBookStatus } from "@/lib/types";

export async function uploadBookPdf(
  memorialId: string,
  file: File,
  onProgress: (percent: number) => void
): Promise<StaticBookStatus> {
  const contentType =
    (file.type || "").split(";")[0].trim() || "application/pdf";
  const presign = await api.books.presign(memorialId, {
    fileName: file.name,
    contentType,
    fileSize: file.size,
  });
  await putWithProgress(presign.uploadUrl, file, contentType, onProgress);
  return api.books.confirm(memorialId, {
    bookId: presign.bookId,
    versionId: presign.versionId,
    fileName: file.name,
    fileSize: file.size,
  });
}

function putWithProgress(
  uploadUrl: string,
  file: File,
  contentType: string,
  onProgress: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
        return;
      }
      reject(new Error("Upload to storage failed"));
    };
    xhr.onerror = () => reject(new Error("Upload to storage failed"));
    xhr.send(file);
  });
}
