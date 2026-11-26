import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

const POSITIVE_DIGITS_PATTERN = /^\d+$/;

export class PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Maximum number of products to return per page',
    type: 'integer',
    default: 10,
    minimum: 1,
    maximum: 100,
    example: 10,
  })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @Transform(({ value }: { value: unknown }) => {
    if (typeof value === 'number') {
      return value;
    }

    if (typeof value === 'string' && POSITIVE_DIGITS_PATTERN.test(value)) {
      return Number(value);
    }

    return Number.NaN;
  })
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 10;

  @ApiPropertyOptional({
    description:
      'Opaque cursor returned by the previous page in meta.nextCursor (e.g. eyJpZCI6Mn0)',
    type: String,
    maxLength: 128,
  })
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  cursor?: string;
}
