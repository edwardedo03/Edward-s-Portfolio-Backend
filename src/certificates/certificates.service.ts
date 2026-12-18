import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { parseBigIntId } from '../common/parse-bigint-id.js';
import { CreateCertificateDto } from './dto/create-certificate.dto.js';
import { UpdateCertificateDto } from './dto/update-certificate.dto.js';
import { CertificateImagesService } from '../certificate-images/certificate-images.service.js';

function serializeCertificate<
  T extends {
    id: bigint;
    Images: {
      id: bigint;
      idCertificate: bigint | null;
      sort: { toString(): string } | null;
    }[];
  },
>(certificate: T) {
  const { Images, ...data } = certificate;

  return {
    ...data,
    id: data.id.toString(),
    images: Images.map((image) => ({
      ...image,
      id: image.id.toString(),
      idCertificate: image.idCertificate?.toString() ?? null,
      sort: image.sort?.toString() ?? null,
    })),
  };
}

@Injectable()
export class CertificatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly certificateImagesService: CertificateImagesService,
  ) {}

  async create(dto: CreateCertificateDto) {
    const certificate = await this.prisma.certificate.create({
      data: {
        certificateName: dto.certificateName,
        category: dto.category,
        certificateAuthority: dto.certificateAuthority,
        dateObtained:
          dto.dateObtained === null
            ? null
            : dto.dateObtained
              ? new Date(dto.dateObtained)
              : undefined,
        credentialUrl: dto.credentialUrl,
      },
      include: { Images: true },
    });

    return serializeCertificate(certificate);
  }

  async selectAll() {
    const certificates = await this.prisma.certificate.findMany({
      orderBy: { createdAt: 'desc' },
      include: { Images: true },
    });

    return certificates.map(serializeCertificate);
  }

  async selectOne(id: string) {
    const certificate = await this.prisma.certificate.findUnique({
      where: { id: parseBigIntId(id) },
      include: { Images: true },
    });

    if (!certificate) {
      throw new NotFoundException(`Certificate with ID ${id} not found`);
    }

    return serializeCertificate(certificate);
  }

  async update(id: string, dto: UpdateCertificateDto) {
    const certificateId = parseBigIntId(id);
    const existingCertificate = await this.prisma.certificate.findUnique({
      where: { id: certificateId },
    });

    if (!existingCertificate) {
      throw new NotFoundException(`Certificate with ID ${id} not found`);
    }

    const certificate = await this.prisma.certificate.update({
      where: { id: certificateId },
      data: {
        certificateName: dto.certificateName,
        category: dto.category,
        certificateAuthority: dto.certificateAuthority,
        dateObtained:
          dto.dateObtained === null
            ? null
            : dto.dateObtained
              ? new Date(dto.dateObtained)
              : undefined,
        credentialUrl: dto.credentialUrl,
      },
      include: { Images: true },
    });

    return serializeCertificate(certificate);
  }

  async delete(id: string) {
    const certificateId = parseBigIntId(id);
    const existingCertificate = await this.prisma.certificate.findUnique({
      where: { id: certificateId },
    });

    if (!existingCertificate) {
      throw new NotFoundException(`Certificate with ID ${id} not found`);
    }

    await this.certificateImagesService.cleanupStorageByCertificate(id);

    await this.prisma.certificate.delete({ where: { id: certificateId } });

    return { message: `Certificate with ID ${id} has been deleted` };
  }
}
