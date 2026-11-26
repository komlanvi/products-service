# products-service

E-commerce products microservice built with **NestJS**, **Sequelize**, and **MySQL 8.4**.

## Prerequisites

- **Docker** and **Docker Compose** (for running the full stack and E2E tests)
- **Node.js 24+** and **npm** (only required for local development and running tests outside Docker)

---

## Quick Start (Docker)

Start both MySQL (`ecommerce` database, schema auto-initialized from `docker/mysql-init/01-init.sql`) and the API:

```bash
docker compose up -d --build --wait
```

Once healthy:

- **API base URL:** `http://localhost:3000`
- **Health check:** `http://localhost:3000/health`
- **Swagger UI:** `http://localhost:3000/docs`
- **OpenAPI JSON:** `http://localhost:3000/docs-json`

Stop and remove containers + database volume:

```bash
docker compose down -v
```

---

## Local Development

```bash
cp .env.example .env
npm ci
docker compose up -d mysql --wait
npm run start:dev
```

> MySQL is mapped to `127.0.0.1:3307` on the host (configurable via `DB_PORT`) to avoid conflicting with any local MySQL installation on port `3306`.
>
> **Without Docker:** you can use an existing local MySQL 8+ instance by running `docker/mysql-init/01-init.sql`, updating `DB_`* in `.env`, and starting the API with `npm run start:dev`.

---

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port exposed by the API |
| `DB_HOST` | `localhost` (`127.0.0.1` in `.env.example`) | MySQL host |
| `DB_PORT` | `3306` (`3307` in `.env.example`) | MySQL port |
| `DB_USERNAME` | `ecommerce_user` | MySQL username |
| `DB_PASSWORD` | `ecommerce_password` | MySQL password |
| `DB_NAME` | `ecommerce` | MySQL database name |
| `DB_SYNCHRONIZE` | `false` | Sequelize auto-sync (kept `false`; schema managed via SQL) |
| `DB_LOGGING` | `false` | Log SQL queries to stdout |
| `SWAGGER_ENABLED` | `true` (`false` when `NODE_ENV=production`) | Toggle `/docs` and `/docs-json` |

---

## Database Schema

Database: `ecommerce` · Table: `products` (initialized by `docker/mysql-init/01-init.sql`):

| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `INT UNSIGNED` | `PRIMARY KEY`, `AUTO_INCREMENT` (internal only, never exposed in API responses) |
| `productToken` | `VARCHAR(64)` | `NOT NULL`, `UNIQUE` (`uq_products_product_token`) |
| `name` | `VARCHAR(255)` | `NOT NULL` |
| `price` | `DECIMAL(10, 2)` | `NOT NULL`, `CHECK (price >= 0)` |
| `stock` | `INT` | `NOT NULL`, `CHECK (stock >= 0)` |

---

## API Reference

| Method | Path | Description | Status Codes |
| --- | --- | --- | --- |
| `POST` | `/products` | Create a new product | `201`, `400`, `409` |
| `GET` | `/products` | List products (cursor-paginated) | `200`, `400` |
| `GET` | `/products/:productToken` | Get a product by `productToken` | `200`, `400`, `404` |
| `PATCH` | `/products/:productToken` | Update product stock quantity | `200`, `400`, `404` |
| `DELETE` | `/products/:productToken` | Delete a product | `204`, `400`, `404` |
| `GET` | `/health` | Check API and MySQL health | `200`, `503` |

---

## Usage Examples

### 1. Create a Product (`POST /products`)

```bash
curl -s -X POST http://localhost:3000/products \
  -H "Content-Type: application/json" \
  -d '{
    "productToken": "prod_headphones_01",
    "name": "Wireless Headphones",
    "price": 99.95,
    "stock": 25
  }'
```

Response (`201 Created`):

```json
{
  "productToken": "prod_headphones_01",
  "name": "Wireless Headphones",
  "price": 99.95,
  "stock": 25
}
```

### 2. List Products with Pagination (`GET /products`)

Query parameters:

- `limit` *(optional, integer,* `1`*–*`100`*, default* `10`*)*
- `cursor` *(optional, opaque string returned in* `meta.nextCursor`*)*

First page:

```bash
curl -s "http://localhost:3000/products?limit=2"
```

Response (`200 OK`):

```json
{
  "data": [
    {
      "productToken": "prod_headphones_01",
      "name": "Wireless Headphones",
      "price": 99.95,
      "stock": 25
    },
    {
      "productToken": "prod_keyboard_02",
      "name": "Mechanical Keyboard",
      "price": 149.99,
      "stock": 10
    }
  ],
  "meta": {
    "limit": 2,
    "nextCursor": "eyJpZCI6Mn0",
    "hasNextPage": true
  }
}
```

Next page using `meta.nextCursor`:

```bash
curl -s "http://localhost:3000/products?limit=2&cursor=eyJpZCI6Mn0"
```

