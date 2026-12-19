import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsObject, IsOptional } from 'class-validator';

export class ConfirmRequestDto {
  @ApiProperty({ type: 'object', additionalProperties: true, description: "Forma maydonlari (flat key'lar)" })
  @IsObject()
  form_fields: Record<string, any>;

  @ApiPropertyOptional({ type: 'array', items: { type: 'object' }, nullable: true })
  @IsOptional()
  @IsArray()
  goods?: any[] | null;
}

export class ConfirmResponseDto {
  @ApiProperty()
  token: string;
}

export class StatusResponseDto {
  @ApiProperty({ enum: ['pending', 'confirmed', 'rejected', 'unknown'] })
  status: string;
}
