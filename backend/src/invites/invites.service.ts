import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DynamoDbService } from '../dynamodb/dynamodb.service';
import {
  AuthUserPayload,
  FamilyEditInclude,
  FamilyEditScope,
  InviteRecord,
  InviteType,
  PersonRecord,
} from '../common/types';
import { addDays, generateInviteToken, hashToken, isoNow } from '../common/utils';
import { PeopleService } from '../people/people.service';
import { ProfilesService } from '../profiles/profiles.service';
import { ContributorsService } from '../contributors/contributors.service';
import { SesService } from '../ses/ses.service';
import { AuthService } from '../auth/auth.service';
import { resolveEditablePersonIds } from '../people/family-edit-scope';

interface CreateInviteParams {
  profileId: string;
  inviteType: InviteType;
  email: string;
  personId?: string;
  inviteeName?: string;
  relationshipLabel?: string;
  editScope?: FamilyEditScope;
}

@Injectable()
export class InvitesService {
  constructor(
    private readonly db: DynamoDbService,
    private readonly config: ConfigService,
    private readonly people: PeopleService,
    private readonly profiles: ProfilesService,
    private readonly contributors: ContributorsService,
    private readonly ses: SesService,
    private readonly auth: AuthService,
  ) {}

  private table() {
    return this.db.table('invites');
  }

  private inviteLink(inviteType: InviteType, token: string): string {
    const baseUrl = this.config.get<string>('app.publicUrl');
    if (inviteType === 'share') return `${baseUrl}/share/${token}`;
    return `${baseUrl}/invite/${inviteType}/${token}`;
  }

  /** Phase 1 — copy/paste share link (WhatsApp, email). No login for family. */
  async createShareLink(profileId: string): Promise<{ shareLink: string; expiresAt: string }> {
    const profile = await this.profiles.findById(profileId);
    if (!profile) throw new NotFoundException('Profile not found');

    const { token, tokenHash } = generateInviteToken();
    const days = 30;

    const record: InviteRecord = {
      tokenHash,
      profileId,
      inviteType: 'share',
      email: 'share-link@local',
      status: 'pending',
      expiresAt: addDays(days),
      createdAt: isoNow(),
    };

    await this.db.put(this.table(), record);
    return {
      shareLink: this.inviteLink('share', token),
      expiresAt: record.expiresAt,
    };
  }

  /** Legacy route — family invite by person id on the tree */
  async sendInvite(profileId: string, personId: string): Promise<{ inviteLink: string; inviteType: InviteType }> {
    return this.sendFamilyInvite(profileId, { personId });
  }

  async sendFamilyInvite(
    profileId: string,
    opts: { personId?: string; email?: string },
  ): Promise<{ inviteLink: string; inviteType: InviteType; person: PersonRecord }> {
    const person = await this.resolveFamilyPerson(profileId, opts);

    if (!person.email) {
      throw new BadRequestException(
        'This family member has no email. Add their email on the family tree first.',
      );
    }
    if (person.inviteStatus === 'accepted') {
      throw new BadRequestException(
        'This family member has already accepted their invitation on this memorial',
      );
    }

    const existingContributor = await this.contributors.findByEmail(
      profileId,
      person.email,
    );
    if (existingContributor?.role === 'friend') {
      // Family invite upgrades a friend to full family contributor on this memorial
    } else if (
      existingContributor &&
      this.contributors.isFamilyRole(existingContributor.role)
    ) {
      throw new BadRequestException(
        'This person is already a family contributor on this memorial',
      );
    }

    const profile = await this.profiles.findById(profileId);
    if (!profile) throw new NotFoundException('Profile not found');

    const { inviteLink } = await this.createAndSendInvite({
      profileId,
      inviteType: 'family',
      email: person.email,
      personId: person.personId,
      inviteeName: person.fullName,
      relationshipLabel: person.relationshipLabel,
    });

    return { inviteLink, inviteType: 'family', person };
  }

  /**
   * Invite an email address to edit a tree person (and optionally their children).
   * Example: invite a cousin to update her mum (dad's sister) + mum's children.
   */
  async sendFamilyEditorInvite(
    profileId: string,
    opts: {
      email: string;
      rootPersonId: string;
      include?: FamilyEditInclude;
      includeChildren?: boolean;
      inviteeName?: string;
    },
  ): Promise<{ inviteLink: string; inviteType: InviteType; editScope: FamilyEditScope }> {
    const normalizedEmail = opts.email.trim().toLowerCase();
    if (!normalizedEmail) {
      throw new BadRequestException('Email is required');
    }

    const root = await this.people.findOne(profileId, opts.rootPersonId);
    if (!root) {
      throw new NotFoundException('Family member not found on this tree');
    }

    const include: FamilyEditInclude =
      opts.include ??
      (opts.includeChildren ? 'person_and_children' : 'person');

    const editScope: FamilyEditScope = {
      rootPersonId: root.personId,
      include,
    };

    const profile = await this.profiles.findById(profileId);
    if (!profile) throw new NotFoundException('Profile not found');

    const inviteeName =
      opts.inviteeName?.trim() || normalizedEmail.split('@')[0] || 'Family';

    const { inviteLink } = await this.createAndSendInvite({
      profileId,
      inviteType: 'family',
      email: normalizedEmail,
      personId: root.personId,
      inviteeName,
      relationshipLabel: root.relationshipLabel,
      editScope,
    });

    return { inviteLink, inviteType: 'family', editScope };
  }

