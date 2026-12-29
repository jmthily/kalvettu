import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { ProfileOwnerGuard } from '../common/guards/profile-owner.guard';
import { RequirePermission } from '../common/require-permission.decorator';
import { CurrentUser } from '../auth/user.decorator';
import type { AuthUserPayload } from '../common/types';
import { BooksService } from './books.service';
import { ConfirmBookPdfDto, PresignBookPdfDto } from './dto/book.dto';

@Controller('memorials/:id/books')
@UseGuards(AdminAuthGuard, ProfileOwnerGuard)
@RequirePermission('memorial')
export class BooksController {
  constructor(private readonly books: BooksService) {}

  @Get('limits')
  limits(@Param('id') id: string) {
    return this.books.limits(id);
  }

  @Get('current')
  current(@Param('id') id: string) {
    return this.books.getStatus(id);
  }

  @Post('presign')
  presign(@Param('id') id: string, @Body() dto: PresignBookPdfDto) {
    return this.books.presignUpload(id, dto);
  }

  @Post('confirm')
  confirm(
    @Param('id') id: string,
    @Body() dto: ConfirmBookPdfDto,
    @CurrentUser() user: AuthUserPayload,
  ) {
    return this.books.confirmUpload(id, user.sub, dto);
  }

  @Post('retry')
  retry(@Param('id') id: string, @CurrentUser() user: AuthUserPayload) {
    return this.books.retry(id, user.sub);
  }
}
