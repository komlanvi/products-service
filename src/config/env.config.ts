export interface EnvironmentVariables {
  PORT: number;
  DB_HOST: string;
  DB_PORT: number;
  DB_USERNAME: string;
  DB_PASSWORD: string;
  DB_NAME: string;
  DB_SYNCHRONIZE: boolean;
  DB_LOGGING: boolean;
  SWAGGER_ENABLED: boolean;
}

function parsePort(raw: unknown, fallback: number, name: string): number {
  if (raw === undefined || raw === '') {
    return fallback;
  }

  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(
      `Invalid environment variable ${name}: expected a valid port number (1-65535).`,
    );
  }

  return parsed;
}

function parseNonEmptyString(
  raw: unknown,
  fallback: string,
  name: string,
): string {
  if (raw === undefined) {
    return fallback;
  }

  if (typeof raw !== 'string' || raw.trim().length === 0) {
    throw new Error(
      `Invalid environment variable ${name}: expected a non-empty string.`,
    );
  }

  return raw.trim();
}

function parseBoolean(raw: unknown, fallback: boolean, name: string): boolean {
  if (raw === undefined || raw === '') {
    return fallback;
  }

  if (raw === true || raw === 'true') {
    return true;
  }

  if (raw === false || raw === 'false') {
    return false;
  }

  throw new Error(
    `Invalid environment variable ${name}: expected "true" or "false".`,
  );
}

export function validateEnv(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const isProduction = config.NODE_ENV === 'production';

  return {
    PORT: parsePort(config.PORT, 3000, 'PORT'),
    DB_HOST: parseNonEmptyString(config.DB_HOST, 'localhost', 'DB_HOST'),
    DB_PORT: parsePort(config.DB_PORT, 3306, 'DB_PORT'),
    DB_USERNAME: parseNonEmptyString(
      config.DB_USERNAME,
      'ecommerce_user',
      'DB_USERNAME',
    ),
    DB_PASSWORD:
      typeof config.DB_PASSWORD === 'string'
        ? config.DB_PASSWORD
        : 'ecommerce_password',
    DB_NAME: parseNonEmptyString(config.DB_NAME, 'ecommerce', 'DB_NAME'),
    DB_SYNCHRONIZE: parseBoolean(
      config.DB_SYNCHRONIZE,
      false,
      'DB_SYNCHRONIZE',
    ),
    DB_LOGGING: parseBoolean(config.DB_LOGGING, false, 'DB_LOGGING'),
    SWAGGER_ENABLED: parseBoolean(
      config.SWAGGER_ENABLED,
      !isProduction,
      'SWAGGER_ENABLED',
    ),
  };
}
