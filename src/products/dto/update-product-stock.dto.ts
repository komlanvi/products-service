import { IsInt, Max, Min } from 'class-validator';

const MAX_SIGNED_INT = 2_147_483_647;

export class UpdateProductStockDto {
  @IsInt()
  @Min(0)
  @Max(MAX_SIGNED_INT)
  stock!: number;
}
