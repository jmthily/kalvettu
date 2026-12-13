import { Module } from '@nestjs/common';
import { SesModule } from '../ses/ses.module';
import { HymnLibraryController } from './hymn-library.controller';
import { HymnLibraryService } from './hymn-library.service';

@Module({
  imports: [SesModule],
  controllers: [HymnLibraryController],
  providers: [HymnLibraryService],
  exports: [HymnLibraryService],
})
export class HymnLibraryModule {}
