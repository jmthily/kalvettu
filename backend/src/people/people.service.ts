import { Injectable, NotFoundException } from '@nestjs/common';
import { DynamoDbService } from '../dynamodb/dynamodb.service';
import { PersonRecord } from '../common/types';
import { isoNow, newId, omitUndefined } from '../common/utils';
import {
  CreatePersonDto,
  RelationshipGroup,
  UpdatePersonDto,
} from './dto/person.dto';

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
      email: p.inviteStatus === 'declined' ? undefined : p.email,
      phone: p.inviteStatus === 'declined' ? undefined : p.phone,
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
    await this.db.delete(this.table(), { profileId, personId });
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
}
