import { getAuthToken } from "./auth";
import type {
  AdminAccount,
  AdminInvite,
  FamilyMember,
  FamilyTreeExport,
  HistoryEntry,
  MediaItem,
  MediaAccessRequest,
  MediaAccessResult,
  CareGesture,
  HomeVisit,
  HomeVisitThanksTemplate,
  Memorial,
  MemorialEvent,
  MemorialGrants,
  Tribute,
  VenueSignIn,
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

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    // Safari often reports network/CORS failures as "Load failed".
    const network =
      /failed to fetch|load failed|networkerror|network request failed/i.test(raw);
    throw new ApiError(
      network
        ? `Cannot reach the API at ${API_URL}. Is the backend running on port 3021?`
        : raw || "Request failed",
      0
    );
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const raw = (body as { message?: string | string[] }).message;
    const message = Array.isArray(raw)
      ? raw.join(", ")
      : raw || res.statusText || "Request failed";
    throw new ApiError(
      res.status === 413 || /request entity too large/i.test(message)
        ? "This save is too large for the server. Restart or redeploy the Kalvettu API, then try again."
        : message,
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

    inviteAdmin: (email: string, grants: MemorialGrants) =>
      apiFetch<{
        success: boolean;
        alreadyAdmin?: boolean;
        inviteLink?: string;
        emailDelivered?: boolean;
        emailError?: string;
      }>("/auth/invite-admin", {
        method: "POST",
        body: JSON.stringify({ email, grants }),
      }),

    listAdminInvites: () => apiFetch<AdminInvite[]>("/auth/admin-invites"),

    resendAdminInvite: (inviteId: string) =>
      apiFetch<{
        success: boolean;
        inviteLink?: string;
        emailDelivered?: boolean;
        emailError?: string;
      }>(`/auth/admin-invites/${encodeURIComponent(inviteId)}/resend`, {
        method: "POST",
      }),

    acceptInvite: (token: string, password: string) =>
      apiFetch<{ success: boolean; email: string }>(
        "/auth/accept-invite",
        { method: "POST", body: JSON.stringify({ token, password }) },
        false
      ),

    updateAdminGrants: (email: string, grants: MemorialGrants) =>
      apiFetch<AdminAccount>(
        `/auth/admins/${encodeURIComponent(email)}/grants`,
        { method: "PATCH", body: JSON.stringify({ grants }) }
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
    listPublic: () =>
      apiFetch<Memorial[]>("/memorials/public", {}, false),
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
    transferOwner: (
      id: string,
      body: { newOwnerEmail: string; revokePreviousOwner?: boolean }
    ) =>
      apiFetch<{
        success: boolean;
        memorialId: string;
        primaryAdminEmail?: string;
        previousPrimaryAdminEmail?: string;
        alreadyAdmin?: boolean;
        inviteLink?: string;
        emailDelivered?: boolean;
        emailError?: string;
      }>(`/memorials/${id}/transfer-owner`, {
        method: "POST",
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
    presignBiographyImage: (
      id: string,
      body: { contentType: string; fileSize: number; fileExtension: string }
    ) =>
      apiFetch<{ fileKey: string; uploadUrl: string }>(
        `/memorials/${id}/biography/upload/presign`,
        { method: "POST", body: JSON.stringify(body) }
      ),
    confirmBiographyImage: (id: string, fileKey: string) =>
      apiFetch<{ fileKey: string; imageUrl: string }>(
        `/memorials/${id}/biography/upload/confirm`,
        { method: "POST", body: JSON.stringify({ fileKey }) }
      ),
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
    react: (
      memorialId: string,
      tributeId: string,
      kind: "like" | "prayer"
    ) =>
      apiFetch<{ likesCount: number; prayersCount: number }>(
        `/memorials/${memorialId}/tributes/${tributeId}/react`,
        {
          method: "POST",
          body: JSON.stringify({ kind }),
        },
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
      // auth=true so logged-in admins can upload on non-public memorials;
      // public visitors simply omit the token.
      apiFetch<{ fileKey: string; uploadUrl: string }>(
        `/memorials/${memorialId}/tributes/upload/presign`,
        { method: "POST", body: JSON.stringify(body) }
      ),
    presignMedia: (
      memorialId: string,
      body: {
        mediaType: "photo" | "video" | "audio";
        contentType: string;
        fileSize: number;
        fileExtension: string;
      }
    ) =>
      apiFetch<{ fileKey: string; uploadUrl: string }>(
        `/memorials/${memorialId}/tributes/upload/presign`,
        { method: "POST", body: JSON.stringify(body) }
      ),
    confirmImage: (memorialId: string, fileKey: string) =>
      apiFetch<{ fileKey: string; imageUrl: string; mediaUrl?: string }>(
        `/memorials/${memorialId}/tributes/upload/confirm`,
        { method: "POST", body: JSON.stringify({ fileKey }) }
      ),
    confirmMedia: (memorialId: string, fileKey: string) =>
      apiFetch<{ fileKey: string; imageUrl: string; mediaUrl: string }>(
        `/memorials/${memorialId}/tributes/upload/confirm`,
        { method: "POST", body: JSON.stringify({ fileKey }) }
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
        linkedMemorialId?: string | null;
        linkedMemorialSlug?: string | null;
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
        linkedMemorialId?: string | null;
        linkedMemorialSlug?: string | null;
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
    bulkDelete: (memorialId: string, personIds: string[]) =>
      apiFetch<{ success: boolean; deleted: number; missing: string[] }>(
        `/memorials/${memorialId}/people/bulk-delete`,
        { method: "POST", body: JSON.stringify({ personIds }) }
      ),
    presignPhoto: (
      memorialId: string,
      personId: string,
      body: { contentType: string; fileSize: number; fileExtension: string }
    ) =>
      apiFetch<{ fileKey: string; uploadUrl: string }>(
        `/memorials/${memorialId}/people/${personId}/photo/presign`,
        { method: "POST", body: JSON.stringify(body) }
      ),
    confirmPhoto: (memorialId: string, personId: string, fileKey: string) =>
      apiFetch<FamilyMember>(
        `/memorials/${memorialId}/people/${personId}/photo/confirm`,
        { method: "POST", body: JSON.stringify({ fileKey }) }
      ),
    memorialMatches: (memorialId: string, name: string) =>
      apiFetch<import("@/lib/types").MemorialNameMatch[]>(
        `/memorials/${memorialId}/people/memorial-matches?name=${encodeURIComponent(name)}`
      ),
    importSources: (memorialId: string, q = "") =>
      apiFetch<import("@/lib/types").FamilyImportSource[]>(
        `/memorials/${memorialId}/people/import-sources?q=${encodeURIComponent(q)}`
      ),
    previewImportFromMemorial: (
      memorialId: string,
      sourceMemorialId: string,
      anchorTempId?: string,
      branchTempId?: string
    ) => {
      const params = new URLSearchParams();
      if (anchorTempId) params.set("anchorTempId", anchorTempId);
      if (branchTempId) params.set("branchTempId", branchTempId);
      const query = params.toString();
      return apiFetch<import("@/lib/types").FamilyImportPreview>(
        `/memorials/${memorialId}/people/import-from/${sourceMemorialId}/preview${
          query ? `?${query}` : ""
        }`
      );
    },
    importFromMemorial: (
      memorialId: string,
      sourceMemorialId: string,
      body: {
        anchorTempId?: string;
        branchTempId?: string;
        mode?: "merge" | "replace";
        mappings?: import("@/lib/types").FamilyImportPersonMapping[];
      }
    ) =>
      apiFetch<{
        imported: number;
        mode: "merge" | "replace";
        people: FamilyMember[];
      }>(`/memorials/${memorialId}/people/import-from/${sourceMemorialId}`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    exportTree: (memorialId: string) =>
      apiFetch<FamilyTreeExport>(`/memorials/${memorialId}/people/export`),
    importTree: (
      memorialId: string,
      body: { tree: FamilyTreeExport; mode?: "merge" | "replace" }
    ) =>
      apiFetch<{
        imported: number;
        mode: "merge" | "replace";
        people: FamilyMember[];
      }>(`/memorials/${memorialId}/people/import`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    editorContext: (memorialId: string) =>
      apiFetch<{
        memorial: { memorialId: string; fullName: string; slug: string };
        people: FamilyMember[];
        editablePersonIds: string[];
        editScope: {
          rootPersonId: string;
          include: "person" | "person_and_children";
        } | null;
      }>(`/memorials/${memorialId}/people/editor-context`),
  },

  invites: {
    sendFamilyEditor: (
      memorialId: string,
      body: {
        email: string;
        rootPersonId: string;
        includeChildren?: boolean;
        inviteeName?: string;
      }
    ) =>
      apiFetch<{
        inviteLink: string;
        inviteType: string;
        editScope: {
          rootPersonId: string;
          include: "person" | "person_and_children";
        };
      }>(`/memorials/${memorialId}/invites/family-editor`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    getFamily: (token: string) =>
      apiFetch<{
        invite: {
          email: string;
          expiresAt: string;
          inviteType: string;
          inviteeName?: string;
          editScope?: {
            rootPersonId: string;
            include: "person" | "person_and_children";
          };
        };
        profile: { profileId: string; fullName: string; slug: string };
        person: { personId: string; fullName: string; relationshipLabel: string } | null;
        editablePersonIds?: string[];
      }>(`/invites/family/${token}`, {}, false),
    respondFamily: (
      token: string,
      action: "accept" | "decline" | "correction",
      correctionMessage?: string
    ) =>
      apiFetch<{
        success?: boolean;
        needsAuth?: boolean;
        accessToken?: string;
        profileId?: string;
        slug?: string;
        editScope?: {
          rootPersonId: string;
          include: "person" | "person_and_children";
        };
        editablePersonIds?: string[];
        action?: string;
        inviteType?: string;
        email?: string;
      }>(
        `/invites/family/${token}/respond`,
        {
          method: "POST",
          body: JSON.stringify({ action, correctionMessage }),
        },
        false
      ),
  },



  care: {
    listPublic: (memorialId: string) =>
      apiFetch<CareGesture[]>(`/memorials/${memorialId}/care/public`, {}, false),
    list: (memorialId: string) =>
      apiFetch<CareGesture[]>(`/memorials/${memorialId}/care`),
    create: (
      memorialId: string,
      body: {
        gesture?: CareGesture["gesture"];
        gestures?: CareGesture["gesture"][];
        name?: string;
        note?: string;
      }
    ) =>
      apiFetch<CareGesture[]>(`/memorials/${memorialId}/care`, {
        method: "POST",
        body: JSON.stringify(body),
      }, false),
    approve: (memorialId: string, careId: string) =>
      apiFetch<CareGesture>(`/memorials/${memorialId}/care/${careId}/approve`, {
        method: "POST",
        body: JSON.stringify({ memorialId }),
      }),
    reject: (memorialId: string, careId: string) =>
      apiFetch<{ success: boolean }>(`/memorials/${memorialId}/care/${careId}/reject`, {
        method: "POST",
        body: JSON.stringify({ memorialId }),
      }),
  },


  homeVisits: {
    list: (memorialId: string) =>
      apiFetch<HomeVisit[]>(`/memorials/${memorialId}/home-visits`),
    create: (
      memorialId: string,
      body: {
        visitorNames: string;
        visitDate: string;
        note?: string;
        visitorEmail?: string;
      }
    ) =>
      apiFetch<HomeVisit>(`/memorials/${memorialId}/home-visits`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    update: (
      memorialId: string,
      visitId: string,
      body: Partial<{
        visitorNames: string;
        visitDate: string;
        note: string;
        visitorEmail: string;
      }>
    ) =>
      apiFetch<HomeVisit>(`/memorials/${memorialId}/home-visits/${visitId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    remove: (memorialId: string, visitId: string) =>
      apiFetch<{ success: boolean }>(
        `/memorials/${memorialId}/home-visits/${visitId}`,
        { method: "DELETE" }
      ),
    presignPhoto: (
      memorialId: string,
      visitId: string,
      body: { contentType: string; fileSize: number; fileExtension: string }
    ) =>
      apiFetch<{ fileKey: string; uploadUrl: string }>(
        `/memorials/${memorialId}/home-visits/${visitId}/photos/presign`,
        { method: "POST", body: JSON.stringify(body) }
      ),
    confirmPhoto: (
      memorialId: string,
      visitId: string,
      body: { fileKey: string }
    ) =>
      apiFetch<HomeVisit>(
        `/memorials/${memorialId}/home-visits/${visitId}/photos/confirm`,
        { method: "POST", body: JSON.stringify(body) }
      ),
    removePhoto: (
      memorialId: string,
      visitId: string,
      body: { fileKey: string }
    ) =>
      apiFetch<HomeVisit>(
        `/memorials/${memorialId}/home-visits/${visitId}/photos/remove`,
        { method: "POST", body: JSON.stringify(body) }
      ),
    sendThanks: (
      memorialId: string,
      visitId: string,
      body: {
        toEmail: string;
        visitorName: string;
        template: HomeVisitThanksTemplate;
        personalNote?: string;
        familySignOff?: string;
      }
    ) =>
      apiFetch<HomeVisit>(
        `/memorials/${memorialId}/home-visits/${visitId}/thanks`,
        { method: "POST", body: JSON.stringify(body) }
      ),
  },

  events: {
    list: (memorialId: string) =>
      apiFetch<MemorialEvent[]>(`/memorials/${memorialId}/events`),
    listPublic: (memorialId: string) =>
      apiFetch<MemorialEvent[]>(`/memorials/${memorialId}/events/public`, {}, false),
    create: (
      memorialId: string,
      body: {
        eventType: "day_31" | "death_anniversary" | "birthday_remembrance" | "custom";
        title: string;
        date: string;
        startTime?: string;
        endTime?: string;
        location?: string;
        description?: string;
        reminderNote?: string;
        guestEmails?: string[];
        importantGuestEmails?: string[];
        autoRemindersEnabled?: boolean;
      }
    ) =>
      apiFetch<MemorialEvent>(`/memorials/${memorialId}/events`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    update: (
      memorialId: string,
      eventId: string,
      body: Partial<{
        eventType: "day_31" | "death_anniversary" | "birthday_remembrance" | "custom";
        title: string;
        date: string;
        startTime: string;
        endTime: string;
        location: string;
        description: string;
        reminderNote: string;
        guestEmails: string[];
        importantGuestEmails: string[];
        autoRemindersEnabled: boolean;
      }>
    ) =>
      apiFetch<MemorialEvent>(`/memorials/${memorialId}/events/${eventId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    remove: (memorialId: string, eventId: string) =>
      apiFetch<{ success: boolean }>(`/memorials/${memorialId}/events/${eventId}`, {
        method: "DELETE",
      }),
    rsvp: (
      memorialId: string,
      eventId: string,
      body: {
        email: string;
        name?: string;
        phone?: string;
        status: "attending" | "maybe" | "not_attending";
        guestCount?: number;
        note?: string;
      }
    ) =>
      apiFetch<MemorialEvent>(`/memorials/${memorialId}/events/${eventId}/rsvp`, {
        method: "POST",
        body: JSON.stringify(body),
      }, false),
    venueSignIn: (
      memorialId: string,
      eventId: string,
      body: {
        token: string;
        name: string;
        knownTo: string;
        email?: string;
        address?: string;
        phone?: string;
        lat?: number;
        lng?: number;
      }
    ) =>
      apiFetch<{ success: boolean; signIn: VenueSignIn }>(
        `/memorials/${memorialId}/events/${eventId}/venue-signin`,
        {
          method: "POST",
          body: JSON.stringify(body),
        },
        false
      ),
    sendReminder: (
      memorialId: string,
      eventId: string,
      body?: { recipients?: string[]; note?: string }
    ) =>
      apiFetch<{ success: boolean; sent: number }>(`/memorials/${memorialId}/events/${eventId}/send-reminder`, {
        method: "POST",
        body: JSON.stringify(body ?? {}),
      }),
    presignPhoto: (
      memorialId: string,
      eventId: string,
      body: { contentType: string; fileSize: number; fileExtension: string }
    ) =>
      apiFetch<{ fileKey: string; uploadUrl: string }>(
        `/memorials/${memorialId}/events/${eventId}/photos/presign`,
        { method: "POST", body: JSON.stringify(body) }
      ),
    confirmPhoto: (
      memorialId: string,
      eventId: string,
      body: { fileKey: string }
    ) =>
      apiFetch<MemorialEvent>(
        `/memorials/${memorialId}/events/${eventId}/photos/confirm`,
        { method: "POST", body: JSON.stringify(body) }
      ),
    removePhoto: (
      memorialId: string,
      eventId: string,
      body: { fileKey: string }
    ) =>
      apiFetch<MemorialEvent>(
        `/memorials/${memorialId}/events/${eventId}/photos/remove`,
        { method: "POST", body: JSON.stringify(body) }
      ),
  },

  media: {
    publicStatus: (memorialId: string) =>
      apiFetch<{ visibility: "private" | "public"; locked: boolean }>(
        `/profiles/${memorialId}/media/public/status`,
        {},
        false
      ),
    listPublic: (memorialId: string, accessToken?: string) =>
      apiFetch<MediaItem[]>(
        `/profiles/${memorialId}/media/public${
          accessToken ? `?accessToken=${encodeURIComponent(accessToken)}` : ""
        }`,
        {},
        true
      ),
    listBook: (memorialId: string) =>
      apiFetch<MediaItem[]>(
        `/profiles/${memorialId}/media/public/book`,
        {},
        false
      ),
    requestAccess: (
      memorialId: string,
      body: {
        email: string;
        name?: string;
        visitorType?: "family" | "friend";
        linkedPersonId?: string;
      }
    ) =>
      apiFetch<MediaAccessResult>(
        `/profiles/${memorialId}/media/access/request`,
        { method: "POST", body: JSON.stringify(body) },
        false
      ),
    listAccess: (memorialId: string) =>
      apiFetch<MediaAccessRequest[]>(`/profiles/${memorialId}/media/access`),
    updateAccess: (
      memorialId: string,
      body: {
        email: string;
        status?: "pending" | "approved" | "denied";
        linkedPersonId?: string;
      }
    ) =>
      apiFetch<MediaAccessRequest>(`/profiles/${memorialId}/media/access`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    setVisibility: (memorialId: string, mediaVisibility: "private" | "public") =>
      apiFetch<{ mediaVisibility: "private" | "public" }>(
        `/profiles/${memorialId}/media/visibility`,
        { method: "PATCH", body: JSON.stringify({ mediaVisibility }) }
      ),
    list: (memorialId: string) =>
      apiFetch<MediaItem[]>(`/profiles/${memorialId}/media`),
    presign: (
      memorialId: string,
      body: {
        mediaType: "photo" | "video" | "audio" | "document";
        contentType: string;
        fileSize: number;
        fileExtension: string;
      }
    ) =>
      apiFetch<{ mediaId: string; fileKey: string; uploadUrl: string }>(
        `/profiles/${memorialId}/media/presign`,
        { method: "POST", body: JSON.stringify(body) }
      ),
    confirm: (
      memorialId: string,
      body: {
        mediaId: string;
        fileKey: string;
        mediaType: "photo" | "video" | "audio" | "document";
        contentType: string;
        fileSize: number;
        fileExtension: string;
        caption?: string;
        privacyLevel?: "private" | "family" | "invited" | "public";
        contentHash?: string;
      }
    ) =>
      apiFetch<MediaItem & { duplicate?: boolean }>(
        `/profiles/${memorialId}/media/confirm`,
        { method: "POST", body: JSON.stringify(body) }
      ),
    approve: (memorialId: string, mediaId: string, approved: boolean) =>
      apiFetch<MediaItem>(`/profiles/${memorialId}/media/${mediaId}/approve`, {
        method: "PATCH",
        body: JSON.stringify({ approved }),
      }),
    remove: (memorialId: string, mediaId: string) =>
      apiFetch<{ success: boolean }>(
        `/profiles/${memorialId}/media/${mediaId}`,
        { method: "DELETE" }
      ),
    dedupe: (memorialId: string) =>
      apiFetch<{ removed: number; kept: number }>(
        `/profiles/${memorialId}/media/dedupe`,
        { method: "POST", body: JSON.stringify({}) }
      ),
  },

  books: {
    limits: (memorialId: string) =>
      apiFetch<{
        maxPdfBytes: number;
        maxPages: number;
        maxConcurrentJobs: number;
      }>(`/memorials/${memorialId}/books/limits`),
    current: (memorialId: string) =>
      apiFetch<import("@/lib/types").StaticBookStatus>(
        `/memorials/${memorialId}/books/current`
      ),
    presign: (
      memorialId: string,
      body: { fileName: string; contentType: string; fileSize: number }
    ) =>
      apiFetch<{ bookId: string; versionId: string; uploadUrl: string }>(
        `/memorials/${memorialId}/books/presign`,
        { method: "POST", body: JSON.stringify(body) }
      ),
    confirm: (
      memorialId: string,
      body: {
        bookId: string;
        versionId: string;
        fileName: string;
        fileSize: number;
      }
    ) =>
      apiFetch<import("@/lib/types").StaticBookStatus>(
        `/memorials/${memorialId}/books/confirm`,
        { method: "POST", body: JSON.stringify(body) }
      ),
    retry: (memorialId: string) =>
      apiFetch<import("@/lib/types").StaticBookStatus>(
        `/memorials/${memorialId}/books/retry`,
        { method: "POST", body: JSON.stringify({}) }
      ),
  },

  billing: {
    catalogue: () =>
      apiFetch<{
        version: string;
        currency: string;
        featureFlags: Record<string, boolean>;
        plans: Array<Record<string, unknown>>;
        standalones?: Array<Record<string, unknown>>;
        products?: Array<Record<string, unknown>>;
      }>("/billing/catalogue", {}, false),

    entitlements: (memorialId: string) =>
      apiFetch<Record<string, unknown>>(
        `/billing/memorials/${memorialId}/entitlements`
      ),

    grantComplimentary: (
      memorialId: string,
      body: { planId: string; reason: string; expiresAt?: string }
    ) =>
      apiFetch<Record<string, unknown>>(
        `/billing/memorials/${memorialId}/grants/complimentary`,
        { method: "POST", body: JSON.stringify(body) }
      ),

    grandfather: (dryRun = true) =>
      apiFetch<Record<string, unknown>>("/billing/migrations/grandfather", {
        method: "POST",
        body: JSON.stringify({ dryRun }),
      }),

    createUpgradeQuote: (memorialId: string, toPlan: string) =>
      apiFetch<Record<string, unknown>>(
        `/billing/memorials/${memorialId}/quotes/upgrade`,
        { method: "POST", body: JSON.stringify({ toPlan }) }
      ),

    recommendPackage: (body: {
      productIds: string[];
      billingInterval?: "annual" | "one_time";
    }) =>
      apiFetch<import("@/components/PackageUpgradeRecommendation").PackageRecommendationPayload>(
        "/billing/recommendations/package",
        { method: "POST", body: JSON.stringify(body) },
        false
      ),

    recommendPackageForMemorial: (
      memorialId: string,
      body: {
        productIds: string[];
        billingInterval?: "annual" | "one_time";
      }
    ) =>
      apiFetch<import("@/components/PackageUpgradeRecommendation").PackageRecommendationPayload>(
        `/billing/memorials/${memorialId}/recommendations/package`,
        { method: "POST", body: JSON.stringify(body) }
      ),

    createCheckout: (
      memorialId: string,
      body: {
        kind: "package" | "standalone" | "upgrade";
        planId?: string;
        billingInterval?: "annual" | "one_time";
        productIds?: string[];
        quoteId?: string;
      }
    ) =>
      apiFetch<{
        checkoutUrl?: string | null;
        activated?: boolean;
        purchaseRef?: string;
        amountMinor?: number;
      }>(`/billing/memorials/${memorialId}/checkout`, {
        method: "POST",
        body: JSON.stringify(body),
      }),

    prepareStandaloneCheckout: (
      memorialId: string,
      body: { productIds: string[] }
    ) =>
      apiFetch<{
        payable: Array<{
          productId: string;
          nameEn: string;
          priceMinor: number;
        }>;
        blocked: Array<{
          productId: string;
          nameEn: string;
          reason: string;
        }>;
        payableTotalMinor: number;
      }>(`/billing/memorials/${memorialId}/standalones/prepare`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
  },

  hymnLibrary: {
    list: (category?: string) =>
      apiFetch<{
        items: import("@/lib/hymn-library").HymnLibraryItem[];
        curatorEmail: string;
        isCurator: boolean;
      }>(
        `/hymn-library${category ? `?category=${encodeURIComponent(category)}` : ""}`
      ),

    listPending: () =>
      apiFetch<{
        items: import("@/lib/hymn-library").HymnLibraryItem[];
        curatorEmail: string;
        isCurator: boolean;
      }>("/hymn-library?pending=1"),

    propose: (body: {
      category: string;
      title: string;
      tamilTitle?: string;
      text: string;
      targetHymnId?: string;
      memorialId?: string;
      memorialName?: string;
      note?: string;
    }) =>
      apiFetch<{
        item: import("@/lib/hymn-library").HymnLibraryItem;
        appliedImmediately: boolean;
      }>("/hymn-library/propose", {
        method: "POST",
        body: JSON.stringify(body),
      }),

    approve: (hymnId: string) =>
      apiFetch<import("@/lib/hymn-library").HymnLibraryItem>(
        `/hymn-library/${encodeURIComponent(hymnId)}/approve`,
        { method: "POST" }
      ),

    reject: (hymnId: string) =>
      apiFetch<{ success: boolean }>(
        `/hymn-library/${encodeURIComponent(hymnId)}/reject`,
        { method: "POST" }
      ),
  },

  translate: {
    getCached: (scope: string, text: string) =>
      apiFetch<{
        translatedText: string;
        sourceLanguage?: string;
        alreadyEnglish: boolean;
        cached: boolean;
        manual?: boolean;
      }>(
        "/translate/cached",
        { method: "POST", body: JSON.stringify({ scope, text }) },
        false
      ),

    toEnglish: (text: string, scope?: string) =>
      apiFetch<{
        translatedText: string;
        sourceLanguage?: string;
        alreadyEnglish: boolean;
        cached: boolean;
        manual?: boolean;
      }>(
        "/translate",
        {
          method: "POST",
          body: JSON.stringify({ text, ...(scope ? { scope } : {}) }),
        },
        false
      ),

    saveManual: (body: {
      memorialId: string;
      scope: string;
      text: string;
      translatedText: string;
    }) =>
      apiFetch<{ success: boolean; manual: boolean }>("/translate/manual", {
        method: "PUT",
        body: JSON.stringify(body),
      }),

    clearManual: (body: { memorialId: string; scope: string }) =>
      apiFetch<{ success: boolean }>("/translate/manual", {
        method: "DELETE",
        body: JSON.stringify(body),
      }),
  },
};
