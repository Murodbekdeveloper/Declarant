/**
 * POST /api/telegram/send-confirmation — deklaratsiyani tasdiqlashga yuboradi.
 * GET  /api/telegram/info              — sozlanganmi + tasdiqlovchi nomi
 * GET  /api/telegram/status/:token     — tasdiq holatini so'raydi (frontend poll qiladi).
 */
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  InternalServerErrorException,
  Logger,
  Param,
  Post,
} from '@nestjs/common';
import { isEmptyForm } from '../declarations/declarations.service';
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
    if (isEmptyForm(req.form_fields, req.goods)) {
      throw new BadRequestException("Forma bo'sh — avval maydonlarni to'ldiring");
    }
    try {
      return await this.telegram.sendConfirmation(req.form_fields, req.goods, req.declaration_id);
    } catch (e) {
      if (e instanceof HttpException) throw e;
      const msg = (e as Error).message ?? String(e);
      this.logger.error(`Telegram send-confirmation xato: ${msg}`);
      throw new InternalServerErrorException(`Telegram'ga yuborilmadi: ${msg}`);
    }
  }

  @Get('info')
  info() {
    return this.telegram.info();
  }

  @Get('status/:token')
  @ApiOkResponse({ type: StatusResponseDto })
  async status(@Param('token') token: string): Promise<StatusResponseDto> {
    return { status: await this.telegram.getStatus(token) };
  }
}
