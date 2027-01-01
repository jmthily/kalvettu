import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DynamoDbService } from '../dynamodb/dynamodb.service';
import { PersonRecord, ProfileRecord } from '../common/types';
import { isoNow, newId, omitUndefined } from '../common/utils';
import {
  CreatePersonDto,
  RelationshipGroup,
  UpdatePersonDto,
} from './dto/person.dto';
import type {
  FamilyTreeExportDto,
  FamilyTreeExportPersonDto,
} from './dto/family-tree-transfer.dto';
import {
  fillMissingParentTempIdsFromGraph,
  normalizeFamilyTreeImportPeople,
  type RerootSourceMemorial,
} from './family-tree-reroot';
import { repairFamilyTreeExportPeople } from './family-tree-export-repair';

const GROUP_RANK: Record<RelationshipGroup, number> = {
  parent: 0,
  spouse: 1,
  sibling: 2,
  child: 3,
  other: 4,
};

function groupOf(p: PersonRecord): RelationshipGroup {
  return p.relationshipGroup ?? 'other';
}

function comparePeople(a: PersonRecord, b: PersonRecord): number {
  const ga = GROUP_RANK[groupOf(a)];
  const gb = GROUP_RANK[groupOf(b)];
  if (ga !== gb) return ga - gb;

  const aOrder = a.sortOrder;
  const bOrder = b.sortOrder;
  if (aOrder != null && bOrder != null) return aOrder - bOrder;
  if (aOrder != null) return -1;
  if (bOrder != null) return 1;
  return a.createdAt.localeCompare(b.createdAt);
}

@Injectable()
export class PeopleService {
  constructor(private readonly db: DynamoDbService) {}

  private table() {
    return this.db.table('people');
  }

  private async nextSortOrder(
    profileId: string,
    group: RelationshipGroup,
  ): Promise<number> {
    const inGroup = (await this.list(profileId)).filter(
      (p) => groupOf(p) === group,
    );
    if (inGroup.length === 0) return 1;
    const orders = inGroup
      .map((p) => p.sortOrder)
      .filter((n): n is number => n != null);
    return orders.length > 0 ? Math.max(...orders) + 1 : inGroup.length + 1;
  }

  async create(profileId: string, dto: CreatePersonDto): Promise<PersonRecord> {
    const personId = newId();
    const group = dto.relationshipGroup ?? 'other';
    const sortOrder =
      dto.sortOrder ?? (await this.nextSortOrder(profileId, group));

    const record: PersonRecord = {
      profileId,
      personId,
      fullName: dto.fullName,
      email: dto.email,
      phone: dto.phone,
      relationshipLabel: dto.relationshipLabel,
      relationshipType: dto.relationshipType,
      relationshipGroup: group,
      parentSide: dto.parentSide,
      parentRole: dto.parentRole,
      parentPersonId: dto.parentPersonId,
      spousePersonId: dto.spousePersonId,
      gender: dto.gender,
      dateOfBirth: dto.dateOfBirth,
      isLiving: dto.isLiving ?? true,
      notes: dto.notes,
      photoUrl: dto.photoUrl,
      sortOrder,
      linkedMemorialId: dto.isLiving === false ? dto.linkedMemorialId ?? undefined : undefined,
      linkedMemorialSlug:
        dto.isLiving === false ? dto.linkedMemorialSlug ?? undefined : undefined,
      treeTier: dto.treeTier,
      inviteStatus: 'not_invited',
      canContribute: false,
      createdAt: isoNow(),
    };
    await this.db.put(this.table(), record);
    return record;
  }

  async list(profileId: string, publicView = false): Promise<PersonRecord[]> {
    const people = await this.db.query<PersonRecord>(this.table(), {
      KeyConditionExpression: 'profileId = :pid',
      ExpressionAttributeValues: { ':pid': profileId },
    });
    const sorted = people.sort(comparePeople);
    if (!publicView) return sorted;
    return sorted.map((p) => ({
      ...p,
      email: undefined,
      phone: undefined,
    }));
  }

  async findOne(profileId: string, personId: string): Promise<PersonRecord | null> {
    return this.db.get<PersonRecord>(this.table(), { profileId, personId });
  }

  async update(
    profileId: string,
    personId: string,
    dto: UpdatePersonDto,
  ): Promise<PersonRecord> {
    const existing = await this.findOne(profileId, personId);
    if (!existing) throw new NotFoundException('Person not found');
    const updated: PersonRecord = {
      ...existing,
      ...omitUndefined(dto as Record<string, unknown>),
    };
    if (dto.relationshipGroup && dto.sortOrder == null) {
      updated.sortOrder = await this.nextSortOrder(profileId, dto.relationshipGroup);
    }
    if (updated.isLiving || dto.linkedMemorialId === null || dto.linkedMemorialId === '') {
      updated.linkedMemorialId = undefined;
      updated.linkedMemorialSlug = undefined;
    }
    await this.db.put(this.table(), updated);
    return updated;
  }

