import { Module } from '@nestjs/common';
import { FormsController } from './forms.controller';
import { MappingEngineService } from './mapping-engine.service';

@Module({
  controllers: [FormsController],
  providers: [MappingEngineService],
  exports: [MappingEngineService],
})
export class FormsModule {}
