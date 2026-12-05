import { Module } from '@nestjs/common';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import { EventsReminderService } from './events-reminder.service';
import { ProfilesModule } from '../profiles/profiles.module';
import { GuardsModule } from '../common/guards/guards.module';
import { SesModule } from '../ses/ses.module';
import { HistoryModule } from '../history/history.module';
import { S3Module } from '../s3/s3.module';

@Module({
  imports: [ProfilesModule, GuardsModule, SesModule, HistoryModule, S3Module],
  controllers: [EventsController],
  providers: [EventsService, EventsReminderService],
  exports: [EventsService],
})
export class EventsModule {}