  async sendFriendInvite(
    profileId: string,
    email: string,
    inviteeName?: string,
  ): Promise<{ inviteLink: string; inviteType: InviteType }> {
    const normalizedEmail = email.trim().toLowerCase();
    const profile = await this.profiles.findById(profileId);
    if (!profile) throw new NotFoundException('Profile not found');

    const existingContributor = await this.contributors.findByEmail(
      profileId,
      normalizedEmail,
    );
    if (existingContributor && this.contributors.isFamilyRole(existingContributor.role)) {
      throw new BadRequestException(
        'This person is already a family contributor on this memorial. Each person has one role per memorial.',
      );
    }

    const displayName = inviteeName?.trim() || normalizedEmail.split('@')[0];

    const { inviteLink } = await this.createAndSendInvite({
      profileId,
      inviteType: 'friend',
      email: normalizedEmail,
      inviteeName: displayName,
    });

    return { inviteLink, inviteType: 'friend' };
  }

  private async resolveFamilyPerson(
    profileId: string,
    opts: { personId?: string; email?: string },
  ): Promise<PersonRecord> {
    if (opts.personId) {
      const person = await this.people.findOne(profileId, opts.personId);
      if (!person) {
        throw new NotFoundException(
          'Family member not found on this tree. Add them to the family tree first.',
        );
      }
      if (opts.email && person.email?.toLowerCase() !== opts.email.trim().toLowerCase()) {
        throw new BadRequestException(
          'Email does not match this family member on the tree',
        );
      }
      return person;
    }

    if (opts.email) {
      const person = await this.people.findByEmail(profileId, opts.email);
      if (!person) {
        throw new BadRequestException(
          'No family member with this email on the tree. Add them to the family tree first.',
        );
      }
      return person;
    }

    throw new BadRequestException('Provide personId or email for a family invitation');
  }

  private async createAndSendInvite(params: CreateInviteParams): Promise<{ inviteLink: string }> {
    const { token, tokenHash } = generateInviteToken();
    const days = this.config.get<number>('app.inviteExpiryDays') ?? 7;

    const record: InviteRecord = {
      tokenHash,
      profileId: params.profileId,
      inviteType: params.inviteType,
      personId: params.personId,
      email: params.email.trim().toLowerCase(),
      inviteeName: params.inviteeName,
      status: 'pending',
      expiresAt: addDays(days),
      createdAt: isoNow(),
      editScope: params.editScope,
    };

    await this.db.put(this.table(), record);

    // Classic "join as this person" invite — mark that person invited.
    // Editor invites (editScope) do not change the root person's inviteStatus.
    if (params.inviteType === 'family' && params.personId && !params.editScope) {
      await this.people.updateInviteFields(params.profileId, params.personId, {
        inviteStatus: 'invited',
      });
    }

    const profile = await this.profiles.findById(params.profileId);
    if (!profile) throw new NotFoundException('Profile not found');

    const inviteLink = this.inviteLink(params.inviteType, token);

    if (params.inviteType === 'family' && params.editScope && params.personId) {
      const root = await this.people.findOne(params.profileId, params.personId);
      await this.ses.sendFamilyEditorInviteEmail(
        params.email,
        inviteLink,
        profile.fullName,
        params.inviteeName ?? params.email,
        root?.fullName ?? 'this family member',
        params.editScope.include === 'person_and_children',
      );
    } else if (params.inviteType === 'family' && params.personId) {
      const person = await this.people.findOne(params.profileId, params.personId);
      await this.ses.sendFamilyTreeInviteEmail(
        params.email,
        inviteLink,
        profile.fullName,
        person?.fullName ?? params.inviteeName ?? '',
        params.relationshipLabel ?? person?.relationshipLabel ?? 'family member',
      );
    } else {
      await this.ses.sendFriendTributeInviteEmail(
        params.email,
        inviteLink,
        profile.fullName,
        params.inviteeName ?? params.email,
      );
    }

    return { inviteLink };
  }

  async getShareByToken(token: string) {
    const invite = await this.loadPendingInvite(token);
    if (invite.inviteType !== 'share') {
      throw new NotFoundException('Share link not found');
    }
    return this.buildInvitePayload(invite);
  }

  async openShareLink(token: string) {
    const invite = await this.loadPendingInvite(token);
    if (invite.inviteType !== 'share') {
      throw new BadRequestException('Not a share link');
    }

    const tokenHash = hashToken(token);
    await this.db.update(this.table(), { tokenHash }, {
      status: 'accepted',
      acceptedAt: isoNow(),
    });

    const shareToken = this.auth.signShareToken(invite.profileId, tokenHash);
    const profile = await this.profiles.findById(invite.profileId);
    return {
      success: true,
      shareToken,
      profileId: invite.profileId,
      slug: profile?.slug,
    };
  }

