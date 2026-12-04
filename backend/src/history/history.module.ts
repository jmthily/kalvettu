import { Global, Module, forwardRef } from '@nestjs/common';
import { HistoryService } from './history.service';
import { HistoryController } from './history.controller';
import { ProfilesModule } from '../profiles/profiles.module';

@Global()
@Module({
  imports: [forwardRef(() => ProfilesModule)],
  controllers: [HistoryController],
  providers: [HistoryService],
  exports: [HistoryService],
})
export class HistoryModule {}
