import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PeopleService } from '../people/people.service';
import { ProfilesService } from '../profiles/profiles.service';
import { ContributorsService } from '../contributors/contributors.service';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { CurrentUser } from '../auth/user.decorator';
import type { AuthUserPayload, FamilyEditScope, PersonRecord } from '../common/types';
import { ProfileOwnerGuard } from '../common/guards/profile-owner.guard';
import { FamilyTreeAccessGuard } from '../common/guards/family-tree-access.guard';
import { RequirePermission } from '../common/require-permission.decorator';
import { HistoryService } from '../history/history.service';
import { toFamilyMember } from '../common/memorial-mapper';
import { resolveEditablePersonIds } from '../people/family-edit-scope';
import {
  CreatePersonDto,
  ReorderPeopleDto,
  UpdatePersonDto,
} from '../people/dto/person.dto';
import { ImportFamilyTreeDto } from '../people/dto/family-tree-transfer.dto';
import { S3Service } from '../s3/s3.service';
import {
  PersonPhotoConfirmDto,
  PersonPhotoPresignDto,
} from './dto/person-photo.dto';
import { EntitlementsService } from '../billing/entitlements/entitlements.service';

const S3_PHOTO_PREFIX = 's3:';

@Controller('memorials/:memorialId/people')
@RequirePermission('family')
export class MemorialPeopleController {
  constructor(
    private readonly people: PeopleService,
    private readonly profiles: ProfilesService,
    private readonly contributors: ContributorsService,
    private readonly history: HistoryService,
    private readonly s3: S3Service,
    private readonly entitlements: EntitlementsService,
  ) {}

  private async assertTreeRoom(memorialId: string, additional = 1) {
    const people = await this.people.list(memorialId);
    await this.entitlements.requireFamilyTreeCapacity(
      memorialId,
      people.length,
      additional,
    );
  }

  private async toFamilyMemberWithPhoto(person: PersonRecord) {
    const dto = toFamilyMember(person);
    if (person.photoUrl?.startsWith(S3_PHOTO_PREFIX)) {
      dto.photoUrl = await this.s3.getReadUrl(
        person.photoUrl.slice(S3_PHOTO_PREFIX.length),
      );
    }
    return dto;
  }

