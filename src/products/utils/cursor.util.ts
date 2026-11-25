import { BadRequestException } from '@nestjs/common';

const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

interface CursorPayload {
  id: number;
}

export function encodeCursor(id: number): string {
  const payload: CursorPayload = { id };
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

export function decodeCursor(cursor: string): number {
  if (!BASE64URL_PATTERN.test(cursor)) {
    throw new BadRequestException('Invalid pagination cursor');
  }

  try {
    const raw = Buffer.from(cursor, 'base64url').toString('utf8');
    const parsed: unknown = JSON.parse(raw);

    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      throw new BadRequestException('Invalid pagination cursor');
    }

    const keys = Object.keys(parsed);
    const { id } = parsed as Record<string, unknown>;

    if (
      keys.length !== 1 ||
      typeof id !== 'number' ||
      !Number.isSafeInteger(id) ||
      id <= 0
    ) {
      throw new BadRequestException('Invalid pagination cursor');
    }

    return id;
  } catch (error) {
    if (error instanceof BadRequestException) {
      throw error;
    }

    throw new BadRequestException('Invalid pagination cursor');
  }
}
