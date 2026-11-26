import { validateEnv } from './env.config.js';

describe('validateEnv', () => {
  it('returns default values when environment variables are omitted', () => {
    expect(validateEnv({})).toEqual({
      PORT: 3000,
      DB_HOST: 'localhost',
      DB_PORT: 3306,
      DB_USERNAME: 'ecommerce_user',
      DB_PASSWORD: 'ecommerce_password',
      DB_NAME: 'ecommerce',
      DB_SYNCHRONIZE: false,
      DB_LOGGING: false,
    });
  });

  it('parses valid custom environment variables', () => {
    expect(
      validateEnv({
        PORT: '8080',
        DB_HOST: ' 127.0.0.1 ',
        DB_PORT: '3307',
        DB_USERNAME: 'admin',
        DB_PASSWORD: 'secret',
        DB_NAME: 'ecommerce_prod',
        DB_SYNCHRONIZE: 'true',
        DB_LOGGING: 'true',
      }),
    ).toEqual({
      PORT: 8080,
      DB_HOST: '127.0.0.1',
      DB_PORT: 3307,
      DB_USERNAME: 'admin',
      DB_PASSWORD: 'secret',
      DB_NAME: 'ecommerce_prod',
      DB_SYNCHRONIZE: true,
      DB_LOGGING: true,
    });
  });

  it('rejects invalid port numbers', () => {
    expect(() => validateEnv({ PORT: '0' })).toThrow('PORT');
    expect(() => validateEnv({ PORT: '70000' })).toThrow('PORT');
    expect(() => validateEnv({ DB_PORT: 'abc' })).toThrow('DB_PORT');
    expect(() => validateEnv({ DB_PORT: '3306.5' })).toThrow('DB_PORT');
  });

  it('rejects empty string database settings', () => {
    expect(() => validateEnv({ DB_HOST: '   ' })).toThrow('DB_HOST');
    expect(() => validateEnv({ DB_USERNAME: '' })).toThrow('DB_USERNAME');
    expect(() => validateEnv({ DB_NAME: ' ' })).toThrow('DB_NAME');
  });

  it('rejects invalid boolean flags', () => {
    expect(() => validateEnv({ DB_SYNCHRONIZE: 'yes' })).toThrow(
      'DB_SYNCHRONIZE',
    );
    expect(() => validateEnv({ DB_LOGGING: '1' })).toThrow('DB_LOGGING');
  });
});
