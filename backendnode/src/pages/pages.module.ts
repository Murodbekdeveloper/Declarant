import { Global, Module } from '@nestjs/common';
import { PageSplitterService } from './page-splitter.service';

@Global()
@Module({
  providers: [PageSplitterService],
  exports: [PageSplitterService],
})
export class PagesModule {}
