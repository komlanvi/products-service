import { resolve } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getModelToken } from '@nestjs/sequelize';
import { Test } from '@nestjs/testing';
import {
  MySqlContainer,
  type StartedMySqlContainer,
} from '@testcontainers/mysql';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { configureApp } from '../src/app.setup.js';
import { validateEnv } from '../src/config/env.config.js';
import { Product } from '../src/products/models/product.model.js';
import { encodeCursor } from '../src/products/utils/cursor.util.js';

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

    it.each([
      ['empty body (missing required fields)', {}],
      [
        'price as string',
        {
          productToken: 'prod_valid_01',
          name: 'Valid Product',
          price: '99.95',
          stock: 10,
        },
      ],
      [
        'stock as string',
        {
          productToken: 'prod_valid_01',
          name: 'Valid Product',
          price: 99.95,
          stock: '10',
        },
      ],
      [
        'stock as float',
        {
          productToken: 'prod_valid_01',
          name: 'Valid Product',
          price: 99.95,
          stock: 1.5,
        },
      ],
      [
        'name as number',
        {
          productToken: 'prod_valid_01',
          name: 123,
          price: 99.95,
          stock: 10,
        },
      ],
      [
        'productToken as number',
        {
          productToken: 123,
          name: 'Valid Product',
          price: 99.95,
          stock: 10,
        },
      ],
      [
        'null stock',
        {
          productToken: 'prod_valid_01',
          name: 'Valid Product',
          price: 99.95,
          stock: null,
        },
      ],
      [
        'boolean price',
        {
          productToken: 'prod_valid_01',
          name: 'Valid Product',
          price: true,
          stock: 10,
        },
      ],
      [
        'negative price',
        {
          productToken: 'prod_valid_01',
          name: 'Valid Product',
          price: -1,
          stock: 10,
        },
      ],
      [
        'price in scientific notation (0.0000001 / 1e-7)',
        {
          productToken: 'prod_valid_01',
          name: 'Valid Product',
          price: 0.0000001,
          stock: 10,
        },
      ],
      [
        'price exceeding DECIMAL(10, 2) max',
        {
          productToken: 'prod_valid_01',
          name: 'Valid Product',
          price: 100_000_000,
          stock: 10,
        },
      ],
      [
        'stock exceeding 32-bit signed integer max',
        {
          productToken: 'prod_valid_01',
          name: 'Valid Product',
          price: 10,
          stock: 2_147_483_648,
        },
      ],
      [
        'whitespace-only productToken',
        {
          productToken: '   ',
          name: 'Valid Product',
          price: 10,
          stock: 10,
        },
      ],
      [
        'whitespace-only name',
        {
          productToken: 'prod_valid_01',
          name: '   ',
          price: 10,
          stock: 10,
        },
      ],
      [
        'productToken exceeding 64 characters',
        {
          productToken: 'a'.repeat(65),
          name: 'Valid Product',
          price: 10,
          stock: 10,
        },
      ],
      [
        'name exceeding 255 characters',
        {
          productToken: 'prod_valid_01',
          name: 'a'.repeat(256),
          price: 10,
          stock: 10,
        },
      ],
      ['JSON array body', []],
    ])('returns 400 Bad Request for %s', async (_label, payload) => {
      const response = await request(app.getHttpServer())
        .post('/products')
        .send(payload)
        .expect(400);

      expect(response.body).toMatchObject({
        statusCode: 400,
        error: 'Bad Request',
      });
    });

    it('returns 400 Bad Request for malformed JSON body', async () => {
      await request(app.getHttpServer())
        .post('/products')
        .set('Content-Type', 'application/json')
        .send('{"productToken": "prod_01",')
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

    it('returns an empty page when cursor points beyond the last product', async () => {
      await request(app.getHttpServer())
        .post('/products')
        .send({
          productToken: 'prod_only_01',
          name: 'Single Product',
          price: 19.99,
          stock: 3,
        })
        .expect(201);

      const response = await request(app.getHttpServer())
        .get(`/products?limit=5&cursor=${encodeCursor(999_999)}`)
        .expect(200);

      expect(response.body).toEqual({
        data: [],
        meta: {
          limit: 5,
          nextCursor: null,
          hasNextPage: false,
        },
      });
    });

    it.each([
      ['malformed cursor', '?cursor=not-a-valid-cursor!'],
      ['empty cursor', '?cursor='],
      ['cursor exceeding 128 characters', `?cursor=${'a'.repeat(129)}`],
      [
        'cursor with invalid payload (id = 0)',
        `?cursor=${Buffer.from(JSON.stringify({ id: 0 }), 'utf8').toString('base64url')}`,
      ],
      ['duplicate cursor parameters', '?cursor=eyJpZCI6MX0&cursor=eyJpZCI6Mn0'],
      ['limit below minimum (0)', '?limit=0'],
      ['negative limit', '?limit=-5'],
      ['limit above maximum (101)', '?limit=101'],
      ['non-numeric limit', '?limit=abc'],
      ['float limit', '?limit=1.5'],
      ['empty limit', '?limit='],
      ['whitespace limit', '?limit=%20'],
      ['Infinity limit', '?limit=Infinity'],
      ['hexadecimal limit', '?limit=0x10'],
      ['scientific notation limit', '?limit=1e1'],
      ['duplicate limit parameters', '?limit=5&limit=10'],
      ['unknown query parameter', '?foo=bar'],
    ])('returns 400 Bad Request for %s', async (_label, queryString) => {
      const response = await request(app.getHttpServer())
        .get(`/products${queryString}`)
        .expect(400);

      expect(response.body).toMatchObject({
        statusCode: 400,
        error: 'Bad Request',
      });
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

    it.each([
      ['disallowed characters', 'invalid!token'],
      [
        'trailing spaces (prevents MySQL PAD SPACE match)',
        'prod_mouse_01%20%20',
      ],
      ['length exceeding 64 characters', 'a'.repeat(65)],
    ])(
      'returns 400 Bad Request for productToken with %s',
      async (_label, rawToken) => {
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
          .get(`/products/${rawToken}`)
          .expect(400);

        expect(response.body).toMatchObject({
          statusCode: 400,
          error: 'Bad Request',
        });
      },
    );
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

    it.each([
      ['missing stock (empty body)', {}],
      ['negative stock', { stock: -3 }],
      ['float stock', { stock: 1.5 }],
      ['string stock', { stock: '10' }],
      ['null stock', { stock: null }],
      ['boolean stock', { stock: true }],
      ['stock exceeding 32-bit signed integer max', { stock: 2_147_483_648 }],
      ['non-whitelisted field', { stock: 10, price: 1 }],
      ['JSON array body', []],
    ])('returns 400 Bad Request for %s', async (_label, payload) => {
      await request(app.getHttpServer())
        .post('/products')
        .send({
          productToken: 'prod_chair_01',
          name: 'Office Chair',
          price: 299.0,
          stock: 5,
        })
        .expect(201);

      const response = await request(app.getHttpServer())
        .patch('/products/prod_chair_01')
        .send(payload)
        .expect(400);

      expect(response.body).toMatchObject({
        statusCode: 400,
        error: 'Bad Request',
      });
    });

    it('returns 400 Bad Request for malformed JSON body', async () => {
      await request(app.getHttpServer())
        .patch('/products/prod_chair_01')
        .set('Content-Type', 'application/json')
        .send('{"stock": ')
        .expect(400);
    });

    it.each([
      ['disallowed characters', 'invalid!token'],
      ['trailing spaces', 'prod_chair_01%20%20'],
      ['length exceeding 64 characters', 'a'.repeat(65)],
    ])(
      'returns 400 Bad Request for productToken with %s',
      async (_label, rawToken) => {
        await request(app.getHttpServer())
          .patch(`/products/${rawToken}`)
          .send({ stock: 10 })
          .expect(400);
      },
    );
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

    it.each([
      ['disallowed characters', 'invalid!token'],
      ['trailing spaces', 'prod_desk_01%20%20'],
      ['length exceeding 64 characters', 'a'.repeat(65)],
    ])(
      'returns 400 Bad Request for productToken with %s',
      async (_label, rawToken) => {
        await request(app.getHttpServer())
          .delete(`/products/${rawToken}`)
          .expect(400);
      },
    );
  });

  describe('GET /health', () => {
    it('returns 200 OK with database status up and Helmet security headers', async () => {
      const response = await request(app.getHttpServer())
        .get('/health')
        .expect(200);

      expect(response.headers['x-powered-by']).toBeUndefined();
      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
      expect(response.body).toMatchObject({
        status: 'ok',
        info: {
          database: {
            status: 'up',
          },
        },
      });
    });
  });

  describe('GET /docs-json', () => {
    it('serves Swagger UI on /docs', async () => {
      await request(app.getHttpServer()).get('/docs/').expect(200);
    });

    it('serves the OpenAPI 3 specification for the products API', async () => {
      const response = await request(app.getHttpServer())
        .get('/docs-json')
        .expect(200);

      const doc = response.body as {
        openapi: string;
        paths: Record<
          string,
          {
            get?: {
              parameters?: Array<{
                name: string;
                schema?: {
                  type?: string;
                  maxLength?: number;
                  pattern?: string;
                };
              }>;
            };
          }
        >;
        components: {
          schemas: Record<
            string,
            { properties?: Record<string, { type?: string }> }
          >;
        };
      };

      expect(doc.openapi).toMatch(/^3\./);
      expect(doc.paths['/health']).toBeDefined();
      expect(doc.paths['/products']).toBeDefined();
      expect(doc.paths['/products/{productToken}']).toBeDefined();
      expect(doc.components.schemas.ProductResponseDto).toBeDefined();

      const limitParam = doc.paths['/products']?.get?.parameters?.find(
        (param) => param.name === 'limit',
      );
      expect(limitParam?.schema?.type).toBe('integer');

      const tokenParams =
        doc.paths['/products/{productToken}']?.get?.parameters?.filter(
          (param) => param.name === 'productToken',
        ) ?? [];
      expect(tokenParams).toHaveLength(1);
      expect(tokenParams[0]?.schema).toMatchObject({
        type: 'string',
        maxLength: 64,
        pattern: '^[a-zA-Z0-9_-]+$',
      });
      expect(
        doc.components.schemas.CreateProductDto?.properties?.stock?.type,
      ).toBe('integer');
      expect(
        doc.components.schemas.CreateProductDto?.properties?.price?.type,
      ).toBe('number');
      expect(
        doc.components.schemas.UpdateProductStockDto?.properties?.stock?.type,
      ).toBe('integer');
      expect(
        doc.components.schemas.ProductResponseDto?.properties?.stock?.type,
      ).toBe('integer');
      expect(
        doc.components.schemas.PaginationMeta?.properties?.limit?.type,
      ).toBe('integer');
    });

    it('returns 404 on /docs and /docs-json when SWAGGER_ENABLED is false', async () => {
      const { AppModule } = await import('../src/app.module.js');
      const disabledConfig = new ConfigService(
        validateEnv({
          ...process.env,
          SWAGGER_ENABLED: 'false',
        }),
      );

      const moduleRef = await Test.createTestingModule({
        imports: [AppModule],
      })
        .overrideProvider(ConfigService)
        .useValue(disabledConfig)
        .compile();

      const disabledApp: INestApplication<App> =
        moduleRef.createNestApplication();
      configureApp(disabledApp);
      await disabledApp.init();

      try {
        await request(disabledApp.getHttpServer()).get('/docs').expect(404);
        await request(disabledApp.getHttpServer())
          .get('/docs-json')
          .expect(404);
        const healthRes = await request(disabledApp.getHttpServer())
          .get('/health')
          .expect(200);
        expect(healthRes.headers['content-security-policy']).toBeDefined();
      } finally {
        await disabledApp.close();
      }
    });
  });
});
