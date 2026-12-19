import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { parseBigIntId } from './parse-bigint-id.js';

describe('parseBigIntId', () => {
  it('parses positive decimal IDs within PostgreSQL BigInt range', () => {
    expect(parseBigIntId('1')).toBe(1n);
    expect(parseBigIntId('9223372036854775807')).toBe(9223372036854775807n);
  });

  it.each(['0', '-1', '1.2', 'abc', '', '9223372036854775808'])(
    'rejects invalid ID %s',
    (id) => {
      expect(() => parseBigIntId(id)).toThrow(BadRequestException);
    },
  );
});
