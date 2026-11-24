import { Optional } from 'sequelize';
import { Column, DataType, Model, Table } from 'sequelize-typescript';

export interface ProductAttributes {
  id: number;
  productToken: string;
  name: string;
  price: string | number;
  stock: number;
}

export type ProductCreationAttributes = Optional<ProductAttributes, 'id'>;

@Table({
  tableName: 'products',
  timestamps: false,
})
export class Product extends Model<
  ProductAttributes,
  ProductCreationAttributes
> {
  @Column({
    type: DataType.INTEGER.UNSIGNED,
    autoIncrement: true,
    primaryKey: true,
  })
  id!: number;

  @Column({
    type: DataType.STRING(64),
    allowNull: false,
    unique: 'uq_products_product_token',
  })
  productToken!: string;

  @Column({
    type: DataType.STRING(255),
    allowNull: false,
  })
  name!: string;

  @Column({
    type: DataType.DECIMAL(10, 2),
    allowNull: false,
    validate: {
      min: 0,
    },
  })
  price!: string | number;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    validate: {
      min: 0,
    },
  })
  stock!: number;
}
