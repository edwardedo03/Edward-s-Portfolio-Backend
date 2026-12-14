import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { parseBigIntId } from '../common/parse-bigint-id.js';
import { CreatePersonalDataDto } from './dto/create-personal-data.dto.js';
import { UpdatePersonalDataDto } from './dto/update-personal-data.dto.js';

function serializePersonalData<T extends { id: bigint }>(personalData: T) {
  return { ...personalData, id: personalData.id.toString() };
}

@Injectable()
export class PersonalDataService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreatePersonalDataDto) {
    const personalData = await this.prisma.personalData.create({
      data: {
        fullName: dto.fullName,
        shortName: dto.shortName,
        familyName: dto.familyName,
        age: dto.age,
        currentJob: dto.currentJob,
        jobDescription: dto.jobDescription,
        cityOfDomicile: dto.cityOfDomicile,
        currentInstitution: dto.currentInstitution,
        universityMajor: dto.universityMajor,
        currentStatus: dto.currentStatus,
        imagePath: dto.imagePath,
        linkedinUrl: dto.linkedinUrl,
        githubUrl: dto.githubUrl,
        instagramUrl: dto.instagramUrl,
      },
    });

    return serializePersonalData(personalData);
  }

  async selectAll() {
    const records = await this.prisma.personalData.findMany({
      orderBy: { id: 'asc' },
    });
    return records.map(serializePersonalData);
  }

  async selectOne(id: string) {
    const personalData = await this.prisma.personalData.findUnique({
      where: { id: parseBigIntId(id) },
    });

    if (!personalData) {
      throw new NotFoundException(`Personal data with ID ${id} not found`);
    }
    return serializePersonalData(personalData);
  }

  async update(id: string, dto: UpdatePersonalDataDto) {
    const recordId = parseBigIntId(id);
    const existingRecord = await this.prisma.personalData.findUnique({
      where: { id: recordId },
    });

    if (!existingRecord) {
      throw new NotFoundException(`Personal data with ID ${id} not found`);
    }

    const personalData = await this.prisma.personalData.update({
      where: { id: recordId },
      data: {
        fullName: dto.fullName,
        shortName: dto.shortName,
        familyName: dto.familyName,
        age: dto.age,
        currentJob: dto.currentJob,
        jobDescription: dto.jobDescription,
        cityOfDomicile: dto.cityOfDomicile,
        currentInstitution: dto.currentInstitution,
        universityMajor: dto.universityMajor,
        currentStatus: dto.currentStatus,
        imagePath: dto.imagePath,
        linkedinUrl: dto.linkedinUrl,
        githubUrl: dto.githubUrl,
        instagramUrl: dto.instagramUrl,
        updatedAt: new Date(),
      },
    });

    return serializePersonalData(personalData);
  }

  async delete(id: string) {
    const recordId = parseBigIntId(id);
    const existingRecord = await this.prisma.personalData.findUnique({
      where: { id: recordId },
    });

    if (!existingRecord) {
      throw new NotFoundException(`Personal data with ID ${id} not found`);
    }

    await this.prisma.personalData.delete({ where: { id: recordId } });
    return { message: `Personal data with ID ${id} has been deleted` };
  }
}
