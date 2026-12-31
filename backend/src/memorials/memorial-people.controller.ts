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
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PeopleService } from '../people/people.service';
import { ProfilesService } from '../profiles/profiles.service';
import { ContributorsService } from '../contributors/contributors.service';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { CurrentUser } from '../auth/user.decorator';
import type {
  AuthUserPayload,
  FamilyEditScope,
  PersonRecord,
  ProfileRecord,
} from '../common/types';
import { AuthService } from '../auth/auth.service';
import { bestFamilyNameMatch } from '../people/family-name-match';
import {
  applyImportMappings,
  filterToDescendantBranch,
  rerootFamilyTree,
  suggestRerootAnchor,
} from '../people/family-tree-reroot';
import {
  finalizeMemorialImportPeople,
  linkedSourceMemorialId,
  repairFamilyTreeExportPeople,
} from '../people/family-tree-export-repair';
import { ProfileOwnerGuard } from '../common/guards/profile-owner.guard';
import { FamilyTreeAccessGuard } from '../common/guards/family-tree-access.guard';
import { RequirePermission } from '../common/require-permission.decorator';
import { HistoryService } from '../history/history.service';
import { toFamilyMember } from '../common/memorial-mapper';
import { resolveEditablePersonIds } from '../people/family-edit-scope';
import {
  BulkDeletePeopleDto,
  CreatePersonDto,
  ReorderPeopleDto,
  UpdatePersonDto,
} from '../people/dto/person.dto';
import {
  FamilyTreeExportPersonDto,
  ImportFamilyTreeDto,
  ImportFamilyTreeFromMemorialDto,
} from '../people/dto/family-tree-transfer.dto';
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
    private readonly auth: AuthService,
  ) {}

  private memorialNames(profile: ProfileRecord) {
    return [profile.fullName, profile.tamilName, profile.knownAs];
  }

  private async canReadSourceMemorial(
    user: AuthUserPayload,
    source: ProfileRecord,
  ) {
    if (await this.auth.canAccessMemorial(user, source.profileId, 'family')) {
      return true;
    }
    return (source.privacyLevel ?? 'public') === 'public';
  }

  private graphRootFor(
    memorial: ProfileRecord,
  ): {
    memorialId: string;
    slug: string;
    fullName: string;
    tamilName?: string | null;
    knownAs?: string | null;
    gender?: 'male' | 'female' | 'other' | null;
  } {
    return {
      memorialId: memorial.profileId,
      slug: memorial.slug,
      fullName: memorial.fullName,
      tamilName: memorial.tamilName,
      knownAs: memorial.knownAs,
      gender: memorial.gender,
    };
  }

  private async referencePeopleExport(
    user: AuthUserPayload,
    sourceMemorialId?: string | null,
  ): Promise<FamilyTreeExportPersonDto[] | undefined> {
    const id = sourceMemorialId?.trim();
    if (!id) return undefined;
    const source = await this.profiles.findById(id);
    if (!source || source.profileType !== 'memorial') return undefined;
    if (!(await this.canReadSourceMemorial(user, source))) return undefined;
    const sourcePeople = await this.people.list(source.profileId);
    const tree = this.people.buildFamilyTreeExport(source, sourcePeople);
    return repairFamilyTreeExportPeople(tree.people, undefined, {
      memorialId: source.profileId,
      slug: source.slug,
      fullName: source.fullName,
      tamilName: source.tamilName,
      knownAs: source.knownAs,
      gender: source.gender,
    });
  }

  private async resolveLinkedMemorial(dto: {
    isLiving?: boolean;
    linkedMemorialId?: string | null;
    linkedMemorialSlug?: string | null;
  }) {
    if (dto.isLiving !== false) {
      return { linkedMemorialId: null, linkedMemorialSlug: null };
    }
    const id = dto.linkedMemorialId?.trim();
    const slug = dto.linkedMemorialSlug?.trim();
    if (!id && !slug) {
      return {
        linkedMemorialId: dto.linkedMemorialId,
        linkedMemorialSlug: dto.linkedMemorialSlug,
      };
    }
    const profile = id
      ? await this.profiles.findById(id)
      : await this.profiles.findBySlug(slug!);
    if (!profile || profile.profileType !== 'memorial') {
      throw new BadRequestException('That memorial page was not found.');
    }
    return {
      linkedMemorialId: profile.profileId,
      linkedMemorialSlug: profile.slug,
    };
  }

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

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Get('memorial-matches')
  async memorialMatches(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Query('name') name?: string,
  ) {
    const query = name?.trim() ?? '';
    if (query.length < 2) return [];
    const profiles = await this.profiles.listAll();
    const matches = [];
    for (const profile of profiles) {
      if (profile.profileType !== 'memorial') continue;
      if (profile.profileId === memorialId) continue;
      const match = bestFamilyNameMatch([query], this.memorialNames(profile));
      if (!match) continue;
      const accessible = await this.auth.canAccessMemorial(
        user,
        profile.profileId,
      );
      const isPublic = (profile.privacyLevel ?? 'public') === 'public';
      if (!accessible && !isPublic) continue;
      matches.push({
        memorialId: profile.profileId,
        slug: profile.slug,
        fullName: profile.fullName,
        tamilName: profile.tamilName ?? null,
        knownAs: profile.knownAs ?? null,
        dateOfPassing: profile.dateOfPassing ?? null,
        match,
      });
    }
    return matches
      .sort((a, b) => {
        if (a.match !== b.match) return a.match === 'exact' ? -1 : 1;
        return a.fullName.localeCompare(b.fullName);
      })
      .slice(0, 8);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Get('import-sources')
  async importSources(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Query('q') q?: string,
  ) {
    const query = q?.trim() ?? '';
    const profiles = await this.profiles.listAll();
    const sources = [];
    for (const profile of profiles) {
      if (profile.profileType !== 'memorial') continue;
      if (profile.profileId === memorialId) continue;
      const accessible = await this.auth.canAccessMemorial(
        user,
        profile.profileId,
        'family',
      );
      const isPublic = (profile.privacyLevel ?? 'public') === 'public';
      if (!accessible && !isPublic) continue;
      if (
        query &&
        !bestFamilyNameMatch([query], this.memorialNames(profile))
      ) {
        continue;
      }
      sources.push({
        memorialId: profile.profileId,
        slug: profile.slug,
        fullName: profile.fullName,
        tamilName: profile.tamilName ?? null,
        knownAs: profile.knownAs ?? null,
      });
    }
    return sources
      .sort((a, b) => a.fullName.localeCompare(b.fullName))
      .slice(0, 20);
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
  @Post('repair-tree-links')
  async repairTreeLinks(@Param('memorialId') memorialId: string) {
    const memorial = await this.profiles.findById(memorialId);
    if (!memorial) throw new NotFoundException('Memorial not found');
    await this.people.syncDescendantParentLinksFromGraph(
      memorialId,
      this.graphRootFor(memorial),
    );
    const people = await this.people.list(memorialId);
    return {
      repaired: true,
      people: await Promise.all(people.map((p) => this.toFamilyMemberWithPhoto(p))),
    };
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Get('export')
  async exportTree(@Param('memorialId') memorialId: string) {
    const memorial = await this.profiles.findById(memorialId);
    if (!memorial) throw new NotFoundException('Memorial not found');
    const people = await this.people.list(memorialId);
    const tree = this.people.buildFamilyTreeExport(memorial, people);
    return {
      ...tree,
      people: repairFamilyTreeExportPeople(tree.people, undefined, {
        memorialId: memorial.profileId,
        slug: memorial.slug,
        fullName: memorial.fullName,
        tamilName: memorial.tamilName,
        knownAs: memorial.knownAs,
        gender: memorial.gender,
      }),
    };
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
    const referencePeople = await this.referencePeopleExport(
      user,
      linkedSourceMemorialId(dto.tree.people) ?? undefined,
    );
    const repairedPeople = repairFamilyTreeExportPeople(
      dto.tree.people,
      referencePeople,
    );
    const result = await this.people.importFamilyTree(
      memorialId,
      { ...dto.tree, people: repairedPeople },
      mode,
      { graphRoot: this.graphRootFor(memorial) },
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
  @Get('import-from/:sourceMemorialId/preview')
  async previewImportFromMemorial(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Param('sourceMemorialId') sourceMemorialId: string,
    @Query('anchorTempId') anchorTempId?: string,
    @Query('branchTempId') branchTempId?: string,
  ) {
    return this.buildImportFromMemorialPreview(
      user,
      memorialId,
      sourceMemorialId,
      anchorTempId,
      branchTempId,
    );
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Post('import-from/:sourceMemorialId')
  async importFromMemorial(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Param('sourceMemorialId') sourceMemorialId: string,
    @Body() dto: ImportFamilyTreeFromMemorialDto,
  ) {
    if (!dto.anchorTempId?.trim()) {
      throw new BadRequestException(
        'Choose who this memorial person is on the other family tree.',
      );
    }
    const targetMemorial = await this.profiles.findById(memorialId);
    if (!targetMemorial) throw new NotFoundException('Memorial not found');

    const preview = await this.buildImportFromMemorialPreview(
      user,
      memorialId,
      sourceMemorialId,
      dto.anchorTempId,
      dto.branchTempId,
    );
    if (!preview.anchorTempId || !preview.remapped) {
      throw new BadRequestException(
        'Choose who this memorial person is on the other family tree.',
      );
    }
    let mappedPeople = applyImportMappings(preview.people, dto.mappings);
    const referencePeople = await this.referencePeopleExport(
      user,
      sourceMemorialId,
    );
    const rerootSource = {
      memorialId: preview.source.memorialId,
      slug: preview.source.slug,
      fullName: preview.source.fullName,
      tamilName: preview.source.tamilName,
    };
    mappedPeople = finalizeMemorialImportPeople(mappedPeople, {
      anchorTempId: dto.anchorTempId,
      source: rerootSource,
      reference: referencePeople,
    });
    if (mappedPeople.length === 0) {
      throw new BadRequestException(
        'Choose at least one family member to import.',
      );
    }
    const mode = dto.mode ?? 'merge';
    const incoming = mappedPeople.length;
    if (mode === 'replace') {
      await this.entitlements.requireFamilyTreeCapacity(memorialId, 0, incoming);
    } else {
      await this.assertTreeRoom(memorialId, incoming);
    }
    const result = await this.people.importFamilyTree(
      memorialId,
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        sourceMemorial: {
          memorialId: preview.source.memorialId,
          fullName: preview.source.fullName,
        },
        people: mappedPeople,
      },
      mode,
      { skipRepair: true, graphRoot: this.graphRootFor(targetMemorial) },
    );
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'import',
      entity: 'person',
      summary: `Imported family tree (${result.imported} people, ${mode}) from ${preview.source.fullName}, remapped for this memorial`,
    });
    const people = await this.people.list(memorialId);
    return {
      ...result,
      people: await Promise.all(people.map((p) => this.toFamilyMemberWithPhoto(p))),
    };
  }

  private async buildImportFromMemorialPreview(
    user: AuthUserPayload,
    memorialId: string,
    sourceMemorialId: string,
    anchorTempId?: string,
    branchTempId?: string,
  ) {
    if (sourceMemorialId === memorialId) {
      throw new BadRequestException('Choose a different memorial to import from.');
    }
    const target = await this.profiles.findById(memorialId);
    const source = await this.profiles.findById(sourceMemorialId);
    if (!target || !source || source.profileType !== 'memorial') {
      throw new NotFoundException('Memorial not found');
    }
    if (!(await this.canReadSourceMemorial(user, source))) {
      throw new NotFoundException('Memorial not found');
    }
    const sourcePeople = await this.people.list(
      sourceMemorialId,
      !(await this.auth.canAccessMemorial(user, sourceMemorialId, 'family')),
    );
    const exportTree = this.people.buildFamilyTreeExport(source, sourcePeople);
    const rerootSource = {
      memorialId: source.profileId,
      slug: source.slug,
      fullName: source.fullName,
      tamilName: source.tamilName,
      knownAs: source.knownAs,
      gender: source.gender,
    };
    const sourcePeopleForGraph = repairFamilyTreeExportPeople(
      exportTree.people,
      undefined,
      rerootSource,
    );
    const suggestedAnchor = suggestRerootAnchor(
      rerootSource,
      sourcePeopleForGraph,
      target,
    );
    const resolvedAnchor = anchorTempId?.trim() || null;
    const resolvedBranch = branchTempId?.trim() || null;
    const sourceChoices = [
      {
        tempId: '__source_memorial__',
        fullName: source.fullName,
        relationshipLabel: 'Memorial person',
        relationshipGroup: undefined as
          | 'parent'
          | 'spouse'
          | 'sibling'
          | 'child'
          | 'other'
          | undefined,
      },
      ...sourcePeopleForGraph.map((person) => ({
        tempId: person.tempId,
        fullName: person.fullName,
        relationshipLabel: person.relationshipLabel,
        relationshipGroup: person.relationshipGroup,
      })),
    ];
    const sourceById = new Map(sourceChoices.map((person) => [person.tempId, person]));

    let people = sourcePeopleForGraph.map((person) => ({
      ...person,
      sourceRelationshipLabel: person.relationshipLabel,
      sourceRelationshipGroup: person.relationshipGroup,
    }));
    let remapped = false;
    if (resolvedAnchor) {
      try {
        people = rerootFamilyTree(
          rerootSource,
          sourcePeopleForGraph,
          resolvedAnchor,
        ).map((person) => {
          const original = sourceById.get(person.tempId);
          return {
            ...person,
            sourceRelationshipLabel:
              original?.relationshipLabel ?? person.relationshipLabel,
            sourceRelationshipGroup: original?.relationshipGroup,
          };
        });
        remapped = true;
      } catch {
        throw new BadRequestException(
          'That person is not on the source family tree.',
        );
      }
      if (resolvedBranch) {
        try {
          people = filterToDescendantBranch(
            people,
            rerootSource,
            sourcePeopleForGraph,
            resolvedBranch,
            resolvedAnchor,
          );
        } catch {
          throw new BadRequestException(
            'That person is not on the source family tree.',
          );
        }
      }
      const referencePeople = await this.referencePeopleExport(
        user,
        sourceMemorialId,
      );
      people = finalizeMemorialImportPeople(people, {
        anchorTempId: resolvedAnchor,
        source: rerootSource,
        reference: referencePeople,
      }).map((person) => {
        const original = sourceById.get(person.tempId);
        return {
          ...person,
          sourceRelationshipLabel:
            original?.relationshipLabel ?? person.relationshipLabel,
          sourceRelationshipGroup: original?.relationshipGroup,
        };
      });
    }
    return {
      source: {
        memorialId: source.profileId,
        slug: source.slug,
        fullName: source.fullName,
        tamilName: source.tamilName ?? null,
      },
      target: {
        memorialId: target.profileId,
        fullName: target.fullName,
        tamilName: target.tamilName ?? null,
      },
      suggestedAnchorTempId: suggestedAnchor,
      anchorTempId: resolvedAnchor,
      branchTempId: remapped ? resolvedBranch : null,
      remapped,
      anchorChoices: sourceChoices.map((person) => ({
        tempId: person.tempId,
        fullName: person.fullName,
        relationshipLabel: person.relationshipLabel,
      })),
      people,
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
    const linked = await this.resolveLinkedMemorial(dto);
    const person = await this.people.create(memorialId, {
      ...dto,
      linkedMemorialId: linked.linkedMemorialId ?? undefined,
      linkedMemorialSlug: linked.linkedMemorialSlug ?? undefined,
    });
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

    const existing = await this.people.findOne(memorialId, personId);
    if (!existing) throw new NotFoundException('Person not found');
    const shouldResolveLink =
      user.role !== 'family_editor' &&
      (dto.isLiving !== undefined ||
        dto.linkedMemorialId !== undefined ||
        dto.linkedMemorialSlug !== undefined);
    const linked = shouldResolveLink
      ? await this.resolveLinkedMemorial({
          isLiving: dto.isLiving ?? existing.isLiving,
          linkedMemorialId:
            dto.linkedMemorialId !== undefined
              ? dto.linkedMemorialId
              : existing.linkedMemorialId,
          linkedMemorialSlug:
            dto.linkedMemorialSlug !== undefined
              ? dto.linkedMemorialSlug
              : existing.linkedMemorialSlug,
        })
      : {};
    const person = await this.people.update(memorialId, personId, {
      ...safeDto,
      ...linked,
    });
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
  @Post('bulk-delete')
  async bulkRemove(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Body() dto: BulkDeletePeopleDto,
  ) {
    const result = await this.people.deleteMany(memorialId, dto.personIds);
    if (result.deleted.length === 0) {
      throw new NotFoundException('No matching family members to remove');
    }
    const names = result.deleted.map((person) => person.fullName);
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'delete',
      entity: 'person',
      summary:
        names.length === 1
          ? `Removed family member ${names[0]}`
          : `Removed ${names.length} family members: ${names.join(', ')}`,
      detail: { personIds: result.deleted.map((person) => person.personId) },
    });
    return {
      success: true,
      deleted: result.deleted.length,
      missing: result.missing,
    };
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Delete(':personId')
  async remove(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Param('personId') personId: string,
  ) {
    const result = await this.people.deleteMany(memorialId, [personId]);
    const existing = result.deleted[0];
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
