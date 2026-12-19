const storageKey = (memorialId: string) => `kalvettu-media-email:${memorialId}`;

export function rememberedMediaEmail(memorialId: string): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(storageKey(memorialId)) ?? "";
  } catch {
    return "";
  }
}

export function rememberMediaEmail(memorialId: string, email: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey(memorialId), email.trim().toLowerCase());
  } catch {
    /* ignore quota / private mode */
  }
}

export function memorialMediaIsPrivate(
  visibility: "private" | "public" | null | undefined
): boolean {
  return visibility !== "public";
}
