import { Global, Module, forwardRef } from '@nestjs/common';
import { HistoryService } from './history.service';
import { HistoryController } from './history.controller';
import { ProfilesModule } from '../profiles/profiles.module';
import { MediaModule } from '../media/media.module';

@Global()
@Module({
  imports: [forwardRef(() => ProfilesModule), forwardRef(() => MediaModule)],
  controllers: [HistoryController],
  providers: [HistoryService],
  exports: [HistoryService],
})
export class HistoryModule {}
