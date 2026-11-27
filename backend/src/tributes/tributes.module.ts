import { Module } from '@nestjs/common';
import {
  MemorialTributesController,
  TributesActionController,
} from './tributes.controller';
import { StoriesModule } from '../stories/stories.module';
import { ProfilesModule } from '../profiles/profiles.module';
import { GuardsModule } from '../common/guards/guards.module';
import { S3Module } from '../s3/s3.module';

@Module({
  imports: [StoriesModule, ProfilesModule, GuardsModule, S3Module],
  controllers: [MemorialTributesController, TributesActionController],
})
export class TributesModule {}
