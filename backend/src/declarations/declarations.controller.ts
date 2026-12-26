/**
 * GET    /api/declarations?category=&status=&search=&skip=&limit=  — yuborilgan deklaratsiyalar
 * GET    /api/declarations/stats                                    — bo'lim/holat bo'yicha sonlar
 * POST   /api/declarations                                         — yangi qoralama (raqam beriladi)
 * PUT    /api/declarations/:id                                     — qoralamani saqlash (avtosaqlash)
 * GET    /api/declarations/:id                                      — bitta deklaratsiya
 * DELETE /api/declarations/:id                                      — o'chirish
 * GET    /api/participants?search=                                  — TIF ishtirokchilari
 * GET    /api/cargo-operations?search=                              — Yuk operatsiyalari
 * GET    /api/contracts?search=                                     — E-kontrakt
 */
import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { DeclarationStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsArray, IsEnum, IsIn, IsInt, IsObject, IsOptional, IsString, Max, Min } from 'class-validator';
import { DECLARATION_CATEGORIES, DeclarationsService } from './declarations.service';

export class ListDeclarationsQuery {
  @ApiPropertyOptional({ enum: DECLARATION_CATEGORIES })
  @IsOptional()
  @IsIn(DECLARATION_CATEGORIES as unknown as string[])
  category?: string;

  @ApiPropertyOptional({ enum: DeclarationStatus })
  @IsOptional()
  @IsEnum(DeclarationStatus)
  status?: DeclarationStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  skip = 0;

  @ApiPropertyOptional({ default: 50, maximum: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit = 50;
}

export class DraftDto {
  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  @IsOptional()
  @IsObject()
  form_fields?: Record<string, any>;

  @ApiPropertyOptional({ type: 'array', items: { type: 'object' } })
  @IsOptional()
  @IsArray()
  goods?: any[];
}

export class SearchQuery {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;
}

@ApiTags('declarations')
@Controller('api')
export class DeclarationsController {
  constructor(private readonly declarations: DeclarationsService) {}

  @Get('declarations')
  @ApiOperation({ summary: 'Yuborilgan deklaratsiyalar' })
  list(@Query() q: ListDeclarationsQuery) {
    return this.declarations.list(q);
  }

  @Get('declarations/stats')
  @ApiOperation({ summary: "Bo'lim va holat bo'yicha sonlar" })
  stats() {
    return this.declarations.stats();
  }

  @Post('declarations')
  @ApiOperation({ summary: 'Yangi qoralama yaratish' })
  createDraft(@Body() body: DraftDto) {
    return this.declarations.createDraft(body.form_fields ?? {}, body.goods ?? []);
  }

  @Put('declarations/:id')
  @ApiOperation({ summary: 'Qoralamani saqlash (faqat DRAFT yoki REJECTED)' })
  updateDraft(@Param('id', new ParseUUIDPipe()) id: string, @Body() body: DraftDto) {
    return this.declarations.updateDraft(id, body.form_fields ?? {}, body.goods ?? []);
  }

  @Get('declarations/:id')
  getOne(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.declarations.getWithAttachments(id);
  }

  @Delete('declarations/:id')
  @HttpCode(204)
  async remove(@Param('id', new ParseUUIDPipe()) id: string): Promise<void> {
    await this.declarations.delete(id);
  }

  @Get('participants')
  @ApiOperation({ summary: 'TIF ishtirokchilari (deklaratsiyalardan)' })
  participants(@Query() q: SearchQuery) {
    return this.declarations.participants(q.search);
  }

  @Get('cargo-operations')
  @ApiOperation({ summary: 'Yuk operatsiyalari (deklaratsiyalardan)' })
  cargoOperations(@Query() q: SearchQuery) {
    return this.declarations.cargoOperations(q.search);
  }

  @Get('contracts')
  @ApiOperation({ summary: 'E-kontrakt — invoys/shartnoma ma\'lumotlari (deklaratsiyalardan)' })
  contracts(@Query() q: SearchQuery) {
    return this.declarations.contracts(q.search);
  }
}
