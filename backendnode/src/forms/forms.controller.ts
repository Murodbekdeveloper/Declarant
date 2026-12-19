/**
 * Form mapping endpointlar (Python `api/forms.py`).
 *
 * GET  /api/forms                                    — barcha mavjud formalar ro'yxati
 * GET  /api/form-schema/:formName                    — frontend uchun forma ta'rifi
 * POST /api/forms/map-existing/:jobId?form={name}    — mavjud job natijasidan mapping
 */
import {
  BadRequestException,
  Controller,
  Get,
  HttpCode,
  InternalServerErrorException,
  NotFoundException,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { DocumentStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FormSchemaNotFoundError, getAllFormNames, getFormSchema } from './form-schemas';
import { MappingEngineService, MappingError } from './mapping-engine.service';

@ApiTags('forms')
@Controller('api')
export class FormsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mapping: MappingEngineService,
  ) {}

  @Get('forms')
  @ApiOperation({ summary: 'Barcha mavjud forma turlari' })
  listForms() {
    const forms = getAllFormNames().map((name) => {
      const schema = getFormSchema(name);
      return { name, label: schema.label ?? name, step_count: (schema.steps ?? []).length };
    });
    return { forms };
  }

  @Get('form-schema/:formName')
  @ApiOperation({ summary: "Forma schema'si (frontend formani build qilishi uchun)" })
  getSchema(@Param('formName') formName: string) {
    try {
      return getFormSchema(formName);
    } catch (e) {
      if (e instanceof FormSchemaNotFoundError) throw new NotFoundException(e.message);
      throw e;
    }
  }

  @Post('forms/map-existing/:jobId')
  @HttpCode(200)
  @ApiOperation({ summary: 'Tahlil qilingan job natijasidan forma mapping (job COMPLETED bo\'lishi kerak)' })
  @ApiQuery({ name: 'form', required: false, example: 'declaration_create' })
  async mapExisting(@Param('jobId') jobId: string, @Query('form') form?: string) {
    const formName = form || 'declaration_create';

    const doc = await this.prisma.document.findUnique({ where: { job_id: jobId } });
    if (!doc) throw new NotFoundException(`Job topilmadi: ${jobId}`);

    if (doc.status !== DocumentStatus.COMPLETED) {
      throw new BadRequestException(`Job hali tugamagan: status=${doc.status}`);
    }

    const ed = (doc.extracted_data as Record<string, any>) || {};
    const documents: Record<string, any>[] = ed.documents || [];
    if (!documents.length) throw new BadRequestException("Hujjatlar yo'q");

    // ASL rasmlar — 100% aniqlik uchun mapping'ga ham yuboriladi
    const paths = doc.file_paths as string[];
    const mimes = doc.mime_types as string[];
    const names = doc.original_filenames as string[];
    const n = Math.min(paths.length, mimes.length, names.length);
    const sourceFiles = Array.from({ length: n }, (_, i) => ({
      rel_path: paths[i],
      mime_type: mimes[i],
      original_filename: names[i],
    }));

    let result;
    try {
      result = await this.mapping.mapDocumentsToForm(documents, formName, sourceFiles);
    } catch (e) {
      if (e instanceof FormSchemaNotFoundError) throw new NotFoundException(e.message);
      if (e instanceof MappingError) throw new InternalServerErrorException(e.message);
      throw e;
    }

    return { job_id: jobId, form_name: formName, mapping: result };
  }
}
