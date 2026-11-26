import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

export const PRODUCT_TOKEN_MAX_LENGTH = 64;
export const PRODUCT_TOKEN_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const PRODUCT_TOKEN_PATTERN_SOURCE = PRODUCT_TOKEN_PATTERN.source;
export const PRODUCT_TOKEN_ERROR_MESSAGE =
  'productToken must contain only alphanumeric characters, hyphens, or underscores';

export class ProductTokenParamDto {
  @ApiProperty({
    description: 'Unique public product token',
    example: 'prod_headphones_01',
    maxLength: PRODUCT_TOKEN_MAX_LENGTH,
    pattern: PRODUCT_TOKEN_PATTERN_SOURCE,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(PRODUCT_TOKEN_MAX_LENGTH)
  @Matches(PRODUCT_TOKEN_PATTERN, {
    message: PRODUCT_TOKEN_ERROR_MESSAGE,
  })
  productToken!: string;
}
