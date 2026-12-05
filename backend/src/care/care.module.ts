import { Module } from '@nestjs/common';
import { CareController } from './care.controller';
import { StoriesModule } from '../stories/stories.module';
import { ProfilesModule } from '../profiles/profiles.module';
import { GuardsModule } from '../common/guards/guards.module';
import { HistoryModule } from '../history/history.module';

@Module({
  imports: [StoriesModule, ProfilesModule, GuardsModule, HistoryModule],
  controllers: [CareController],
})
export class CareModule {}
