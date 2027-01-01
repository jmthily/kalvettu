import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DynamoDbService } from '../dynamodb/dynamodb.service';
import { SesService } from '../ses/ses.service';
import {
  AuthUserPayload,
  AdminRecord,
  ADMIN_INVITE_PROFILE_ID,
  ALL_MEMORIAL_PERMISSIONS,
  type InviteRecord,
  type MemorialPermission,
  type ProfileRecord,
} from '../common/types';
import { addDays, generateInviteToken, hashToken, isoNow } from '../common/utils';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import { EntitlementsService } from '../billing/entitlements/entitlements.service';

export const ADMIN_USER_SUB = 'admin';

export type AdminInviteListItem = {
  inviteId: string;
  email: string;
  grants: Record<string, MemorialPermission[]>;
  status: 'pending' | 'accepted' | 'expired' | 'revoked';
  createdAt: string;
  lastSentAt: string;
  expiresAt: string;
  acceptedAt?: string;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DynamoDbService,
    private readonly config: ConfigService,
    private readonly ses: SesService,
    private readonly entitlements: EntitlementsService,
  ) {}

  private async assertMemorialsAllowExtraAdmins(
    grants: Record<string, MemorialPermission[]>,
  ) {
    for (const memorialId of Object.keys(grants)) {
      await this.entitlements.requireExtraAdmin(memorialId);
    }
  }

  private adminsTable() {
    return this.config.get<string>('dynamodb.admins') ?? 'KalvettuAdmins';
  }

  private invitesTable() {
    return this.config.get<string>('dynamodb.invites') ?? 'KalvettuInvites';
  }

  private inviteExpiryDays() {
    return this.config.get<number>('app.inviteExpiryDays') ?? 7;
  }

  private adminInviteLink(token: string): string {
    const siteUrl =
      this.config.get<string>('app.publicUrl') ?? 'http://localhost:3020';
    return `${siteUrl.replace(/\/$/, '')}/accept-admin-invite?token=${encodeURIComponent(token)}`;
  }

  private displayInviteStatus(
    invite: InviteRecord,
  ): AdminInviteListItem['status'] {
    if (invite.status === 'accepted') return 'accepted';
    if (invite.status === 'revoked') return 'revoked';
    if (new Date(invite.expiresAt) < new Date()) return 'expired';
    return 'pending';
  }

  private toAdminInviteListItem(invite: InviteRecord): AdminInviteListItem {
    return {
      inviteId: invite.tokenHash,
      email: invite.email,
      grants: invite.grants ?? {},
      status: this.displayInviteStatus(invite),
      createdAt: invite.createdAt,
      lastSentAt: invite.lastSentAt ?? invite.createdAt,
      expiresAt: invite.expiresAt,
      acceptedAt: invite.acceptedAt,
    };
  }

  /** Revoke any still-open admin invites for this email (before a fresh send). */
  private async revokePendingAdminInvites(email: string) {
    const rows = await this.db.scan<InviteRecord>(this.invitesTable());
    const open = rows.filter(
      (r) =>
        r.inviteType === 'admin' &&
        r.email === email &&
        r.status === 'pending',
    );
    for (const row of open) {
      await this.db.update(this.invitesTable(), { tokenHash: row.tokenHash }, {
        status: 'revoked',
      });
    }
  }

  private jwtSecret(): string {
    const secret = this.config.get<string>('auth.jwtSecret');
    if (!secret) throw new Error('JWT_SECRET is not configured');
    return secret;
  }

  async countAdmins(): Promise<number> {
    const admins = await this.db.scan<AdminRecord>(this.adminsTable());
    return admins.length;
  }

  async setupAdmin(email: string, password: string): Promise<{ success: boolean }> {
    const count = await this.countAdmins();
    if (count > 0) {
      throw new BadRequestException('Admin account already exists');
    }
    const normalized = email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(password, 10);
    await this.db.put(this.adminsTable(), {
      email: normalized,
      passwordHash,
      createdAt: isoNow(),
      isOwner: true,
      memorialIds: [],
    });
    return { success: true };
  }

  async login(
    email: string,
    password: string,
  ): Promise<{ accessToken: string; email: string }> {
    const normalized = email.trim().toLowerCase();
    const admin = await this.db.get<AdminRecord>(this.adminsTable(), {
      email: normalized,
    });
    if (!admin) throw new UnauthorizedException('Invalid email or password');

    const ok = await bcrypt.compare(password, admin.passwordHash);
    if (!ok) throw new UnauthorizedException('Invalid email or password');

    const accessToken = this.signAdminToken(normalized);
    return { accessToken, email: normalized };
  }

  signAdminToken(email: string): string {
    const payload: AuthUserPayload = {
      sub: ADMIN_USER_SUB,
      email,
      role: 'admin',
    };
    return jwt.sign(payload, this.jwtSecret(), { expiresIn: '7d' });
  }

  signMediaAccessToken(memorialId: string, email: string): string {
    const normalized = email.trim().toLowerCase();
    return jwt.sign(
      { purpose: 'media_access', memorialId, email: normalized },
      this.jwtSecret(),
      { expiresIn: '30d' },
    );
  }

  verifyMediaAccessToken(
    token: string,
    memorialId: string,
  ): { email: string } {
    try {
      const payload = jwt.verify(token, this.jwtSecret()) as {
        purpose?: string;
        memorialId?: string;
        email?: string;
      };
      if (
        payload.purpose !== 'media_access' ||
        payload.memorialId !== memorialId ||
        !payload.email
      ) {
        throw new ForbiddenException('Media access expired. Request permission again.');
      }
      return { email: payload.email.trim().toLowerCase() };
    } catch (err) {
      if (err instanceof ForbiddenException) throw err;
      throw new ForbiddenException('Media access expired. Request permission again.');
    }
  }

  signShareToken(profileId: string, tokenHash: string): string {
    const payload: AuthUserPayload = {
      sub: `share:${tokenHash}`,
      role: 'share',
      profileId,
      tokenHash,
    };
    return jwt.sign(payload, this.jwtSecret(), { expiresIn: '30d' });
  }

  /** Session for a scoped family-tree editor (accept invite link). */
  signFamilyEditorToken(
    profileId: string,
    email: string,
    tokenHash: string,
  ): string {
    const normalized = email.trim().toLowerCase();
    const payload: AuthUserPayload = {
      sub: `family:${normalized}`,
      email: normalized,
      role: 'family_editor',
      profileId,
      tokenHash,
    };
    return jwt.sign(payload, this.jwtSecret(), { expiresIn: '30d' });
  }

  verifyToken(token: string): AuthUserPayload {
    try {
      return jwt.verify(token, this.jwtSecret()) as AuthUserPayload;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }

  private assertAdmin(user: AuthUserPayload): string {
    if (user.role !== 'admin' || user.sub !== ADMIN_USER_SUB || !user.email) {
      throw new ForbiddenException('Admin access required');
    }
    return user.email;
  }

  async changePassword(
    user: AuthUserPayload,
    currentPassword: string,
    newPassword: string,
  ): Promise<{ success: boolean }> {
    const email = this.assertAdmin(user);
    const admin = await this.db.get<AdminRecord>(this.adminsTable(), { email });
    if (!admin) throw new UnauthorizedException('Admin not found');

    const ok = await bcrypt.compare(currentPassword, admin.passwordHash);
    if (!ok) throw new UnauthorizedException('Current password is incorrect');

    admin.passwordHash = await bcrypt.hash(newPassword, 10);
    await this.db.put(this.adminsTable(), admin);
    return { success: true };
  }

  private signPasswordResetToken(email: string): string {
    return jwt.sign({ email, purpose: 'password_reset' }, this.jwtSecret(), {
      expiresIn: '1h',
    });
  }

  /** Always returns success — do not reveal whether the email exists. */
  async requestPasswordReset(email: string): Promise<{ success: boolean; message: string }> {
    const normalized = email.trim().toLowerCase();
    const admin = await this.db.get<AdminRecord>(this.adminsTable(), {
      email: normalized,
    });

    if (admin) {
      const token = this.signPasswordResetToken(normalized);
      const siteUrl =
        this.config.get<string>('app.publicUrl') ?? 'http://localhost:3020';
      const resetLink = `${siteUrl.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(token)}`;
      await this.ses.sendPasswordResetEmail(normalized, resetLink);
    }

    return {
      success: true,
      message:
        'If an account exists for that email, a reset link has been sent.',
    };
  }

  async resetPassword(
    token: string,
    newPassword: string,
  ): Promise<{ success: boolean }> {
    let payload: { email?: string; purpose?: string };
    try {
      payload = jwt.verify(token, this.jwtSecret()) as {
        email?: string;
        purpose?: string;
      };
    } catch {
      throw new BadRequestException('Invalid or expired reset link');
    }

    if (payload.purpose !== 'password_reset' || !payload.email) {
      throw new BadRequestException('Invalid or expired reset link');
    }

    const admin = await this.db.get<AdminRecord>(this.adminsTable(), {
      email: payload.email,
    });
    if (!admin) {
      throw new BadRequestException('Invalid or expired reset link');
    }

    admin.passwordHash = await bcrypt.hash(newPassword, 10);
    await this.db.put(this.adminsTable(), admin);
    return { success: true };
  }

  // ---- Multiple admins, owner & per-memorial grants ----

  /** True when email is the platform owner (billing grants, migrations). */
  async isPlatformOwnerEmail(email: string): Promise<boolean> {
    const normalized = email.trim().toLowerCase();
    const admins = await this.db.scan<AdminRecord>(this.adminsTable());
    const owner = this.ownerEmailOf(admins);
    return Boolean(owner && owner === normalized);
  }

  /** Email of the site owner: flagged isOwner, else earliest admin (legacy). */
  private ownerEmailOf(admins: AdminRecord[]): string | null {
    const flagged = admins.find((a) => a.isOwner);
    if (flagged) return flagged.email;
    const sorted = [...admins].sort((a, b) =>
      (a.createdAt ?? '').localeCompare(b.createdAt ?? '')
    );
    return sorted[0]?.email ?? null;
  }

  /** Normalised per-memorial page permissions for an admin record. */
  private grantsOf(admin: AdminRecord): Record<string, MemorialPermission[]> {
    const grants: Record<string, MemorialPermission[]> = {};
    for (const id of admin.memorialIds ?? []) {
      grants[id] = [...ALL_MEMORIAL_PERMISSIONS];
    }
    for (const [id, perms] of Object.entries(admin.grants ?? {})) {
      grants[id] = (perms ?? []).filter((p) =>
        ALL_MEMORIAL_PERMISSIONS.includes(p),
      );
    }
    return grants;
  }

  private sanitizeAdmin(admin: AdminRecord, ownerEmail: string | null) {
    const grants = this.grantsOf(admin);
    return {
      email: admin.email,
      isOwner: admin.email === ownerEmail,
      memorialIds: Object.keys(grants).filter((id) => grants[id].length > 0),
      grants,
      createdAt: admin.createdAt,
    };
  }

  private normalizeGrants(input: {
    memorialIds?: string[];
    grants?: Record<string, MemorialPermission[]>;
  }): Record<string, MemorialPermission[]> {
    const grants: Record<string, MemorialPermission[]> = {};
    for (const id of input.memorialIds ?? []) {
      grants[id] = [...ALL_MEMORIAL_PERMISSIONS];
    }
    for (const [id, perms] of Object.entries(input.grants ?? {})) {
      grants[id] = [...new Set(perms ?? [])].filter((p) =>
        ALL_MEMORIAL_PERMISSIONS.includes(p),
      );
    }
    return grants;
  }

  async getAdminContext(email: string) {
    const admins = await this.db.scan<AdminRecord>(this.adminsTable());
    const mine = admins.find((a) => a.email === email);
    if (!mine) return null;
    const ownerEmail = this.ownerEmailOf(admins);
    return this.sanitizeAdmin(mine, ownerEmail);
  }

  async getMe(user: AuthUserPayload) {
    const email = this.assertAdmin(user);
    const me = await this.getAdminContext(email);
    if (!me) throw new UnauthorizedException('Admin not found');
    return me;
  }

  async assertOwner(user: AuthUserPayload) {
    const me = await this.getMe(user);
    if (!me.isOwner) {
      throw new ForbiddenException('Only the site owner can manage admins');
    }
    return me;
  }

  /**
   * Owner can access every page of every memorial. Others need a grant
   * for that memorial — and, when a page permission is required, that page.
   */
  async canAccessMemorial(
    user: AuthUserPayload,
    memorialId: string | undefined | null,
    permission?: MemorialPermission,
  ): Promise<boolean> {
    if (user.role !== 'admin' || !user.email || !memorialId) return false;
    const me = await this.getAdminContext(user.email);
    if (!me) return false;
    if (me.isOwner) return true;
    const perms = me.grants[memorialId] ?? [];
    if (!permission) return perms.length > 0;
    return perms.includes(permission);
  }

  async listAdmins(user: AuthUserPayload) {
    await this.assertOwner(user);
    const admins = await this.db.scan<AdminRecord>(this.adminsTable());
    const ownerEmail = this.ownerEmailOf(admins);
    return admins
      .map((a) => this.sanitizeAdmin(a, ownerEmail))
      .sort((a, b) => a.email.localeCompare(b.email));
  }

  async inviteAdmin(
    user: AuthUserPayload,
    email: string,
    input: {
      memorialIds?: string[];
      grants?: Record<string, MemorialPermission[]>;
    } = {},
  ): Promise<{
    success: boolean;
    alreadyAdmin?: boolean;
    inviteLink?: string;
    emailDelivered?: boolean;
    emailError?: string;
  }> {
    await this.assertOwner(user);
    const normalized = email.trim().toLowerCase();
    const grants = this.normalizeGrants(input);
    await this.assertMemorialsAllowExtraAdmins(grants);

    const existing = await this.db.get<AdminRecord>(this.adminsTable(), {
      email: normalized,
    });
    if (existing) {
      existing.grants = grants;
      existing.memorialIds = Object.keys(grants);
      await this.db.put(this.adminsTable(), existing);
      return { success: true, alreadyAdmin: true };
    }

    const sent = await this.createAndSendAdminInvite(normalized, grants);
    return {
      success: true,
      inviteLink: sent.inviteLink,
      emailDelivered: sent.emailDelivered,
      emailError: sent.emailError,
    };
  }

  async listAdminInvites(user: AuthUserPayload): Promise<AdminInviteListItem[]> {
    await this.assertOwner(user);
    const rows = await this.db.scan<InviteRecord>(this.invitesTable());
    return rows
      .filter((r) => r.inviteType === 'admin')
      .map((r) => this.toAdminInviteListItem(r))
      .filter((r) => r.status !== 'revoked')
      .sort((a, b) => b.lastSentAt.localeCompare(a.lastSentAt));
  }

  async resendAdminInvite(
    user: AuthUserPayload,
    inviteId: string,
  ): Promise<{
    success: boolean;
    inviteLink?: string;
    emailDelivered?: boolean;
    emailError?: string;
  }> {
    await this.assertOwner(user);
    const existing = await this.db.get<InviteRecord>(this.invitesTable(), {
      tokenHash: inviteId,
    });
    if (!existing || existing.inviteType !== 'admin') {
      throw new BadRequestException('Invite not found');
    }
    const status = this.displayInviteStatus(existing);
    if (status === 'accepted' || status === 'revoked') {
      throw new BadRequestException('This invite can no longer be resent');
    }
    const admin = await this.db.get<AdminRecord>(this.adminsTable(), {
      email: existing.email,
    });
    if (admin) {
      throw new BadRequestException(
        'An account already exists for this email — invite is no longer needed',
      );
    }
    const sent = await this.createAndSendAdminInvite(
      existing.email,
      existing.grants ?? {},
      existing.createdAt,
    );
    return {
      success: true,
      inviteLink: sent.inviteLink,
      emailDelivered: sent.emailDelivered,
      emailError: sent.emailError,
    };
  }

  private async createAndSendAdminInvite(
    email: string,
    grants: Record<string, MemorialPermission[]>,
    createdAt?: string,
  ): Promise<{
    inviteLink: string;
    emailDelivered: boolean;
    emailError?: string;
  }> {
    await this.revokePendingAdminInvites(email);
    const { token, tokenHash } = generateInviteToken();
    const now = isoNow();
    const inviteLink = this.adminInviteLink(token);
    const record: InviteRecord = {
      tokenHash,
      profileId: ADMIN_INVITE_PROFILE_ID,
      inviteType: 'admin',
      email,
      status: 'pending',
      expiresAt: addDays(this.inviteExpiryDays()),
      createdAt: createdAt ?? now,
      lastSentAt: now,
      grants,
    };
    await this.db.put(this.invitesTable(), record);
    const delivery = await this.ses.sendAdminInviteEmail(email, inviteLink);
    return {
      inviteLink,
      emailDelivered: delivery.delivered,
      emailError: delivery.error,
    };
  }

  async acceptAdminInvite(
    token: string,
    password: string,
  ): Promise<{ success: boolean; email: string }> {
    const hashed = hashToken(token);
    let invite = await this.db.get<InviteRecord>(this.invitesTable(), {
      tokenHash: hashed,
    });

    let email: string;
    let grants: Record<string, MemorialPermission[]>;

    if (invite && invite.inviteType === 'admin') {
      if (invite.status === 'accepted') {
        throw new BadRequestException(
          'This invite was already used — please sign in instead',
        );
      }
      if (invite.status === 'revoked') {
        throw new BadRequestException('This invite is no longer valid');
      }
      if (new Date(invite.expiresAt) < new Date()) {
        throw new BadRequestException('Invalid or expired invite link');
      }
      email = invite.email.trim().toLowerCase();
      grants = this.normalizeGrants({ grants: invite.grants });
    } else {
      // Legacy JWT invite links (sent before invites were persisted).
      let payload: {
        email?: string;
        purpose?: string;
        memorialIds?: string[];
        grants?: Record<string, MemorialPermission[]>;
      };
      try {
        payload = jwt.verify(token, this.jwtSecret()) as typeof payload;
      } catch {
        throw new BadRequestException('Invalid or expired invite link');
      }
      if (payload.purpose !== 'admin_invite' || !payload.email) {
        throw new BadRequestException('Invalid or expired invite link');
      }
      email = payload.email.trim().toLowerCase();
      grants = this.normalizeGrants(payload);
      invite = null;
    }

    const existing = await this.db.get<AdminRecord>(this.adminsTable(), {
      email,
    });
    if (existing) {
      throw new BadRequestException(
        'An account already exists for this email — please sign in instead',
      );
    }

    await this.db.put(this.adminsTable(), {
      email,
      passwordHash: await bcrypt.hash(password, 10),
      createdAt: isoNow(),
      isOwner: false,
      memorialIds: Object.keys(grants),
      grants,
    });

    if (invite) {
      await this.db.update(this.invitesTable(), { tokenHash: invite.tokenHash }, {
        status: 'accepted',
        acceptedAt: isoNow(),
      });
    }

    return { success: true, email };
  }

  async updateAdminGrants(
    user: AuthUserPayload,
    targetEmail: string,
    input: {
      memorialIds?: string[];
      grants?: Record<string, MemorialPermission[]>;
    },
  ) {
    await this.assertOwner(user);
    const normalized = targetEmail.trim().toLowerCase();
    const target = await this.db.get<AdminRecord>(this.adminsTable(), {
      email: normalized,
    });
    if (!target) throw new BadRequestException('Admin not found');
    const admins = await this.db.scan<AdminRecord>(this.adminsTable());
    if (normalized === this.ownerEmailOf(admins)) {
      throw new BadRequestException('The site owner already has full access');
    }
    const grants = this.normalizeGrants(input);
    await this.assertMemorialsAllowExtraAdmins(grants);
    target.grants = grants;
    target.memorialIds = Object.keys(grants);
    await this.db.put(this.adminsTable(), target);
    return this.sanitizeAdmin(target, this.ownerEmailOf(admins));
  }

  async removeAdmin(user: AuthUserPayload, targetEmail: string) {
    await this.assertOwner(user);
    const normalized = targetEmail.trim().toLowerCase();
    const admins = await this.db.scan<AdminRecord>(this.adminsTable());
    if (normalized === this.ownerEmailOf(admins)) {
      throw new BadRequestException('The site owner cannot be removed');
    }
    await this.db.delete(this.adminsTable(), { email: normalized });
    return { success: true };
  }

  private profilesTable() {
    return this.config.get<string>('dynamodb.profiles') ?? 'KalvettuProfiles';
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private mergeFullMemorialGrant(
    grants: Record<string, MemorialPermission[]>,
    memorialId: string,
  ): Record<string, MemorialPermission[]> {
    return {
      ...grants,
      [memorialId]: [...ALL_MEMORIAL_PERMISSIONS],
    };
  }

  /** Site owner or current memorial primary admin may transfer ownership. */
  async assertCanTransferMemorialOwner(
    user: AuthUserPayload,
    profile: ProfileRecord,
  ): Promise<void> {
    const email = this.assertAdmin(user);
    const me = await this.getMe(user);
    if (me.isOwner) return;
    const primary = profile.primaryAdminEmail?.trim().toLowerCase();
    if (!primary) {
      throw new ForbiddenException(
        'Only the site owner can transfer this memorial until a family owner is set',
      );
    }
    if (primary === email) return;
    throw new ForbiddenException(
      'Only the site owner or current memorial owner admin can transfer ownership',
    );
  }

  /**
   * Grant full dashboard access for one memorial. Does not count against
   * "extra admin" limits — this is the family's primary owner slot.
   */
  async ensureMemorialPrimaryAdmin(
    ownerEmail: string,
    memorialId: string,
  ): Promise<{
    alreadyAdmin: boolean;
    inviteLink?: string;
    emailDelivered?: boolean;
    emailError?: string;
  }> {
    const normalized = this.normalizeEmail(ownerEmail);
    const grants = this.mergeFullMemorialGrant({}, memorialId);

    const existing = await this.db.get<AdminRecord>(this.adminsTable(), {
      email: normalized,
    });
    if (existing) {
      const merged = this.mergeFullMemorialGrant(
        this.grantsOf(existing),
        memorialId,
      );
      existing.grants = merged;
      existing.memorialIds = Object.keys(merged).filter(
        (id) => (merged[id] ?? []).length > 0,
      );
      await this.db.put(this.adminsTable(), existing);
      return { alreadyAdmin: true };
    }

    const sent = await this.createAndSendAdminInvite(normalized, grants);
    return {
      alreadyAdmin: false,
      inviteLink: sent.inviteLink,
      emailDelivered: sent.emailDelivered,
      emailError: sent.emailError,
    };
  }

  private async revokeMemorialFromAdmin(
    email: string,
    memorialId: string,
  ): Promise<void> {
    const normalized = this.normalizeEmail(email);
    const admins = await this.db.scan<AdminRecord>(this.adminsTable());
    if (normalized === this.ownerEmailOf(admins)) return;

    const admin = await this.db.get<AdminRecord>(this.adminsTable(), {
      email: normalized,
    });
    if (!admin) return;

    const grants = this.grantsOf(admin);
    if (!grants[memorialId]) return;
    delete grants[memorialId];
    admin.grants = grants;
    admin.memorialIds = Object.keys(grants).filter(
      (id) => (grants[id] ?? []).length > 0,
    );
    await this.db.put(this.adminsTable(), admin);
  }

  private async setProfilePrimaryAdmin(
    memorialId: string,
    email: string,
  ): Promise<ProfileRecord> {
    const profile = await this.db.get<ProfileRecord>(this.profilesTable(), {
      profileId: memorialId,
    });
    if (!profile) {
      throw new BadRequestException('Memorial not found');
    }
    const updated: ProfileRecord = {
      ...profile,
      primaryAdminEmail: this.normalizeEmail(email),
      updatedAt: isoNow(),
    };
    await this.db.put(this.profilesTable(), updated);
    return updated;
  }

  async transferMemorialOwner(
    user: AuthUserPayload,
    profile: ProfileRecord,
    input: { newOwnerEmail: string; revokePreviousOwner?: boolean },
  ) {
    await this.assertCanTransferMemorialOwner(user, profile);

    const memorialId = profile.profileId;
    const newEmail = this.normalizeEmail(input.newOwnerEmail);
    const previousEmail = profile.primaryAdminEmail?.trim().toLowerCase();

    if (previousEmail && previousEmail === newEmail) {
      throw new BadRequestException('This admin is already the memorial owner');
    }

    const access = await this.ensureMemorialPrimaryAdmin(newEmail, memorialId);
    const updatedProfile = await this.setProfilePrimaryAdmin(memorialId, newEmail);

    if (
      input.revokePreviousOwner &&
      previousEmail &&
      previousEmail !== newEmail
    ) {
      await this.revokeMemorialFromAdmin(previousEmail, memorialId);
    }

    const admins = await this.db.scan<AdminRecord>(this.adminsTable());
    const ownerEmail = this.ownerEmailOf(admins);
    if (
      input.revokePreviousOwner &&
      user.email &&
      this.normalizeEmail(user.email) !== newEmail &&
      user.email !== ownerEmail
    ) {
      // Assistant transferring away: drop their own grant unless they are site owner.
      await this.revokeMemorialFromAdmin(user.email, memorialId);
    }

    return {
      success: true as const,
      memorialId,
      primaryAdminEmail: updatedProfile.primaryAdminEmail,
      previousPrimaryAdminEmail: previousEmail,
      alreadyAdmin: access.alreadyAdmin,
      inviteLink: access.inviteLink,
      emailDelivered: access.emailDelivered,
      emailError: access.emailError,
    };
  }
}
