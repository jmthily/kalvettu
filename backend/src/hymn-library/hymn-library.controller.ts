import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { CurrentUser } from '../auth/user.decorator';
import type { AuthUserPayload } from '../common/types';
import { ProposeHymnDto } from './dto/propose-hymn.dto';
import { HymnLibraryService } from './hymn-library.service';
import type { HymnLibraryCategory } from './hymn-library.types';

@Controller('hymn-library')
@UseGuards(AdminAuthGuard)
export class HymnLibraryController {
  constructor(private readonly hymns: HymnLibraryService) {}

  @Get()
  list(
    @Query('category') category?: HymnLibraryCategory,
    @Query('pending') pending?: string,
    @CurrentUser() user?: AuthUserPayload,
  ) {
    if (pending === '1' || pending === 'true') {
      if (!this.hymns.isCurator(user?.email)) {
        return { items: [], curatorEmail: this.hymns.curatorEmail(), isCurator: false };
      }
      return this.hymns.listPending().then((items) => ({
        items,
        curatorEmail: this.hymns.curatorEmail(),
        isCurator: true,
      }));
    }
    return this.hymns.listApproved(category).then((items) => ({
      items,
      curatorEmail: this.hymns.curatorEmail(),
      isCurator: this.hymns.isCurator(user?.email),
    }));
  }

  @Post('propose')
  propose(
    @Body() dto: ProposeHymnDto,
    @CurrentUser() user: AuthUserPayload,
  ) {
    return this.hymns.propose(dto, user.email ?? user.sub);
  }

  @Post(':hymnId/approve')
  approve(
    @Param('hymnId') hymnId: string,
    @CurrentUser() user: AuthUserPayload,
  ) {
    return this.hymns.approve(hymnId, user.email ?? user.sub);
  }

  @Post(':hymnId/reject')
  reject(
    @Param('hymnId') hymnId: string,
    @CurrentUser() user: AuthUserPayload,
  ) {
    return this.hymns.reject(hymnId, user.email ?? user.sub);
  }
}