  @Get('public')
  async listPublic(@Param('memorialId') memorialId: string) {
    const people = await this.people.list(memorialId, true);
    return Promise.all(people.map((p) => this.toFamilyMemberWithPhoto(p)));
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Get()
  async list(@Param('memorialId') memorialId: string) {
    const people = await this.people.list(memorialId);
    return Promise.all(people.map((p) => this.toFamilyMemberWithPhoto(p)));
  }

  /** Scoped editor session: memorial + people they may update. */
  @UseGuards(AdminAuthGuard, FamilyTreeAccessGuard)
  @Get('editor-context')
  async editorContext(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Req() req: { familyAccess?: { kind: string; editScope?: FamilyEditScope } },
  ) {
    const memorial = await this.profiles.findById(memorialId);
    if (!memorial) throw new NotFoundException('Memorial not found');
    const people = await this.people.list(memorialId);
    const members = await Promise.all(
      people.map((p) => this.toFamilyMemberWithPhoto(p)),
    );

    let editScope = req.familyAccess?.editScope;
    if (!editScope && user.role === 'family_editor') {
      const contributor = await this.contributors.findOne(memorialId, user.sub);
      editScope = contributor?.editScope;
    }

    const editablePersonIds = editScope
      ? [...resolveEditablePersonIds(people, editScope)]
      : people.map((p) => p.personId);

    return {
      memorial: {
        memorialId: memorial.profileId,
        fullName: memorial.fullName,
        slug: memorial.slug,
      },
      people: members,
      editablePersonIds,
      editScope: editScope ?? null,
    };
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Get('export')
  async exportTree(@Param('memorialId') memorialId: string) {
    const memorial = await this.profiles.findById(memorialId);
    if (!memorial) throw new NotFoundException('Memorial not found');
    const people = await this.people.list(memorialId);
    return this.people.buildFamilyTreeExport(memorial, people);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Post('import')
  async importTree(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Body() dto: ImportFamilyTreeDto,
  ) {
    const memorial = await this.profiles.findById(memorialId);
    if (!memorial) throw new NotFoundException('Memorial not found');

    const mode = dto.mode ?? 'merge';
    const incoming = Array.isArray(dto.tree?.people) ? dto.tree.people.length : 0;
    if (mode === 'replace') {
      await this.entitlements.requireFamilyTreeCapacity(memorialId, 0, incoming);
    } else {
      await this.assertTreeRoom(memorialId, incoming);
    }
    const result = await this.people.importFamilyTree(
      memorialId,
      dto.tree,
      mode,
    );

    const sourceName = dto.tree?.sourceMemorial?.fullName ?? 'another memorial';
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'import',
      entity: 'person',
      summary: `Imported family tree (${result.imported} people, ${mode}) from ${sourceName}`,
    });

    const people = await this.people.list(memorialId);
    return {
      ...result,
      people: await Promise.all(people.map((p) => this.toFamilyMemberWithPhoto(p))),
    };
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Put('reorder')
  async reorder(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Body() dto: ReorderPeopleDto,
  ) {
    await this.people.reorderInGroup(
      memorialId,
      dto.relationshipGroup,
      dto.personIds,
    );
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'reorder',
      entity: 'person',
      summary: `Reordered family members (${dto.relationshipGroup})`,
    });
    const people = await this.people.list(memorialId);
    return Promise.all(people.map((p) => this.toFamilyMemberWithPhoto(p)));
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Post()
  async create(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Body() dto: CreatePersonDto,
  ) {
    await this.assertTreeRoom(memorialId, 1);
    const person = await this.people.create(memorialId, dto);
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'create',
      entity: 'person',
      entityId: person.personId,
      summary: `Added family member ${person.fullName} (${person.relationshipLabel})`,
    });
    return this.toFamilyMemberWithPhoto(person);
  }

  @UseGuards(AdminAuthGuard, FamilyTreeAccessGuard)
  @Patch(':personId')
  async update(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Param('personId') personId: string,
    @Body() dto: UpdatePersonDto,
  ) {
    // Editors may fix details, not rewire the whole tree graph.
    const safeDto =
      user.role === 'family_editor'
        ? {
            fullName: dto.fullName,
            relationshipLabel: dto.relationshipLabel,
            gender: dto.gender,
            dateOfBirth: dto.dateOfBirth,
            isLiving: dto.isLiving,
            notes: dto.notes,
            email: dto.email,
            phone: dto.phone,
            photoUrl: dto.photoUrl,
          }
        : dto;

    const person = await this.people.update(memorialId, personId, safeDto);
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'update',
      entity: 'person',
      entityId: personId,
      summary: `Updated family member ${person.fullName} (${person.relationshipLabel})`,
    });
    return this.toFamilyMemberWithPhoto(person);
  }

  @UseGuards(AdminAuthGuard, FamilyTreeAccessGuard)
  @Post(':personId/photo/presign')
  async presignPersonPhoto(
    @Param('memorialId') memorialId: string,
    @Param('personId') personId: string,
    @Body() dto: PersonPhotoPresignDto,
  ) {
    const person = await this.people.findOne(memorialId, personId);
    if (!person) throw new NotFoundException('Person not found');
    this.s3.validateUpload('photo', dto.contentType, dto.fileSize);
    const fileKey = this.s3.buildPersonPhotoKey(
      memorialId,
      personId,
      dto.fileExtension,
    );
    const uploadUrl = await this.s3.getUploadUrl(fileKey, dto.contentType);
    return { fileKey, uploadUrl };
  }

  @UseGuards(AdminAuthGuard, FamilyTreeAccessGuard)
  @Post(':personId/photo/confirm')
  async confirmPersonPhoto(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Param('personId') personId: string,
    @Body() dto: PersonPhotoConfirmDto,
  ) {
    const expectedPrefix = `profiles/${memorialId}/people/${personId}/photo.`;
    if (!dto.fileKey.startsWith(expectedPrefix)) {
      throw new BadRequestException('Invalid person photo key');
    }
    const person = await this.people.update(memorialId, personId, {
      photoUrl: `${S3_PHOTO_PREFIX}${dto.fileKey}`,
    });
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'update',
      entity: 'person',
      entityId: personId,
      summary: `Updated photo for ${person.fullName}`,
    });
    return this.toFamilyMemberWithPhoto(person);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Delete(':personId')
  async remove(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Param('personId') personId: string,
  ) {
    const existing = (await this.people.list(memorialId)).find(
      (p) => p.personId === personId,
    );
    await this.people.delete(memorialId, personId);
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'delete',
      entity: 'person',
      entityId: personId,
      summary: `Removed family member ${existing?.fullName ?? personId}`,
    });
    return { success: true };
  }
}