  async getByToken(token: string, expectedType?: InviteType) {
    const invite = await this.loadPendingInvite(token);

    if (expectedType && invite.inviteType !== expectedType) {
      throw new NotFoundException(
        `This invitation link is for ${invite.inviteType} invites, not ${expectedType}`,
      );
    }

    return this.buildInvitePayload(invite);
  }

  async respond(
    token: string,
    action: 'accept' | 'decline' | 'correction',
    user: AuthUserPayload | null,
    correctionMessage?: string,
    expectedType?: InviteType,
  ) {
    const invite = await this.loadPendingInvite(token);

    if (expectedType && invite.inviteType !== expectedType) {
      throw new BadRequestException(
        `This invitation link is for ${invite.inviteType} invites, not ${expectedType}`,
      );
    }

    const { profileId, email, inviteType } = invite;
    const tokenHash = hashToken(token);

    if (action === 'accept') {
      // Scoped family editors accept via magic link (no admin password).
      if (inviteType === 'family' && invite.editScope) {
        await this.db.update(this.table(), { tokenHash }, {
          status: 'accepted',
          acceptedAt: isoNow(),
        });

        const editorSub = `family:${email.toLowerCase()}`;
        await this.contributors.upsertContributor(
          profileId,
          editorSub,
          email,
          invite.inviteeName ?? email,
          'contributor',
          invite.editScope,
        );

        const accessToken = this.auth.signFamilyEditorToken(
          profileId,
          email,
          tokenHash,
        );
        const profile = await this.profiles.findById(profileId);
        const people = await this.people.list(profileId);
        const editableIds = [
          ...resolveEditablePersonIds(people, invite.editScope),
        ];

        return {
          success: true,
          action: 'accepted',
          inviteType,
          accessToken,
          profileId,
          slug: profile?.slug,
          editScope: invite.editScope,
          editablePersonIds: editableIds,
        };
      }

      if (!user?.sub) {
        return { needsAuth: true, email, inviteType };
      }
      if (user.email?.toLowerCase() !== email.toLowerCase()) {
        throw new BadRequestException(
          'Sign in with the email address that received this invitation',
        );
      }

      await this.db.update(this.table(), { tokenHash }, {
        status: 'accepted',
        acceptedAt: isoNow(),
      });

      if (inviteType === 'family' && invite.personId) {
        const person = await this.people.updateInviteFields(profileId, invite.personId, {
          inviteStatus: 'accepted',
          userSub: user.sub,
          canContribute: true,
        });
        await this.contributors.upsertContributor(
          profileId,
          user.sub,
          email,
          person.fullName,
          'contributor',
        );
      } else {
        await this.contributors.upsertContributor(
          profileId,
          user.sub,
          email,
          invite.inviteeName ?? user.email,
          'friend',
        );
      }

      return { success: true, action: 'accepted', inviteType };
    }

    if (action === 'decline') {
      await this.db.update(this.table(), { tokenHash }, { status: 'declined' });

      if (inviteType === 'family' && invite.personId) {
        await this.people.updateInviteFields(profileId, invite.personId, {
          inviteStatus: 'declined',
          canContribute: false,
        });
      }

      return { success: true, action: 'declined', inviteType };
    }

    if (inviteType !== 'family' || !invite.personId) {
      throw new BadRequestException('Correction requests are only available for family invitations');
    }

    await this.people.updateInviteFields(profileId, invite.personId, {
      inviteStatus: 'needs_correction',
      correctionMessage: correctionMessage ?? '',
    });
    return { success: true, action: 'needs_correction', inviteType };
  }

  private async loadPendingInvite(token: string): Promise<InviteRecord> {
    const tokenHash = hashToken(token);
    const invite = await this.db.get<InviteRecord>(this.table(), { tokenHash });
    if (!invite || invite.status !== 'pending') {
      throw new NotFoundException('Invite not found or expired');
    }
    if (new Date(invite.expiresAt) < new Date()) {
      await this.db.update(this.table(), { tokenHash }, { status: 'expired' });
      throw new NotFoundException('Invite has expired');
    }
    return {
      ...invite,
      inviteType: invite.inviteType ?? 'family',
    };
  }

  private async buildInvitePayload(invite: InviteRecord) {
    const profile = await this.profiles.findById(invite.profileId);
    if (!profile) throw new NotFoundException('Invite data incomplete');

    let person: PersonRecord | null = null;
    if (invite.inviteType === 'family' && invite.personId) {
      person = await this.people.findOne(invite.profileId, invite.personId);
      if (!person) throw new NotFoundException('Family member no longer on this tree');
    }

    let editablePersonIds: string[] | undefined;
    if (invite.editScope) {
      const people = await this.people.list(invite.profileId);
      editablePersonIds = [...resolveEditablePersonIds(people, invite.editScope)];
    }

    return {
      invite: {
        email: invite.email,
        expiresAt: invite.expiresAt,
        inviteType: invite.inviteType,
        inviteeName: invite.inviteeName,
        editScope: invite.editScope,
      },
      profile,
      person,
      editablePersonIds,
    };
  }
}
