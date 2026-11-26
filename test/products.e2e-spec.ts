import { resolve } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { getModelToken } from '@nestjs/sequelize';
import { Test } from '@nestjs/testing';
import {
  MySqlContainer,
  type StartedMySqlContainer,
} from '@testcontainers/mysql';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { configureApp } from '../src/app.setup.js';
import { Product } from '../src/products/models/product.model.js';

interface ProductResponseBody {
  productToken: string;
  name: string;
  price: number;
  stock: number;
  id?: unknown;
}

interface PaginatedProductsBody {
  data: ProductResponseBody[];
  meta: {
    limit: number;
    nextCursor: string | null;
    hasNextPage: boolean;
  };
}

describe('Products API (e2e with MySQL 8.4)', () => {
  let container: StartedMySqlContainer;
  let app: INestApplication<App>;
  let productModel: typeof Product;
  const savedEnv: Record<string, string | undefined> = {};

  const envKeys = [
    'DB_HOST',
    'DB_PORT',
    'DB_USERNAME',
    'DB_PASSWORD',
    'DB_NAME',
    'DB_SYNCHRONIZE',
    'DB_LOGGING',
  ] as const;

  beforeAll(async () => {
    for (const key of envKeys) {
      savedEnv[key] = process.env[key];
    }

    const initSqlPath = resolve(
      import.meta.dirname,
      '../docker/mysql-init/01-init.sql',
    );

    container = await new MySqlContainer('mysql:8.4')
      .withDatabase('ecommerce')
      .withUsername('ecommerce_user')
      .withUserPassword('ecommerce_password')
      .withCopyFilesToContainer([
        {
          source: initSqlPath,
          target: '/docker-entrypoint-initdb.d/01-init.sql',
        },
      ])
      .start();

    process.env.DB_HOST = container.getHost();
    process.env.DB_PORT = String(container.getPort());
    process.env.DB_USERNAME = container.getUsername();
    process.env.DB_PASSWORD = container.getUserPassword();
    process.env.DB_NAME = container.getDatabase();
    process.env.DB_SYNCHRONIZE = 'false';
    process.env.DB_LOGGING = 'false';

    const { AppModule } = await import('../src/app.module.js');
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    productModel = app.get<typeof Product>(getModelToken(Product));
  });

  beforeEach(async () => {
    await productModel.destroy({ where: {}, truncate: true });
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    if (container) {
      await container.stop();
    }
    for (const key of envKeys) {
      if (savedEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = savedEnv[key];
      }
    }
  });

  describe('POST /products', () => {
    it('creates a product and returns 201 without exposing internal id', async () => {
      const response = await request(app.getHttpServer())
        .post('/products')
        .send({
          productToken: '  prod_headphones_01  ',
          name: '  Wireless Headphones  ',
          price: 99.95,
          stock: 25,
        })
        .expect(201);

      const body = response.body as ProductResponseBody;
      expect(body).toEqual({
        productToken: 'prod_headphones_01',
        name: 'Wireless Headphones',
        price: 99.95,
        stock: 25,
      });
      expect(body.id).toBeUndefined();
    });

    it('returns 409 Conflict when productToken already exists', async () => {
      const payload = {
        productToken: 'prod_duplicate_01',
        name: 'Mechanical Keyboard',
        price: 149.99,
        stock: 10,
      };

      await request(app.getHttpServer())
        .post('/products')
        .send(payload)
        .expect(201);

      const conflict = await request(app.getHttpServer())
        .post('/products')
        .send({ ...payload, name: 'Different Name' })
        .expect(409);

      expect(conflict.body).toMatchObject({
        statusCode: 409,
        error: 'Conflict',
      });
    });

    it('returns 400 Bad Request for invalid fields and unknown properties', async () => {
      await request(app.getHttpServer())
        .post('/products')
        .send({
          productToken: 'invalid token!',
          name: '',
          price: 10.999,
          stock: -1,
          unexpectedField: 'nope',
        })
        .expect(400);
    });
  });

  describe('GET /products', () => {
    it('returns an empty list when no products exist', async () => {
      const response = await request(app.getHttpServer())
        .get('/products')
        .expect(200);

      expect(response.body).toEqual({
        data: [],
        meta: {
          limit: 10,
          nextCursor: null,
          hasNextPage: false,
        },
      });
    });

    it('paginates with opaque cursors and stays stable across mutations', async () => {
      const tokens = ['prod_01', 'prod_02', 'prod_03', 'prod_04', 'prod_05'];
      for (const [index, productToken] of tokens.entries()) {
        await request(app.getHttpServer())
          .post('/products')
          .send({
            productToken,
            name: `Product ${index + 1}`,
            price: (index + 1) * 10.5,
            stock: (index + 1) * 5,
          })
          .expect(201);
      }

      const page1Res = await request(app.getHttpServer())
        .get('/products?limit=2')
        .expect(200);
      const page1 = page1Res.body as PaginatedProductsBody;

      expect(page1.data.map((item) => item.productToken)).toEqual([
        'prod_01',
        'prod_02',
      ]);
      expect(page1.data.every((item) => item.id === undefined)).toBe(true);
      expect(page1.meta.limit).toBe(2);
      expect(page1.meta.hasNextPage).toBe(true);
      expect(page1.meta.nextCursor).toBeTypeOf('string');

      // Delete an already-seen item; cursor pagination must not skip prod_03
      await request(app.getHttpServer())
        .delete('/products/prod_01')
        .expect(204);

      const page2Res = await request(app.getHttpServer())
        .get(`/products?limit=2&cursor=${page1.meta.nextCursor}`)
        .expect(200);
      const page2 = page2Res.body as PaginatedProductsBody;

      expect(page2.data.map((item) => item.productToken)).toEqual([
        'prod_03',
        'prod_04',
      ]);
      expect(page2.meta.hasNextPage).toBe(true);
      expect(page2.meta.nextCursor).toBeTypeOf('string');

      const page3Res = await request(app.getHttpServer())
        .get(`/products?limit=2&cursor=${page2.meta.nextCursor}`)
        .expect(200);
      const page3 = page3Res.body as PaginatedProductsBody;

      expect(page3.data.map((item) => item.productToken)).toEqual(['prod_05']);
      expect(page3.meta.hasNextPage).toBe(false);
      expect(page3.meta.nextCursor).toBeNull();
    });

    it('returns 400 Bad Request for malformed cursor or invalid limit', async () => {
      await request(app.getHttpServer())
        .get('/products?cursor=not-a-valid-cursor!')
        .expect(400);

      await request(app.getHttpServer()).get('/products?limit=0').expect(400);
      await request(app.getHttpServer()).get('/products?limit=101').expect(400);
    });
  });

  describe('GET /products/:productToken', () => {
    it('retrieves a single product by productToken', async () => {
      await request(app.getHttpServer())
        .post('/products')
        .send({
          productToken: 'prod_mouse_01',
          name: 'Ergonomic Mouse',
          price: 59.5,
          stock: 12,
        })
        .expect(201);

      const response = await request(app.getHttpServer())
        .get('/products/prod_mouse_01')
        .expect(200);

      const body = response.body as ProductResponseBody;
      expect(body).toEqual({
        productToken: 'prod_mouse_01',
        name: 'Ergonomic Mouse',
        price: 59.5,
        stock: 12,
      });
      expect(body.id).toBeUndefined();
    });

    it('returns 404 Not Found for an unknown productToken', async () => {
      const response = await request(app.getHttpServer())
        .get('/products/non_existent_token')
        .expect(404);

      expect(response.body).toMatchObject({
        statusCode: 404,
        error: 'Not Found',
      });
    });
  });

  describe('PATCH /products/:productToken', () => {
    it('updates stock without altering other fields and handles idempotent updates', async () => {
      await request(app.getHttpServer())
        .post('/products')
        .send({
          productToken: 'prod_monitor_01',
          name: '4K Monitor',
          price: 499.99,
          stock: 8,
        })
        .expect(201);

      const updated = await request(app.getHttpServer())
        .patch('/products/prod_monitor_01')
        .send({ stock: 15 })
        .expect(200);

      expect(updated.body).toEqual({
        productToken: 'prod_monitor_01',
        name: '4K Monitor',
        price: 499.99,
        stock: 15,
      });

      // Same value again: MySQL reports affectedRows = 0, endpoint must remain 200 OK
      const idempotent = await request(app.getHttpServer())
        .patch('/products/prod_monitor_01')
        .send({ stock: 15 })
        .expect(200);

      expect((idempotent.body as ProductResponseBody).stock).toBe(15);

      // Zero stock is valid
      const zeroed = await request(app.getHttpServer())
        .patch('/products/prod_monitor_01')
        .send({ stock: 0 })
        .expect(200);

      expect((zeroed.body as ProductResponseBody).stock).toBe(0);
    });

    it('returns 404 Not Found for an unknown productToken', async () => {
      await request(app.getHttpServer())
        .patch('/products/non_existent_token')
        .send({ stock: 5 })
        .expect(404);
    });

    it('returns 400 Bad Request for negative stock or non-whitelisted fields', async () => {
      await request(app.getHttpServer())
        .post('/products')
        .send({
          productToken: 'prod_chair_01',
          name: 'Office Chair',
          price: 299.0,
          stock: 5,
        })
        .expect(201);

      await request(app.getHttpServer())
        .patch('/products/prod_chair_01')
        .send({ stock: -3 })
        .expect(400);

      await request(app.getHttpServer())
        .patch('/products/prod_chair_01')
        .send({ stock: 10, price: 1 })
        .expect(400);
    });
  });

  describe('DELETE /products/:productToken', () => {
    it('deletes an existing product and returns 204 No Content', async () => {
      await request(app.getHttpServer())
        .post('/products')
        .send({
          productToken: 'prod_desk_01',
          name: 'Standing Desk',
          price: 650.0,
          stock: 4,
        })
        .expect(201);

      const res = await request(app.getHttpServer())
        .delete('/products/prod_desk_01')
        .expect(204);

      expect(res.text).toBe('');

      await request(app.getHttpServer())
        .get('/products/prod_desk_01')
        .expect(404);
    });

    it('returns 404 Not Found when deleting a non-existent product', async () => {
      await request(app.getHttpServer())
        .delete('/products/non_existent_token')
        .expect(404);
    });
  });

  describe('GET /docs-json', () => {
    it('serves the OpenAPI 3 specification for the products API', async () => {
      const response = await request(app.getHttpServer())
        .get('/docs-json')
        .expect(200);

      const doc = response.body as {
        openapi: string;
        paths: Record<string, unknown>;
        components: { schemas: Record<string, unknown> };
      };

      expect(doc.openapi).toMatch(/^3\./);
      expect(doc.paths['/products']).toBeDefined();
      expect(doc.paths['/products/{productToken}']).toBeDefined();
      expect(doc.components.schemas.ProductResponseDto).toBeDefined();
    });
  });
});
