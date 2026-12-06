import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ProfilesService } from '../../profiles/profiles.service';
import { ContributorsService } from '../../contributors/contributors.service';
import { PeopleService } from '../../people/people.service';
import { AuthService } from '../../auth/auth.service';
import { AuthUserPayload, type MemorialPermission } from '../types';
import { MEMORIAL_PERMISSION_KEY } from '../require-permission.decorator';
import { canEditPerson } from '../../people/family-edit-scope';

/**
 * Admin with `family` grant, or a scoped family_editor for this memorial.
 * For routes with `:personId`, editors must be in-scope for that person.
 */
@Injectable()
export class FamilyTreeAccessGuard implements CanActivate {
  constructor(
    private readonly profiles: ProfilesService,
    private readonly auth: AuthService,
    private readonly contributors: ContributorsService,
    private readonly people: PeopleService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const memorialId =
      req.params.memorialId ??
      req.params.profileId ??
      req.params.id ??
      req.body?.memorialId ??
      req.body?.profileId;
    const user = req.user as AuthUserPayload | undefined;
    if (!user?.sub) throw new ForbiddenException();
    if (!memorialId) throw new ForbiddenException('Memorial id required');

    const profile = await this.profiles.findById(memorialId);
    if (!profile) throw new NotFoundException('Memorial not found');

    if (user.role === 'admin') {
      const permission = this.reflector.getAllAndOverride<
        MemorialPermission | undefined
      >(MEMORIAL_PERMISSION_KEY, [context.getHandler(), context.getClass()]);
      if (await this.auth.canAccessMemorial(user, memorialId, permission)) {
        req.familyAccess = { kind: 'admin' };
        return true;
      }
      throw new ForbiddenException(
        permission
          ? `No ${permission} permission for this memorial`
          : 'No access to this memorial',
      );
    }

    if (user.role === 'family_editor' && user.profileId === memorialId) {
      const contributor = await this.contributors.findOne(memorialId, user.sub);
      if (!contributor?.editScope) {
        throw new ForbiddenException('No family edit permission on this memorial');
      }

      const personId = req.params.personId as string | undefined;
      if (personId) {
        const people = await this.people.list(memorialId);
        if (!canEditPerson(people, contributor.editScope, personId)) {
          throw new ForbiddenException(
            'You can only update the people you were invited to edit',
          );
        }
      }

      req.familyAccess = {
        kind: 'editor',
        editScope: contributor.editScope,
      };
      return true;
    }

    throw new ForbiddenException('Not authorized for this family tree');
  }
}
