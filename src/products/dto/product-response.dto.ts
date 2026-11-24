import type { ProductAttributes } from '../models/product.model.js';

export class ProductResponseDto {
  readonly productToken: string;
  readonly name: string;
  readonly price: number;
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

export interface PaginationMeta {
  readonly page: number;
  readonly limit: number;
  readonly totalItems: number;
  readonly totalPages: number;
  readonly hasNextPage: boolean;
  readonly hasPreviousPage: boolean;
}

export interface PaginatedProductsResponseDto {
  readonly data: ProductResponseDto[];
  readonly meta: PaginationMeta;
}
