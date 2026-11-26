import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';

const MAX_SIGNED_INT = 2_147_483_647;

export class UpdateProductStockDto {
  @ApiProperty({
    description: 'New absolute stock quantity',
    type: 'integer',
    example: 40,
    minimum: 0,
    maximum: MAX_SIGNED_INT,
  })
  @IsInt()
  @Min(0)
  @Max(MAX_SIGNED_INT)
  stock!: number;
}
