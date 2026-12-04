import { getAuthToken } from "./auth";
import type {
  AdminAccount,
  FamilyMember,
  HistoryEntry,
  MediaItem,
  Memorial,
  Tribute,
} from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3021/api";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
  }
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  auth = true
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (auth) {
    const token = getAuthToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(
      (body as { message?: string }).message || res.statusText,
      res.status
    );
  }

  if (res.status === 204) return {} as T;
  return res.json();
}

export const api = {
  auth: {
    setup: (email: string, password: string) =>
      apiFetch("/auth/setup", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      }, false),

    login: (email: string, password: string) =>
      apiFetch<{ accessToken: string; email: string }>(
        "/auth/login",
        { method: "POST", body: JSON.stringify({ email, password }) },
        false
      ),

    changePassword: (currentPassword: string, newPassword: string) =>
      apiFetch<{ success: boolean }>("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      }),

    forgotPassword: (email: string) =>
      apiFetch<{ success: boolean; message: string }>(
        "/auth/forgot-password",
        { method: "POST", body: JSON.stringify({ email }) },
        false
      ),

    resetPassword: (token: string, newPassword: string) =>
      apiFetch<{ success: boolean }>(
        "/auth/reset-password",
        { method: "POST", body: JSON.stringify({ token, newPassword }) },
        false
      ),

    me: () => apiFetch<AdminAccount>("/auth/me"),

    admins: () => apiFetch<AdminAccount[]>("/auth/admins"),

    inviteAdmin: (email: string, memorialIds: string[]) =>
      apiFetch<{ success: boolean; alreadyAdmin?: boolean }>(
        "/auth/invite-admin",
        { method: "POST", body: JSON.stringify({ email, memorialIds }) }
      ),

    acceptInvite: (token: string, password: string) =>
      apiFetch<{ success: boolean; email: string }>(
        "/auth/accept-invite",
        { method: "POST", body: JSON.stringify({ token, password }) },
        false
      ),

    updateAdminGrants: (email: string, memorialIds: string[]) =>
      apiFetch<AdminAccount>(
        `/auth/admins/${encodeURIComponent(email)}/grants`,
        { method: "PATCH", body: JSON.stringify({ memorialIds }) }
      ),

    removeAdmin: (email: string) =>
      apiFetch<{ success: boolean }>(
        `/auth/admins/${encodeURIComponent(email)}`,
        { method: "DELETE" }
      ),
  },

  memorials: {
    list: () => apiFetch<Memorial[]>("/memorials"),
    get: (id: string) => apiFetch<Memorial>(`/memorials/${id}`),
    getPublic: (slug: string) =>
      apiFetch<Memorial>(`/memorials/public/${slug}`, {}, false),
    create: (body: Record<string, unknown>) =>
      apiFetch<Memorial>("/memorials", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    update: (id: string, body: Record<string, unknown>) =>
      apiFetch<Memorial>(`/memorials/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    presignProfilePhoto: (
      id: string,
      body: { contentType: string; fileSize: number; fileExtension: string }
    ) =>
      apiFetch<{ fileKey: string; uploadUrl: string }>(
        `/memorials/${id}/profile-photo/presign`,
        { method: "POST", body: JSON.stringify(body) }
      ),
    confirmProfilePhoto: (id: string, fileKey: string) =>
      apiFetch<Memorial>(`/memorials/${id}/profile-photo/confirm`, {
        method: "POST",
        body: JSON.stringify({ fileKey }),
      }),
    listPeoplePublic: (memorialId: string) =>
      apiFetch<FamilyMember[]>(
        `/memorials/${memorialId}/people/public`,
        {},
        false
      ),
    history: (memorialId: string) =>
      apiFetch<HistoryEntry[]>(`/memorials/${memorialId}/history`),
  },

  tributes: {
    listPublic: (memorialId: string) =>
      apiFetch<Tribute[]>(
        `/memorials/${memorialId}/tributes/public`,
        {},
        false
      ),
    list: (memorialId: string) =>
      apiFetch<Tribute[]>(`/memorials/${memorialId}/tributes`),
    create: (
      memorialId: string,
      body: { name: string; relationship?: string; location?: string; message: string }
    ) =>
      apiFetch<Tribute>(`/memorials/${memorialId}/tributes`, {
        method: "POST",
        body: JSON.stringify(body),
      }, false),
    createAdmin: (
      memorialId: string,
      body: { name: string; relationship?: string; location?: string; message: string }
    ) =>
      apiFetch<Tribute>(`/memorials/${memorialId}/tributes/admin`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    approve: (memorialId: string, tributeId: string) =>
      apiFetch<Tribute>(`/tributes/${tributeId}/approve`, {
        method: "POST",
        body: JSON.stringify({ memorialId }),
      }),
    reject: (memorialId: string, tributeId: string) =>
      apiFetch<{ success: boolean }>(`/tributes/${tributeId}/reject`, {
        method: "POST",
        body: JSON.stringify({ memorialId }),
      }),
    presignImage: (
      memorialId: string,
      body: { contentType: string; fileSize: number; fileExtension: string }
    ) =>
      apiFetch<{ fileKey: string; uploadUrl: string }>(
        `/memorials/${memorialId}/tributes/upload/presign`,
        { method: "POST", body: JSON.stringify(body) },
        false
      ),
    confirmImage: (memorialId: string, fileKey: string) =>
      apiFetch<{ fileKey: string; imageUrl: string }>(
        `/memorials/${memorialId}/tributes/upload/confirm`,
        { method: "POST", body: JSON.stringify({ fileKey }) },
        false
      ),
    reorder: (memorialId: string, tributeIds: string[]) =>
      apiFetch<Tribute[]>(`/memorials/${memorialId}/tributes/reorder`, {
        method: "PUT",
        body: JSON.stringify({ tributeIds }),
      }),
    update: (
      memorialId: string,
      tributeId: string,
      body: {
        name?: string;
        relationship?: string;
        location?: string;
        message?: string;
      }
    ) =>
      apiFetch<Tribute>(`/tributes/${tributeId}`, {
        method: "PATCH",
        body: JSON.stringify({ memorialId, ...body }),
      }),
  },

  people: {
    list: (memorialId: string) =>
      apiFetch<FamilyMember[]>(`/memorials/${memorialId}/people`),
    create: (
      memorialId: string,
      body: {
        fullName: string;
        relationshipLabel: string;
        relationshipGroup?: "parent" | "spouse" | "sibling" | "child" | "other";
        parentSide?: "deceased" | "partner";
        parentRole?: "father" | "mother";
        parentPersonId?: string;
        spousePersonId?: string;
        gender?: "male" | "female" | "other";
        sortOrder?: number;
        email?: string;
        dateOfBirth?: string;
        isLiving?: boolean;
      }
    ) =>
      apiFetch<FamilyMember>(`/memorials/${memorialId}/people`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    update: (
      memorialId: string,
      personId: string,
      body: {
        fullName?: string;
        relationshipLabel?: string;
        relationshipGroup?: "parent" | "spouse" | "sibling" | "child" | "other";
        parentSide?: "deceased" | "partner";
        parentRole?: "father" | "mother";
        parentPersonId?: string;
        spousePersonId?: string;
        gender?: "male" | "female" | "other";
        sortOrder?: number;
        email?: string;
        dateOfBirth?: string;
        isLiving?: boolean;
      }
    ) =>
      apiFetch<FamilyMember>(`/memorials/${memorialId}/people/${personId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    reorder: (
      memorialId: string,
      relationshipGroup: "parent" | "spouse" | "sibling" | "child" | "other",
      personIds: string[]
    ) =>
      apiFetch<FamilyMember[]>(`/memorials/${memorialId}/people/reorder`, {
        method: "PUT",
        body: JSON.stringify({ relationshipGroup, personIds }),
      }),
    delete: (memorialId: string, personId: string) =>
      apiFetch<{ success: boolean }>(
        `/memorials/${memorialId}/people/${personId}`,
        { method: "DELETE" }
      ),
  },

  media: {
    listPublic: (memorialId: string) =>
      apiFetch<MediaItem[]>(
        `/profiles/${memorialId}/media/public`,
        {},
        false
      ),
  },
};
