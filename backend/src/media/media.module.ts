import { Module } from '@nestjs/common';
import { MediaController } from './media.controller';
import { MediaUploadController } from './media-upload.controller';
import { MediaService } from './media.service';
import { MediaAccessService } from './media-access.service';
import { S3Module } from '../s3/s3.module';
import { GuardsModule } from '../common/guards/guards.module';
import { ProfilesModule } from '../profiles/profiles.module';
import { ContributorsModule } from '../contributors/contributors.module';
import { PeopleModule } from '../people/people.module';

@Module({
  imports: [
    S3Module,
    GuardsModule,
    ProfilesModule,
    ContributorsModule,
    PeopleModule,
  ],
  controllers: [MediaController, MediaUploadController],
  providers: [MediaService, MediaAccessService],
  exports: [MediaService, MediaAccessService],
})
export class MediaModule {}
