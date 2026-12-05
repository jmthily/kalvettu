import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { PeopleService } from '../people/people.service';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { CurrentUser } from '../auth/user.decorator';
import type { AuthUserPayload } from '../common/types';
import { ProfileOwnerGuard } from '../common/guards/profile-owner.guard';
import { RequirePermission } from '../common/require-permission.decorator';
import { HistoryService } from '../history/history.service';
import { toFamilyMember } from '../common/memorial-mapper';
import {
  CreatePersonDto,
  ReorderPeopleDto,
  UpdatePersonDto,
} from '../people/dto/person.dto';

@Controller('memorials/:memorialId/people')
@RequirePermission('family')
export class MemorialPeopleController {
  constructor(
    private readonly people: PeopleService,
    private readonly history: HistoryService,
  ) {}

  @Get('public')
  async listPublic(@Param('memorialId') memorialId: string) {
    const people = await this.people.list(memorialId, true);
    return people.map(toFamilyMember);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Get()
  async list(@Param('memorialId') memorialId: string) {
    const people = await this.people.list(memorialId);
    return people.map(toFamilyMember);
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
    return people.map(toFamilyMember);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Post()
  async create(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Body() dto: CreatePersonDto,
  ) {
    const person = await this.people.create(memorialId, dto);
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'create',
      entity: 'person',
      entityId: person.personId,
      summary: `Added family member ${person.fullName} (${person.relationshipLabel})`,
    });
    return toFamilyMember(person);
  }

  @UseGuards(AdminAuthGuard, ProfileOwnerGuard)
  @Patch(':personId')
  async update(
    @CurrentUser() user: AuthUserPayload,
    @Param('memorialId') memorialId: string,
    @Param('personId') personId: string,
    @Body() dto: UpdatePersonDto,
  ) {
    const person = await this.people.update(memorialId, personId, dto);
    await this.history.record({
      memorialId,
      actorEmail: user.email ?? user.sub,
      action: 'update',
      entity: 'person',
      entityId: personId,
      summary: `Updated family member ${person.fullName} (${person.relationshipLabel})`,
    });
    return toFamilyMember(person);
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
