import { ServiceUnavailableException } from '@nestjs/common';
import {
  type HealthCheckResult,
  HealthCheckService,
  SequelizeHealthIndicator,
} from '@nestjs/terminus';
import { Test } from '@nestjs/testing';
import { vi } from 'vitest';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  const withTimeoutMock = vi.fn();
  const pingCheckMock = vi.fn(() => ({ withTimeout: withTimeoutMock }));
  const checkMock = vi.fn();

  let controller: HealthController;

  beforeEach(async () => {
    vi.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: HealthCheckService,
          useValue: { check: checkMock },
        },
        {
          provide: SequelizeHealthIndicator,
          useValue: { pingCheck: pingCheckMock },
        },
      ],
    }).compile();

    controller = moduleRef.get(HealthController);
  });

  it('runs the database ping health indicator with a timeout', async () => {
    const dbIndicatorResult = { database: { status: 'up' as const } };
    const expected: HealthCheckResult = {
      status: 'ok',
      info: dbIndicatorResult,
      error: {},
      details: dbIndicatorResult,
    };

    withTimeoutMock.mockResolvedValue(dbIndicatorResult);
    checkMock.mockImplementation(
      async (indicators: Array<() => Promise<unknown>>) => {
        await Promise.all(indicators.map((indicator) => indicator()));
        return expected;
      },
    );

    const result = await controller.check();

    expect(pingCheckMock).toHaveBeenCalledWith('database');
    expect(withTimeoutMock).toHaveBeenCalledWith(1500);
    expect(result).toEqual(expected);
  });

  it('propagates 503 ServiceUnavailableException when database ping fails', async () => {
    checkMock.mockRejectedValue(
      new ServiceUnavailableException({
        status: 'error',
        error: { database: { status: 'down' } },
      }),
    );

    await expect(controller.check()).rejects.toThrow(
      ServiceUnavailableException,
    );
  });
});