  async reorderInGroup(
    profileId: string,
    group: RelationshipGroup,
    personIds: string[],
  ): Promise<void> {
    for (let i = 0; i < personIds.length; i++) {
      const person = await this.findOne(profileId, personIds[i]);
      if (!person || groupOf(person) !== group) {
        throw new NotFoundException('Person not found in group');
      }
      person.sortOrder = i + 1;
      await this.db.put(this.table(), person);
    }
  }

  async delete(profileId: string, personId: string): Promise<void> {
    await this.deleteMany(profileId, [personId]);
  }

  async deleteMany(
    profileId: string,
    personIds: string[],
  ): Promise<{ deleted: PersonRecord[]; missing: string[] }> {
    const uniqueIds = [...new Set(personIds.map((id) => id.trim()).filter(Boolean))];
    const people = await this.list(profileId);
    const byId = new Map(people.map((person) => [person.personId, person]));
    const deleted: PersonRecord[] = [];
    const missing: string[] = [];

    for (const personId of uniqueIds) {
      const existing = byId.get(personId);
      if (!existing) {
        missing.push(personId);
        continue;
      }
      await this.db.delete(this.table(), { profileId, personId });
      deleted.push(existing);
    }

    if (deleted.length === 0) {
      return { deleted, missing };
    }

    const removed = new Set(deleted.map((person) => person.personId));
    const remaining = people.filter((person) => !removed.has(person.personId));
    for (const person of remaining) {
      const clearParent = Boolean(
        person.parentPersonId && removed.has(person.parentPersonId),
      );
      const clearSpouse = Boolean(
        person.spousePersonId && removed.has(person.spousePersonId),
      );
      if (!clearParent && !clearSpouse) continue;
      const updated: PersonRecord = { ...person };
      if (clearParent) updated.parentPersonId = undefined;
      if (clearSpouse) updated.spousePersonId = undefined;
      await this.db.put(this.table(), updated);
    }

    return { deleted, missing };
  }

  async findByEmail(profileId: string, email: string): Promise<PersonRecord | null> {
    const normalized = email.trim().toLowerCase();
    const people = await this.list(profileId);
    return people.find((p) => p.email?.trim().toLowerCase() === normalized) ?? null;
  }

  async findByUserSub(profileId: string, userSub: string): Promise<PersonRecord | null> {
    const people = await this.list(profileId);
    return people.find((p) => p.userSub === userSub) ?? null;
  }

  async updateInviteFields(
    profileId: string,
    personId: string,
    fields: Partial<PersonRecord>,
  ): Promise<PersonRecord> {
    const existing = await this.findOne(profileId, personId);
    if (!existing) throw new NotFoundException('Person not found');
    const updated = { ...existing, ...fields };
    await this.db.put(this.table(), updated);
    return updated;
  }

  buildFamilyTreeExport(
    memorial: ProfileRecord,
    people: PersonRecord[],
  ): FamilyTreeExportDto {
    const peopleDto: FamilyTreeExportPersonDto[] = people.map((p) => ({
      tempId: p.personId,
      fullName: p.fullName,
      relationshipLabel: p.relationshipLabel,
      relationshipGroup: p.relationshipGroup,
      treeTier: p.treeTier,
      parentSide: p.parentSide,
      parentRole: p.parentRole,
      parentTempId: p.parentPersonId ?? null,
      spouseTempId: p.spousePersonId ?? null,
      gender: p.gender,
      sortOrder: p.sortOrder,
      dateOfBirth: p.dateOfBirth ?? null,
      isLiving: p.isLiving,
      notes: p.notes ?? null,
      email: p.email ?? null,
      phone: p.phone ?? null,
      linkedMemorialId: p.linkedMemorialId ?? null,
      linkedMemorialSlug: p.linkedMemorialSlug ?? null,
    }));

    return {
      version: 1,
      exportedAt: isoNow(),
      sourceMemorial: {
        memorialId: memorial.profileId,
        fullName: memorial.fullName,
        gender: memorial.gender,
        siblingOrder: memorial.siblingOrder,
      },
      people: peopleDto,
    };
  }

