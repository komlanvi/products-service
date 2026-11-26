import { ApiProperty } from '@nestjs/swagger';
import type { ProductAttributes } from '../models/product.model.js';

export class ProductResponseDto {
  @ApiProperty({ example: 'prod_headphones_01' })
  readonly productToken: string;

  @ApiProperty({ example: 'Wireless Headphones' })
  readonly name: string;

  @ApiProperty({ example: 99.95 })
  readonly price: number;

  @ApiProperty({ type: 'integer', example: 25 })
  readonly stock: number;

  private constructor(props: {
    productToken: string;
    name: string;
    price: number;
    stock: number;
  }) {
    this.productToken = props.productToken;
    this.name = props.name;
    this.price = props.price;
    this.stock = props.stock;
  }

  static fromModel(
    product: Pick<
      ProductAttributes,
      'productToken' | 'name' | 'price' | 'stock'
    >,
  ): ProductResponseDto {
    return new ProductResponseDto({
      productToken: product.productToken,
      name: product.name,
      price: Number(product.price),
      stock: product.stock,
    });
  }
}

export class PaginationMeta {
  @ApiProperty({ type: 'integer', example: 10 })
  readonly limit!: number;

  @ApiProperty({ type: String, nullable: true, example: 'eyJpZCI6MTB9' })
  readonly nextCursor!: string | null;

  @ApiProperty({ example: true })
  readonly hasNextPage!: boolean;
}

export class PaginatedProductsResponseDto {
  @ApiProperty({ type: [ProductResponseDto] })
  readonly data!: ProductResponseDto[];

  @ApiProperty({ type: PaginationMeta })
  readonly meta!: PaginationMeta;
}
