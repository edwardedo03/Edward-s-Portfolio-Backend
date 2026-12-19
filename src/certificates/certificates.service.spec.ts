import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CertificateImagesService } from '../certificate-images/certificate-images.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { StorageService } from '../storage/storage.service.js';
import { CertificatesService } from './certificates.service.js';

const makeCertificate = (overrides = {}) => ({
  id: 5n,
  createdAt: new Date('2025-01-01T00:00:00.000Z'),
  certificateName: 'Security Certificate',
  category: null,
  certificateAuthority: null,
  dateObtained: null,
  credentialUrl: null,
  Images: [{ id: 6n, idCertificate: 5n, sort: { toString: () => '3' } }],
  ...overrides,
});

describe('CertificatesService', () => {
  let prisma: { certificate: Record<string, ReturnType<typeof vi.fn>> };
  let cleanupStorageByCertificate: ReturnType<typeof vi.fn>;
  let service: CertificatesService;

  beforeEach(() => {
    prisma = {
      certificate: {
        create: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };
    cleanupStorageByCertificate = vi
      .fn()
      .mockResolvedValue({ deletedFiles: 0 });
    service = new CertificatesService(
      prisma as unknown as PrismaService,
      { cleanupStorageByCertificate } as unknown as CertificateImagesService,
    );
  });

  it('lists certificates with image identifiers and Decimal values serialized', async () => {
    prisma.certificate.findMany.mockResolvedValue([makeCertificate()]);

    await expect(service.selectAll()).resolves.toMatchObject([
      { id: '5', images: [{ id: '6', idCertificate: '5', sort: '3' }] },
    ]);
    expect(prisma.certificate.findMany).toHaveBeenCalledWith({
      orderBy: { createdAt: 'desc' },
      include: { Images: true },
    });
  });

  it('retrieves a certificate by BigInt ID', async () => {
    prisma.certificate.findUnique.mockResolvedValue(makeCertificate());

    await expect(service.selectOne('5')).resolves.toMatchObject({ id: '5' });
    expect(prisma.certificate.findUnique).toHaveBeenCalledWith({
      where: { id: 5n },
      include: { Images: true },
    });
  });

  it('serializes nullable image relation fields', async () => {
    prisma.certificate.findUnique.mockResolvedValue(
      makeCertificate({
        Images: [{ id: 6n, idCertificate: null, sort: null }],
      }),
    );

    await expect(service.selectOne('5')).resolves.toMatchObject({
      images: [{ id: '6', idCertificate: null, sort: null }],
    });
  });

  it('throws when the requested certificate does not exist', async () => {
    prisma.certificate.findUnique.mockResolvedValue(null);

    await expect(service.selectOne('5')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('creates a certificate and converts an optional date', async () => {
    prisma.certificate.create.mockResolvedValue(makeCertificate());

    await expect(
      service.create({
        certificateName: 'Security Certificate',
        dateObtained: '2025-02-03',
      }),
    ).resolves.toMatchObject({ id: '5' });
    expect(prisma.certificate.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        dateObtained: new Date('2025-02-03'),
      }),
      include: { Images: true },
    });
  });

  it('updates an existing certificate', async () => {
    prisma.certificate.findUnique.mockResolvedValue(makeCertificate());
    prisma.certificate.update.mockResolvedValue(
      makeCertificate({ category: 'Training' }),
    );

    await expect(
      service.update('5', { category: 'Training' }),
    ).resolves.toMatchObject({
      id: '5',
      category: 'Training',
    });
    expect(prisma.certificate.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 5n } }),
    );
  });

  it('does not update or delete a missing certificate', async () => {
    prisma.certificate.findUnique.mockResolvedValue(null);

    await expect(
      service.update('5', { category: 'Training' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.delete('5')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.certificate.update).not.toHaveBeenCalled();
    expect(prisma.certificate.delete).not.toHaveBeenCalled();
  });

  it('cleans up certificate image objects before deleting the certificate row', async () => {
    const calls: string[] = [];
    prisma.certificate.findUnique.mockResolvedValue(makeCertificate());
    cleanupStorageByCertificate.mockImplementation(async () =>
      calls.push('storage'),
    );
    prisma.certificate.delete.mockImplementation(async () =>
      calls.push('database'),
    );

    await service.delete('5');

    expect(calls).toEqual(['storage', 'database']);
    expect(prisma.certificate.delete).toHaveBeenCalledWith({
      where: { id: 5n },
    });
  });

  it('preserves the certificate when image cleanup fails', async () => {
    prisma.certificate.findUnique.mockResolvedValue(makeCertificate());
    cleanupStorageByCertificate.mockRejectedValue(
      new Error('storage unavailable'),
    );

    await expect(service.delete('5')).rejects.toThrow('storage unavailable');
    expect(prisma.certificate.delete).not.toHaveBeenCalled();
  });

  it('does not delete the certificate after bulk image cleanup partially fails', async () => {
    const storageError = new Error('second file could not be deleted');
    const composedPrisma = {
      certificate: {
        findUnique: vi.fn().mockResolvedValue(makeCertificate()),
        delete: vi.fn(),
      },
      certificateImage: {
        findMany: vi
          .fn()
          .mockResolvedValue([
            { storageKey: 'certificates/a.png' },
            { storageKey: 'certificates/b.png' },
            { storageKey: 'certificates/c.png' },
          ]),
      },
    };
    const storage = {
      delete: vi
        .fn()
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(storageError),
    };
    const images = new CertificateImagesService(
      composedPrisma as unknown as PrismaService,
      storage as unknown as StorageService,
    );
    const certificates = new CertificatesService(
      composedPrisma as unknown as PrismaService,
      images,
    );

    await expect(certificates.delete('5')).rejects.toBe(storageError);

    expect(storage.delete.mock.calls).toEqual([
      ['certificates/a.png'],
      ['certificates/b.png'],
    ]);
    expect(composedPrisma.certificate.delete).not.toHaveBeenCalled();
  });

  it('propagates certificate row deletion failure after image files have been removed', async () => {
    const calls: string[] = [];
    const databaseError = new Error('database unavailable');
    const composedPrisma = {
      certificate: {
        findUnique: vi.fn().mockResolvedValue(makeCertificate()),
        delete: vi.fn().mockImplementation(async () => {
          calls.push('database');
          throw databaseError;
        }),
      },
      certificateImage: {
        findMany: vi
          .fn()
          .mockResolvedValue([{ storageKey: 'certificates/a.png' }]),
      },
    };
    const storage = {
      delete: vi.fn().mockImplementation(async () => {
        calls.push('storage');
      }),
    };
    const images = new CertificateImagesService(
      composedPrisma as unknown as PrismaService,
      storage as unknown as StorageService,
    );
    const certificates = new CertificatesService(
      composedPrisma as unknown as PrismaService,
      images,
    );

    await expect(certificates.delete('5')).rejects.toBe(databaseError);

    // The object is already gone when the failed certificate-row deletion leaves its metadata behind.
    expect(calls).toEqual(['storage', 'database']);
  });
});
