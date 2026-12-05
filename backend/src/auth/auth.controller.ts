import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { AdminAuthGuard } from './admin-auth.guard';
import { CurrentUser } from './user.decorator';
import type { AuthUserPayload } from '../common/types';
import { AdminLoginDto } from './dto/admin-login.dto';
import { AdminSetupDto } from './dto/admin-setup.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { InviteAdminDto } from './dto/invite-admin.dto';
import { AcceptAdminInviteDto } from './dto/accept-admin-invite.dto';
import { UpdateAdminGrantsDto } from './dto/update-admin-grants.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** First-time setup — creates the admin account in DynamoDB. */
  @Post('setup')
  setup(@Body() dto: AdminSetupDto) {
    return this.auth.setupAdmin(dto.email, dto.password);
  }

  /** Admin login — email + password from KalvettuAdmins table. */
  @Post('login')
  login(@Body() dto: AdminLoginDto) {
    return this.auth.login(dto.email, dto.password);
  }

  @UseGuards(AdminAuthGuard)
  @Post('change-password')
  changePassword(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.auth.changePassword(
      user,
      dto.currentPassword,
      dto.newPassword,
    );
  }

  @Post('forgot-password')
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.auth.requestPasswordReset(dto.email);
  }

  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto.token, dto.newPassword);
  }

  /** Current admin identity: owner flag + granted memorial IDs. */
  @UseGuards(AdminAuthGuard)
  @Get('me')
  me(@CurrentUser() user: AuthUserPayload) {
    return this.auth.getMe(user);
  }

  /** Owner only: all admin accounts and their memorial grants. */
  @UseGuards(AdminAuthGuard)
  @Get('admins')
  listAdmins(@CurrentUser() user: AuthUserPayload) {
    return this.auth.listAdmins(user);
  }

  /** Owner only: invite a new admin (or update grants if they exist). */
  @UseGuards(AdminAuthGuard)
  @Post('invite-admin')
  inviteAdmin(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: InviteAdminDto,
  ) {
    return this.auth.inviteAdmin(user, dto.email, {
      memorialIds: dto.memorialIds,
      grants: dto.grants as never,
    });
  }

  /** Owner only: pending / expired / accepted admin invite emails. */
  @UseGuards(AdminAuthGuard)
  @Get('admin-invites')
  listAdminInvites(@CurrentUser() user: AuthUserPayload) {
    return this.auth.listAdminInvites(user);
  }

  /** Owner only: resend a pending or expired admin invite (new link + expiry). */
  @UseGuards(AdminAuthGuard)
  @Post('admin-invites/:inviteId/resend')
  resendAdminInvite(
    @CurrentUser() user: AuthUserPayload,
    @Param('inviteId') inviteId: string,
  ) {
    return this.auth.resendAdminInvite(user, decodeURIComponent(inviteId));
  }

  /** Invited admin sets a password and activates their account. */
  @Post('accept-invite')
  acceptInvite(@Body() dto: AcceptAdminInviteDto) {
    return this.auth.acceptAdminInvite(dto.token, dto.password);
  }

  /** Owner only: change which memorials an admin can fully manage. */
  @UseGuards(AdminAuthGuard)
  @Patch('admins/:email/grants')
  updateGrants(
    @CurrentUser() user: AuthUserPayload,
    @Param('email') email: string,
    @Body() dto: UpdateAdminGrantsDto,
  ) {
    return this.auth.updateAdminGrants(user, decodeURIComponent(email), {
      memorialIds: dto.memorialIds,
      grants: dto.grants as never,
    });
  }

  /** Owner only: remove an invited admin account. */
  @UseGuards(AdminAuthGuard)
  @Delete('admins/:email')
  removeAdmin(
    @CurrentUser() user: AuthUserPayload,
    @Param('email') email: string,
  ) {
    return this.auth.removeAdmin(user, decodeURIComponent(email));
  }
}
