import { Module } from '@nestjs/common';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import { EventsReminderService } from './events-reminder.service';
import { ProfilesModule } from '../profiles/profiles.module';
import { GuardsModule } from '../common/guards/guards.module';
import { SesModule } from '../ses/ses.module';
import { HistoryModule } from '../history/history.module';

@Module({
  imports: [ProfilesModule, GuardsModule, SesModule, HistoryModule],
  controllers: [EventsController],
  providers: [EventsService, EventsReminderService],
  exports: [EventsService],
})
export class EventsModule {}