  /**
   * Import a portable family tree onto a memorial.
   * Creates new person ids and remaps parent/spouse edges.
   * Photos / invites are not copied (memorial-scoped).
   */
  async importFamilyTree(
    profileId: string,
    tree: FamilyTreeExportDto,
    mode: 'merge' | 'replace' = 'merge',
    options?: { skipRepair?: boolean; graphRoot?: RerootSourceMemorial },
  ): Promise<{ imported: number; mode: 'merge' | 'replace' }> {
    if (!tree || tree.version !== 1) {
      throw new BadRequestException('Unsupported family tree export version');
    }
    if (!Array.isArray(tree.people)) {
      throw new BadRequestException('Family tree export is missing people');
    }

    if (mode === 'replace') {
      const existing = await this.list(profileId);
      for (const person of existing) {
        await this.delete(profileId, person.personId);
      }
    }

    let people: FamilyTreeExportPersonDto[];
    if (options?.skipRepair) {
      people = tree.people;
    } else {
      const source = tree.sourceMemorial?.fullName?.trim()
        ? {
            memorialId: tree.sourceMemorial.memorialId,
            slug: '',
            fullName: tree.sourceMemorial.fullName,
            gender: tree.sourceMemorial.gender ?? null,
          }
        : undefined;
      const repaired = repairFamilyTreeExportPeople(
        tree.people,
        undefined,
        source,
      );
      people = normalizeFamilyTreeImportPeople(repaired);
    }
    const idMap = new Map<string, string>();

    // Pass 1: create people without graph edges.
    for (const entry of people) {
      if (!entry.tempId?.trim() || !entry.fullName?.trim() || !entry.relationshipLabel?.trim()) {
        throw new BadRequestException(
          'Each exported person needs tempId, fullName, and relationshipLabel',
        );
      }
      if (idMap.has(entry.tempId)) {
        throw new BadRequestException(`Duplicate tempId in export: ${entry.tempId}`);
      }

      const created = await this.create(profileId, {
        fullName: entry.fullName.trim(),
        relationshipLabel: entry.relationshipLabel.trim(),
        relationshipGroup: entry.relationshipGroup,
        treeTier: entry.treeTier ?? undefined,
        parentSide: entry.parentSide,
        parentRole: entry.parentRole,
        gender: entry.gender,
        sortOrder: entry.sortOrder,
        dateOfBirth: entry.dateOfBirth ?? undefined,
        isLiving: entry.isLiving,
        notes: entry.notes ?? undefined,
        email: entry.email ?? undefined,
        phone: entry.phone ?? undefined,
        linkedMemorialId: entry.linkedMemorialId ?? undefined,
        linkedMemorialSlug: entry.linkedMemorialSlug ?? undefined,
      });
      idMap.set(entry.tempId, created.personId);
    }

    // Pass 2: remap parent/spouse links (parents before children when possible).
    const byTempId = new Map(people.map((entry) => [entry.tempId, entry]));
    const linkOrder = [...people].sort((a, b) => {
      const depth = (tempId: string, seen = new Set<string>()): number => {
        if (seen.has(tempId)) return 0;
        seen.add(tempId);
        const row = byTempId.get(tempId);
        if (!row?.parentTempId || !byTempId.has(row.parentTempId)) return 0;
        return 1 + depth(row.parentTempId, seen);
      };
      return depth(a.tempId) - depth(b.tempId);
    });

    for (const entry of linkOrder) {
      const newIdForPerson = idMap.get(entry.tempId);
      if (!newIdForPerson) continue;

      const parentPersonId = entry.parentTempId
        ? idMap.get(entry.parentTempId)
        : undefined;
      const spousePersonId = entry.spouseTempId
        ? idMap.get(entry.spouseTempId)
        : undefined;

      if (!parentPersonId && !spousePersonId) continue;

      const group = entry.relationshipGroup ?? 'other';
      const relationshipGroup =
        parentPersonId &&
        group !== 'parent' &&
        group !== 'sibling' &&
        group !== 'spouse'
          ? ('child' as const)
          : group;

      await this.update(profileId, newIdForPerson, {
        parentPersonId,
        spousePersonId,
        relationshipGroup,
        treeTier: entry.treeTier ?? undefined,
      });
    }

    if (options?.graphRoot?.fullName?.trim()) {
      await this.syncDescendantParentLinksFromGraph(
        profileId,
        options.graphRoot,
      );
    }

    return { imported: people.length, mode };
  }

  /** Re-link orphans on the target memorial using the same graph rules as export repair. */
  async syncDescendantParentLinksFromGraph(
    profileId: string,
    graphRoot: RerootSourceMemorial,
  ): Promise<void> {
    const rows = await this.list(profileId);
    if (rows.length === 0) return;

    const exportPeople: FamilyTreeExportPersonDto[] = rows.map((p) => ({
      tempId: p.personId,
      fullName: p.fullName,
      relationshipLabel: p.relationshipLabel,
      relationshipGroup: p.relationshipGroup,
      parentSide: p.parentSide,
      parentRole: p.parentRole,
      parentTempId: p.parentPersonId ?? null,
      spouseTempId: p.spousePersonId ?? null,
      gender: p.gender,
      sortOrder: p.sortOrder,
      dateOfBirth: p.dateOfBirth ?? null,
      isLiving: p.isLiving,
    }));

    const filled = fillMissingParentTempIdsFromGraph(graphRoot, exportPeople);
    const normalized = normalizeFamilyTreeImportPeople(filled);

    for (const entry of normalized) {
      const existing = rows.find((row) => row.personId === entry.tempId);
      if (!existing) continue;

      const parentPersonId = entry.parentTempId ?? undefined;
      const hadParent = existing.parentPersonId ?? undefined;
      const parentChanged = parentPersonId !== hadParent;
      const promoteChild =
        Boolean(parentPersonId) &&
        (existing.relationshipGroup === 'other' || existing.relationshipGroup == null);

      if (!parentChanged && !promoteChild) continue;

      const group = entry.relationshipGroup ?? existing.relationshipGroup;
      const relationshipGroup =
        parentPersonId &&
        group !== 'parent' &&
        group !== 'sibling' &&
        group !== 'spouse'
          ? ('child' as const)
          : group;

      await this.update(profileId, entry.tempId, {
        parentPersonId,
        relationshipGroup,
      });
    }
  }
}
