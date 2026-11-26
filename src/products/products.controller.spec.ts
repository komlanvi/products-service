import { Test } from '@nestjs/testing';
import { vi } from 'vitest';
import {
  type PaginatedProductsResponseDto,
  ProductResponseDto,
} from './dto/product-response.dto.js';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';

const sampleProduct = ProductResponseDto.fromModel({
  productToken: 'prod_headphones_01',
  name: 'Wireless Headphones',
  price: 99.9,
  stock: 25,
});

describe('ProductsController', () => {
  const productsServiceMock = {
    create: vi.fn(),
    findAll: vi.fn(),
    findByToken: vi.fn(),
    updateStock: vi.fn(),
    remove: vi.fn(),
  };

  let controller: ProductsController;

  beforeEach(async () => {
    vi.resetAllMocks();

    const moduleRef = await Test.createTestingModule({
      controllers: [ProductsController],
      providers: [
        {
          provide: ProductsService,
          useValue: productsServiceMock,
        },
      ],
    }).compile();

    controller = moduleRef.get(ProductsController);
  });

  it('delegates create to ProductsService', async () => {
    const dto = {
      productToken: 'prod_headphones_01',
      name: 'Wireless Headphones',
      price: 99.9,
      stock: 25,
    };
    productsServiceMock.create.mockResolvedValue(sampleProduct);

    const result = await controller.create(dto);

    expect(productsServiceMock.create).toHaveBeenCalledWith(dto);
    expect(result).toEqual(sampleProduct);
  });

  it('delegates findAll with cursor query to ProductsService', async () => {
    const query = { limit: 10, cursor: 'eyJpZCI6MX0' };
    const response: PaginatedProductsResponseDto = {
      data: [sampleProduct],
      meta: {
        limit: 10,
        nextCursor: null,
        hasNextPage: false,
      },
    };
    productsServiceMock.findAll.mockResolvedValue(response);

    const result = await controller.findAll(query);

    expect(productsServiceMock.findAll).toHaveBeenCalledWith(query);
    expect(result).toEqual(response);
  });

  it('delegates findByToken to ProductsService', async () => {
    productsServiceMock.findByToken.mockResolvedValue(sampleProduct);

    const result = await controller.findByToken({
      productToken: 'prod_headphones_01',
    });

    expect(productsServiceMock.findByToken).toHaveBeenCalledWith(
      'prod_headphones_01',
    );
    expect(result).toEqual(sampleProduct);
  });

  it('delegates updateStock to ProductsService', async () => {
    const updated = ProductResponseDto.fromModel({
      productToken: 'prod_headphones_01',
      name: 'Wireless Headphones',
      price: 99.9,
      stock: 50,
    });
    productsServiceMock.updateStock.mockResolvedValue(updated);

    const result = await controller.updateStock(
      { productToken: 'prod_headphones_01' },
      { stock: 50 },
    );

    expect(productsServiceMock.updateStock).toHaveBeenCalledWith(
      'prod_headphones_01',
      { stock: 50 },
    );
    expect(result).toEqual(updated);
  });

  it('delegates remove to ProductsService', async () => {
    productsServiceMock.remove.mockResolvedValue(undefined);

    await expect(
      controller.remove({ productToken: 'prod_headphones_01' }),
    ).resolves.toBeUndefined();
    expect(productsServiceMock.remove).toHaveBeenCalledWith(
      'prod_headphones_01',
    );
  });
});
