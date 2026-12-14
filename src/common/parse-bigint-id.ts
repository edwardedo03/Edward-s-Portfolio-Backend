import { BadRequestException } from '@nestjs/common';

export function parseBigIntId(value: string): bigint {
  if (!/^\d+$/.test(value)) {
    throw new BadRequestException('ID must be a positive integer');
  }

  const id = BigInt(value);
  if (id < 1n || id > 9223372036854775807n) {
    throw new BadRequestException('ID must be a positive integer');
  }

  return id;
}
