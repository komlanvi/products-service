import { BadRequestException } from '@nestjs/common';
import { decodeCursor, encodeCursor } from './cursor.util.js';

describe('cursor.util', () => {
  it('encodes and decodes a positive integer id', () => {
    const encoded = encodeCursor(42);

    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeCursor(encoded)).toBe(42);
  });

  it('rejects non-base64url strings', () => {
    expect(() => decodeCursor('not valid!@#')).toThrow(BadRequestException);
  });

  it('rejects invalid JSON payloads', () => {
    const invalidJson = Buffer.from('{bad-json', 'utf8').toString('base64url');

    expect(() => decodeCursor(invalidJson)).toThrow(BadRequestException);
  });

  it('rejects non-positive, non-integer, or extra-key payloads', () => {
    const payloads = [
      { id: 0 },
      { id: -5 },
      { id: 1.5 },
      { id: '10' },
      { id: 10, extra: true },
      {},
      [10],
    ];

    for (const payload of payloads) {
      const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString(
        'base64url',
      );
      expect(() => decodeCursor(encoded)).toThrow(BadRequestException);
    }
  });
});
