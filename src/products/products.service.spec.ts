import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { getModelToken } from '@nestjs/sequelize';
import { Test } from '@nestjs/testing';
import { Op, UniqueConstraintError } from 'sequelize';
import { vi } from 'vitest';
import type { ProductAttributes } from './models/product.model.js';
import { Product } from './models/product.model.js';
import { ProductsService } from './products.service.js';
import { decodeCursor, encodeCursor } from './utils/cursor.util.js';

function makeProductRow(
  overrides: Partial<ProductAttributes> = {},
): ProductAttributes {
  return {
    id: 1,
    productToken: 'prod_headphones_01',
    name: 'Wireless Headphones',
    price: '99.90',
    stock: 25,
    ...overrides,
  };
}

describe('ProductsService', () => {
  const productModelMock = {
    create: vi.fn(),
    findAll: vi.fn(),
    findOne: vi.fn(),
    update: vi.fn(),
    destroy: vi.fn(),
  };

  let service: ProductsService;

  beforeEach(async () => {
    vi.resetAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [
        ProductsService,
        {
          provide: getModelToken(Product),
          useValue: productModelMock,
        },
      ],
    }).compile();

    service = moduleRef.get(ProductsService);
  });

  describe('create', () => {
    it('creates a product and returns a response DTO without internal id', async () => {
      const row = makeProductRow();
      productModelMock.create.mockResolvedValue(row);

      const result = await service.create({
        productToken: 'prod_headphones_01',
        name: 'Wireless Headphones',
        price: 99.9,
        stock: 25,
      });

      expect(productModelMock.create).toHaveBeenCalledWith({
        productToken: 'prod_headphones_01',
        name: 'Wireless Headphones',
        price: '99.90',
        stock: 25,
      });
      expect(result).toEqual({
        productToken: 'prod_headphones_01',
        name: 'Wireless Headphones',
        price: 99.9,
        stock: 25,
      });
      expect('id' in result).toBe(false);
    });

    it('throws ConflictException when productToken already exists', async () => {
      productModelMock.create.mockRejectedValue(
        new UniqueConstraintError({ message: 'Duplicate entry' }),
      );

      await expect(
        service.create({
          productToken: 'prod_headphones_01',
          name: 'Wireless Headphones',
          price: 99.9,
          stock: 25,
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('rethrows unexpected database errors', async () => {
      const unexpectedError = new Error('Connection lost');
      productModelMock.create.mockRejectedValue(unexpectedError);

      await expect(
        service.create({
          productToken: 'prod_headphones_01',
          name: 'Wireless Headphones',
          price: 99.9,
          stock: 25,
        }),
      ).rejects.toThrow('Connection lost');
    });
  });

  describe('findAll', () => {
    it('fetches limit + 1 rows and returns nextCursor when more items exist', async () => {
      const rows = [
        makeProductRow({ id: 1, productToken: 'prod_01', price: '15.00' }),
        makeProductRow({ id: 2, productToken: 'prod_02', price: '29.50' }),
        makeProductRow({ id: 3, productToken: 'prod_03', price: '40.00' }),
      ];
      productModelMock.findAll.mockResolvedValue(rows);

      const result = await service.findAll({ limit: 2 });

      expect(productModelMock.findAll).toHaveBeenCalledWith({
        where: undefined,
        order: [['id', 'ASC']],
        limit: 3,
      });
      expect(result.data).toEqual([
        {
          productToken: 'prod_01',
          name: 'Wireless Headphones',
          price: 15,
          stock: 25,
        },
        {
          productToken: 'prod_02',
          name: 'Wireless Headphones',
          price: 29.5,
          stock: 25,
        },
      ]);
      expect(result.meta.limit).toBe(2);
      expect(result.meta.hasNextPage).toBe(true);
      expect(result.meta.nextCursor).not.toBeNull();
      expect(decodeCursor(result.meta.nextCursor!)).toBe(2);
    });

    it('applies cursor filter and returns null nextCursor on the last page', async () => {
      const rows = [
        makeProductRow({ id: 3, productToken: 'prod_03', price: '40.00' }),
        makeProductRow({ id: 4, productToken: 'prod_04', price: '50.00' }),
      ];
      productModelMock.findAll.mockResolvedValue(rows);

      const cursor = encodeCursor(2);
      const result = await service.findAll({ limit: 2, cursor });

      expect(productModelMock.findAll).toHaveBeenCalledWith({
        where: { id: { [Op.gt]: 2 } },
        order: [['id', 'ASC']],
        limit: 3,
      });
      expect(result).toEqual({
        data: [
          {
            productToken: 'prod_03',
            name: 'Wireless Headphones',
            price: 40,
            stock: 25,
          },
          {
            productToken: 'prod_04',
            name: 'Wireless Headphones',
            price: 50,
            stock: 25,
          },
        ],
        meta: {
          limit: 2,
          nextCursor: null,
          hasNextPage: false,
        },
      });
    });

    it('handles an empty catalog cleanly', async () => {
      productModelMock.findAll.mockResolvedValue([]);

      const result = await service.findAll({ limit: 10 });

      expect(result).toEqual({
        data: [],
        meta: {
          limit: 10,
          nextCursor: null,
          hasNextPage: false,
        },
      });
    });

    it('throws BadRequestException without querying DB when cursor is invalid', async () => {
      await expect(
        service.findAll({ limit: 10, cursor: 'invalid-cursor!' }),
      ).rejects.toThrow(BadRequestException);
      expect(productModelMock.findAll).not.toHaveBeenCalled();
    });
  });

  describe('findByToken', () => {
    it('returns the matching product without internal id', async () => {
      productModelMock.findOne.mockResolvedValue(makeProductRow());

      const result = await service.findByToken('prod_headphones_01');

      expect(productModelMock.findOne).toHaveBeenCalledWith({
        where: { productToken: 'prod_headphones_01' },
      });
      expect(result).toEqual({
        productToken: 'prod_headphones_01',
        name: 'Wireless Headphones',
        price: 99.9,
        stock: 25,
      });
      expect('id' in result).toBe(false);
    });

    it('throws NotFoundException when product does not exist', async () => {
      productModelMock.findOne.mockResolvedValue(null);

      await expect(service.findByToken('unknown_token')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updateStock', () => {
    it('updates stock atomically and returns the updated product', async () => {
      productModelMock.update.mockResolvedValue([1]);
      productModelMock.findOne.mockResolvedValue(makeProductRow({ stock: 42 }));

      const result = await service.updateStock('prod_headphones_01', {
        stock: 42,
      });

      expect(productModelMock.update).toHaveBeenCalledWith(
        { stock: 42 },
        { where: { productToken: 'prod_headphones_01' } },
      );
      expect(result.stock).toBe(42);
    });

    it('succeeds idempotently when stock value is unchanged (affectedCount = 0)', async () => {
      productModelMock.update.mockResolvedValue([0]);
      productModelMock.findOne.mockResolvedValue(makeProductRow({ stock: 25 }));

      const result = await service.updateStock('prod_headphones_01', {
        stock: 25,
      });

      expect(result.stock).toBe(25);
    });

    it('throws NotFoundException when product does not exist', async () => {
      productModelMock.update.mockResolvedValue([0]);
      productModelMock.findOne.mockResolvedValue(null);

      await expect(
        service.updateStock('unknown_token', { stock: 10 }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('deletes the product by token', async () => {
      productModelMock.destroy.mockResolvedValue(1);

      await expect(
        service.remove('prod_headphones_01'),
      ).resolves.toBeUndefined();
      expect(productModelMock.destroy).toHaveBeenCalledWith({
        where: { productToken: 'prod_headphones_01' },
      });
    });

    it('throws NotFoundException when product does not exist', async () => {
      productModelMock.destroy.mockResolvedValue(0);

      await expect(service.remove('unknown_token')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
