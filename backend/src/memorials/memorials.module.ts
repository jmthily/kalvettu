import { Module } from '@nestjs/common';
import { MemorialsController } from './memorials.controller';
import { MemorialPeopleController } from './memorial-people.controller';
import { ProfilesModule } from '../profiles/profiles.module';
import { PeopleModule } from '../people/people.module';
import { ContributorsModule } from '../contributors/contributors.module';
import { GuardsModule } from '../common/guards/guards.module';
import { S3Module } from '../s3/s3.module';
import { FamilyTreeAccessGuard } from '../common/guards/family-tree-access.guard';

@Module({
  imports: [ProfilesModule, PeopleModule, ContributorsModule, GuardsModule, S3Module],
  controllers: [MemorialsController, MemorialPeopleController],
  providers: [FamilyTreeAccessGuard],
})
export class MemorialsModule {}
