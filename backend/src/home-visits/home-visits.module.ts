import { Module } from '@nestjs/common';
import { HomeVisitsController } from './home-visits.controller';
import { HomeVisitsService } from './home-visits.service';
import { ProfilesModule } from '../profiles/profiles.module';

@Module({
  imports: [ProfilesModule],
  controllers: [HomeVisitsController],
  providers: [HomeVisitsService],
})
export class HomeVisitsModule {}