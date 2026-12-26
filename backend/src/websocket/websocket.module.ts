import { Global, Module } from '@nestjs/common';
import { WsManagerService } from './ws-manager.service';

@Global()
@Module({
  providers: [WsManagerService],
  exports: [WsManagerService],
})
export class WebsocketModule {}
