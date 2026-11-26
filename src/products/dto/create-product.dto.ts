import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const MAX_DECIMAL_PRICE = 99_999_999.99;
const MAX_SIGNED_INT = 2_147_483_647;

export class CreateProductDto {
  @ApiProperty({
    description: 'Unique URL-safe external identifier for the product',
    example: 'prod_headphones_01',
    maxLength: 64,
    pattern: '^[a-zA-Z0-9_-]+$',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  @Matches(/^[a-zA-Z0-9_-]+$/, {
    message:
      'productToken must contain only alphanumeric characters, hyphens, or underscores',
  })
  productToken!: string;

  @ApiProperty({
    description: 'Display name of the product',
    example: 'Wireless Headphones',
    maxLength: 255,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiProperty({
    description: 'Unit price (up to 2 decimal places)',
    example: 99.95,
    minimum: 0,
    maximum: MAX_DECIMAL_PRICE,
  })
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MAX_DECIMAL_PRICE)
  price!: number;

  @ApiProperty({
    description: 'Available stock quantity',
    example: 25,
    minimum: 0,
    maximum: MAX_SIGNED_INT,
  })
  @IsInt()
  @Min(0)
  @Max(MAX_SIGNED_INT)
  stock!: number;
}
