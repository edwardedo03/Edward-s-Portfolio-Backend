import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { PersonalDataService } from './personal-data.service.js';

const makePersonalData = (overrides = {}) => ({
  id: 3n,
  fullName: 'Edward Example',
  shortName: 'Edward',
  familyName: null,
  age: 25,
  currentJob: 'Developer',
  jobDescription: 'Builds software',
  cityOfDomicile: 'Jakarta',
  currentInstitution: null,
  universityMajor: null,
  currentStatus: null,
  imagePath: null,
  linkedinUrl: null,
  githubUrl: null,
  instagramUrl: null,
  updatedAt: new Date('2025-01-01T00:00:00.000Z'),
  ...overrides,
});

describe('PersonalDataService', () => {
  let prisma: { personalData: Record<string, ReturnType<typeof vi.fn>> };
  let service: PersonalDataService;

  beforeEach(() => {
    prisma = {
      personalData: {
        create: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };
    service = new PersonalDataService(prisma as unknown as PrismaService);
  });

  it('lists records with BigInt IDs serialized as strings', async () => {
    prisma.personalData.findMany.mockResolvedValue([makePersonalData()]);

    await expect(service.selectAll()).resolves.toMatchObject([{ id: '3' }]);
    expect(prisma.personalData.findMany).toHaveBeenCalledWith({
      orderBy: { id: 'asc' },
    });
  });

  it('creates a personal data record', async () => {
    prisma.personalData.create.mockResolvedValue(makePersonalData());

    await expect(
      service.create({
        fullName: 'Edward Example',
        age: 25,
        currentJob: 'Developer',
        jobDescription: 'Builds software',
        cityOfDomicile: 'Jakarta',
      }),
    ).resolves.toMatchObject({ id: '3', fullName: 'Edward Example' });
  });

  it('retrieves a record by ID and reports missing records', async () => {
    prisma.personalData.findUnique
      .mockResolvedValueOnce(makePersonalData())
      .mockResolvedValueOnce(null);

    await expect(service.selectOne('3')).resolves.toMatchObject({ id: '3' });
    await expect(service.selectOne('3')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('updates an existing record', async () => {
    prisma.personalData.findUnique.mockResolvedValue(makePersonalData());
    prisma.personalData.update.mockResolvedValue(makePersonalData({ age: 26 }));

    await expect(service.update('3', { age: 26 })).resolves.toMatchObject({
      age: 26,
    });
    expect(prisma.personalData.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 3n },
        data: expect.objectContaining({ age: 26 }),
      }),
    );
  });

  it('does not update a missing record', async () => {
    prisma.personalData.findUnique.mockResolvedValue(null);

    await expect(service.update('3', { age: 26 })).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.personalData.update).not.toHaveBeenCalled();
  });

  it('deletes an existing record and does not delete a missing one', async () => {
    prisma.personalData.findUnique
      .mockResolvedValueOnce(makePersonalData())
      .mockResolvedValueOnce(null);

    await expect(service.delete('3')).resolves.toMatchObject({
      message: expect.any(String),
    });
    expect(prisma.personalData.delete).toHaveBeenCalledWith({
      where: { id: 3n },
    });
    await expect(service.delete('3')).rejects.toBeInstanceOf(NotFoundException);
  });
});