Response (`200 OK`, last page):

```json
{
  "data": [
    {
      "productToken": "prod_mouse_03",
      "name": "Ergonomic Mouse",
      "price": 59.5,
      "stock": 12
    }
  ],
  "meta": {
    "limit": 2,
    "nextCursor": null,
    "hasNextPage": false
  }
}
```

### 3. Get a Single Product (`GET /products/:productToken`)

```bash
curl -s http://localhost:3000/products/prod_headphones_01
```

Response (`200 OK`):

```json
{
  "productToken": "prod_headphones_01",
  "name": "Wireless Headphones",
  "price": 99.95,
  "stock": 25
}
```

### 4. Update Product Stock (`PATCH /products/:productToken`)

```bash
curl -s -X PATCH http://localhost:3000/products/prod_headphones_01 \
  -H "Content-Type: application/json" \
  -d '{ "stock": 40 }'
```

Response (`200 OK`):

```json
{
  "productToken": "prod_headphones_01",
  "name": "Wireless Headphones",
  "price": 99.95,
  "stock": 40
}
```

### 5. Delete a Product (`DELETE /products/:productToken`)

```bash
curl -i -X DELETE http://localhost:3000/products/prod_headphones_01
```

Response: `204 No Content` (empty body).

### 6. Health Check (`GET /health`)

```bash
curl -s http://localhost:3000/health
```

Response (`200 OK`):

```json
{
  "status": "ok",
  "info": {
    "database": {
      "status": "up",
      "responseTime": 2
    }
  },
  "error": {},
  "details": {
    "database": {
      "status": "up",
      "responseTime": 2
    }
  }
}
```

### Error Responses

Invalid payload or parameter (`400 Bad Request`):

```json
{
  "message": [
    "stock must not be less than 0",
    "property price should not exist"
  ],
  "error": "Bad Request",
  "statusCode": 400
}
```

Product not found (`404 Not Found`):

```json
{
  "message": "Product with token \"unknown_token\" not found",
  "error": "Not Found",
  "statusCode": 404
}
```

Duplicate `productToken` (`409 Conflict`):

```json
{
  "message": "Product with token \"prod_headphones_01\" already exists",
  "error": "Conflict",
  "statusCode": 409
}
```

---

## Testing & Verification

```bash
# Unit tests (no Docker required)
npm test

# Integration / E2E tests against an ephemeral MySQL 8.4 container via Testcontainers (requires Docker)
npm run test:e2e

# Linting and production build
npm run lint
npm run build
```

---

## Key Design Decisions

- **Public identifier (`productToken` vs internal `id`):** Keeps the auto-increment `id` strictly internal (never exposed in URLs or JSON responses) and routes all single-resource endpoints through `productToken` (`VARCHAR(64) UNIQUE`, validated URL-safe `^[a-zA-Z0-9_-]+$`), preventing sequential enumeration and decoupling the API contract from the physical primary key.
- **Cursor (keyset) pagination:** Uses a single indexed `WHERE id > :afterId ORDER BY id ASC LIMIT limit + 1` query with an opaque Base64url cursor — avoiding `OFFSET` degradation, `COUNT(*)` overhead, and skipped or duplicated rows under concurrent writes.
- **Strict validation & MySQL-safe mutations:** Global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`), exact 2-decimal validation on `DECIMAL(10, 2)` prices, fail-fast validation on `:productToken` route parameters, direct `INSERT` catching `UniqueConstraintError` (`409 Conflict`), and idempotent `PATCH` stock updates handling MySQL's `affectedRows = 0` behavior.
- **Production hardening:** HTTP security headers via `helmet` (enforcing CSP when Swagger is disabled), structured JSON logging when `NODE_ENV=production`, `GET /health` database check (`@nestjs/terminus`), and fail-fast environment validation at startup.
- **Isolated E2E testing:** `npm run test:e2e` spins up a disposable `mysql:8.4` container initialized with `docker/mysql-init/01-init.sql` via `@testcontainers/mysql`, verifying real MySQL constraints and driver behavior without touching the development database.

---

## Next Steps for Production

- **Schema migrations:** Replace the one-time init SQL script with versioned migrations executed as a deployment step.
- **Auth & abuse protection:** Add JWT/OAuth2 authentication, role-based access control on write endpoints, and Redis-backed rate limiting.
- **Caching & stock concurrency:** Introduce Redis cache-aside on hot reads, optimistic locking (`ETag`/`If-Match`) for back-office updates, and atomic conditional decrements (`WHERE stock >= :qty`) for checkout flows.
- **Data access layer:** Extract a `ProductsRepository` once complex queries, multi-table transactions, or multiple data sources are needed.
- **Observability & probes:** Add OpenTelemetry tracing/metrics and split liveness (`/health`) from database readiness (`/ready`) on Kubernetes.
