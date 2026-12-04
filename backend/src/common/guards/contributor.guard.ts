import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ProfilesService } from '../../profiles/profiles.service';
import { AuthUserPayload, type MemorialPermission } from '../types';
import { MEMORIAL_PERMISSION_KEY } from '../require-permission.decorator';
import { AuthService } from '../../auth/auth.service';

/** Admin or share-link contributor for this memorial. */
@Injectable()
export class ContributorGuard implements CanActivate {
  constructor(
    private readonly profiles: ProfilesService,
    private readonly auth: AuthService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const profileId =
      req.params.profileId ??
      req.params.id ??
      req.params.memorialId ??
      req.body?.memorialId;
    const user = req.user as AuthUserPayload | undefined;
    if (!user?.sub) throw new ForbiddenException();

    const profile = await this.profiles.findById(profileId);
    if (!profile) throw new NotFoundException('Profile not found');

    if (user.role === 'admin') {
      const permission = this.reflector.getAllAndOverride<
        MemorialPermission | undefined
      >(MEMORIAL_PERMISSION_KEY, [
        context.getHandler(),
        context.getClass(),
      ]);
      if (await this.auth.canAccessMemorial(user, profileId, permission)) {
        return true;
      }
      throw new ForbiddenException(
        permission
          ? `No ${permission} permission for this memorial`
          : 'No access to this memorial',
      );
    }
    if (user.role === 'share' && user.profileId === profileId) return true;

    throw new ForbiddenException('Contributor access required');
  }
}
