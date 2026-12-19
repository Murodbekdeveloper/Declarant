/**
 * POST /api/telegram/send-confirmation — deklaratsiyani tasdiqlashga yuboradi.
 * GET  /api/telegram/status/:token     — tasdiq holatini so'raydi (frontend poll qiladi).
 */
import { Body, Controller, Get, HttpCode, InternalServerErrorException, Logger, Param, Post } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { ConfirmRequestDto, ConfirmResponseDto, StatusResponseDto } from './dto/confirm-request.dto';
import { TelegramService } from './telegram.service';

@ApiTags('telegram')
@Controller('api/telegram')
export class TelegramController {
  private readonly logger = new Logger('TelegramController');

  constructor(private readonly telegram: TelegramService) {}

  @Post('send-confirmation')
  @HttpCode(200)
  @ApiOkResponse({ type: ConfirmResponseDto })
  async sendConfirmation(@Body() req: ConfirmRequestDto): Promise<ConfirmResponseDto> {
    try {
      const result = await this.telegram.sendConfirmation(req.form_fields, req.goods);
      return { token: result.token };
    } catch (e) {
      const msg = (e as Error).message ?? String(e);
      this.logger.error(`Telegram send-confirmation xato: ${msg}`);
      throw new InternalServerErrorException(`Telegram'ga yuborilmadi: ${msg}`);
    }
  }

  @Get('status/:token')
  @ApiOkResponse({ type: StatusResponseDto })
  status(@Param('token') token: string): StatusResponseDto {
    return { status: this.telegram.getStatus(token) };
  }
}
