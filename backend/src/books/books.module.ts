import { Module } from '@nestjs/common';
import { BooksController } from './books.controller';
import { BooksService } from './books.service';
import { BookPdfService } from './book-pdf.service';
import { S3Module } from '../s3/s3.module';
import { GuardsModule } from '../common/guards/guards.module';
import { ProfilesModule } from '../profiles/profiles.module';

@Module({
  imports: [S3Module, GuardsModule, ProfilesModule],
  controllers: [BooksController],
  providers: [BooksService, BookPdfService],
  exports: [BooksService, BookPdfService],
})
export class BooksModule {}
