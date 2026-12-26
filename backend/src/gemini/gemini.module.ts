import { Global, Module } from '@nestjs/common';
import { GeminiClientService } from './gemini-client.service';
import { GeminiService } from './gemini.service';

@Global()
@Module({
  providers: [GeminiClientService, GeminiService],
  exports: [GeminiClientService, GeminiService],
})
export class GeminiModule {}
