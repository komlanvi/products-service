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
  ValidateBy,
  buildMessage,
} from 'class-validator';
import {
  PRODUCT_TOKEN_ERROR_MESSAGE,
  PRODUCT_TOKEN_MAX_LENGTH,
  PRODUCT_TOKEN_PATTERN,
  PRODUCT_TOKEN_PATTERN_SOURCE,
} from './product-token-param.dto.js';

const MAX_DECIMAL_PRICE = 99_999_999.99;
const MAX_SIGNED_INT = 2_147_483_647;

function HasMaxDecimalPlaces(maxDecimalPlaces: number): PropertyDecorator {
  return ValidateBy({
    name: 'hasMaxDecimalPlaces',
    constraints: [maxDecimalPlaces],
    validator: {
      validate: (value: unknown): boolean =>
        typeof value === 'number' &&
        Number.isFinite(value) &&
        Number(value.toFixed(maxDecimalPlaces)) === value,
      defaultMessage: buildMessage(
        (eachPrefix) =>
          `${eachPrefix}$property must have at most ${maxDecimalPlaces} decimal places`,
      ),
    },
  });
}

export class CreateProductDto {
  @ApiProperty({
    description: 'Unique URL-safe external identifier for the product',
    example: 'prod_headphones_01',
    maxLength: PRODUCT_TOKEN_MAX_LENGTH,
    pattern: PRODUCT_TOKEN_PATTERN_SOURCE,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(PRODUCT_TOKEN_MAX_LENGTH)
  @Matches(PRODUCT_TOKEN_PATTERN, {
    message: PRODUCT_TOKEN_ERROR_MESSAGE,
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
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @HasMaxDecimalPlaces(2)
  @Min(0)
  @Max(MAX_DECIMAL_PRICE)
  price!: number;

  @ApiProperty({
    description: 'Available stock quantity',
    type: 'integer',
    example: 25,
    minimum: 0,
    maximum: MAX_SIGNED_INT,
  })
  @IsInt()
  @Min(0)
  @Max(MAX_SIGNED_INT)
  stock!: number;
}
