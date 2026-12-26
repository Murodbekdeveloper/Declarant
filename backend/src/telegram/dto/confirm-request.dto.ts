import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsObject, IsOptional, IsUUID } from 'class-validator';

export class ConfirmRequestDto {
  @ApiProperty({ type: 'object', additionalProperties: true, description: "Forma maydonlari (flat key'lar)" })
  @IsObject()
  form_fields: Record<string, any>;

  @ApiPropertyOptional({ type: 'array', items: { type: 'object' }, nullable: true })
  @IsOptional()
  @IsArray()
  goods?: any[] | null;

  @ApiPropertyOptional({ description: "Mavjud qoralama ID (raqami saqlanadi)" })
  @IsOptional()
  @IsUUID()
  declaration_id?: string | null;
}

export class ConfirmResponseDto {
  @ApiProperty()
  token: string;

  @ApiProperty({ description: 'Saqlangan deklaratsiya ID' })
  declaration_id: string;

  @ApiProperty({ description: 'Deklaratsiya raqami (AT...)' })
  declaration_number: string;
}

export class StatusResponseDto {
  @ApiProperty({ enum: ['pending', 'confirmed', 'rejected', 'unknown'] })
  status: string;
}
