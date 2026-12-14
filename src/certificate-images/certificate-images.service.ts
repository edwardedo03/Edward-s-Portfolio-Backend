import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { parseBigIntId } from '../common/parse-bigint-id.js';
import { CreateCertificateImageDto } from './dto/create-certificate-image.dto.js';
import { UpdateCertificateImageDto } from './dto/update-certificate-image.dto.js';

function serializeCertificateImage<
  T extends {
    id: bigint;
    idCertificate: bigint | null;
    sort: { toString(): string } | null;
  },
>(image: T) {
  // Generic T memungkinkan kita membuat satu fungsi yang bisa menerima berbagai tipe data.
  return {
    ...image,
    id: image.id.toString(),
    idCertificate: image.idCertificate?.toString() ?? null,
    sort: image.sort?.toString() ?? null, // ?. artinya jadiin string kalo ada, kalo gaada jadiin null
  };
}

@Injectable()
export class CertificateImagesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateCertificateImageDto) {
    const idCertificate = // ini id certificate bukan gambar certificate, jadi harus di parse ke bigint kalo ada
      dto.idCertificate == null
        ? dto.idCertificate
        : parseBigIntId(dto.idCertificate);
    if (idCertificate != null) {
      await this.ensureCertificateExists(idCertificate);
    }

    const image = await this.prisma.certificateImage.create({
      data: {
        idCertificate,
        imageUrl: dto.imageUrl,
        imageName: dto.imageName,
        sort: dto.sort,
      },
    });

    return serializeCertificateImage(image);
  }

  async selectAll() {
    const images = await this.prisma.certificateImage.findMany({
      orderBy: { id: 'asc' },
    });

    return images.map(serializeCertificateImage);
  }

  async selectOne(id: string) {
    const image = await this.prisma.certificateImage.findUnique({
      where: { id: parseBigIntId(id) },
    });

    if (!image) {
      throw new NotFoundException(`Certificate image ${id} not found`);
    }
    return serializeCertificateImage(image);
  }

  async update(id: string, dto: UpdateCertificateImageDto) {
    const imageId = parseBigIntId(id);
    const existingImage = await this.prisma.certificateImage.findUnique({
      where: { id: imageId },
    });

    if (!existingImage) {
      throw new NotFoundException(`Certificate image ${id} not found`);
    }

    const idCertificate =
      dto.idCertificate === undefined
        ? undefined
        : dto.idCertificate === null
          ? null
          : parseBigIntId(dto.idCertificate);
    if (idCertificate != null) {
      await this.ensureCertificateExists(idCertificate);
    }

    const updatedImage = await this.prisma.certificateImage.update({
      where: { id: imageId },
      data: {
        idCertificate,
        imageUrl: dto.imageUrl,
        imageName: dto.imageName,
        sort: dto.sort,
      },
    });

    return serializeCertificateImage(updatedImage);
  }

  async delete(id: string) {
    const imageId = parseBigIntId(id);
    const existingImage = await this.prisma.certificateImage.findUnique({
      where: { id: imageId },
    });

    if (!existingImage) {
      throw new NotFoundException(`Certificate image ${id} not found`);
    }

    await this.prisma.certificateImage.delete({ where: { id: imageId } });
    return { message: `Certificate image ${id} has been deleted` };
  }

  private async ensureCertificateExists(id: bigint) {
    const certificate = await this.prisma.certificate.findUnique({
      where: { id },
    });
    if (!certificate) {
      throw new NotFoundException(`Certificate ${id} not found`);
    }
  }
}
