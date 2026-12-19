import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { parseBigIntId } from '../common/parse-bigint-id.js';
import { CreateCertificateImageDto } from './dto/create-certificate-image.dto.js';
import { UpdateCertificateImageDto } from './dto/update-certificate-image.dto.js';
import { StorageService } from '../storage/storage.service.js';
import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';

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
  private readonly logger = new Logger(CertificateImagesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
  ) {}

  async upload(
    idCertificate: string,
    file: Buffer,
    originalName: string,
    contentType: string,
  ) {
    const certificateId = parseBigIntId(idCertificate);
    const certificate = await this.prisma.certificate.findUnique({
      where: { id: certificateId },
      select: { certificateName: true },
    });
    if (!certificate) {
      throw new NotFoundException(
        `Certificate with ID ${idCertificate} not found`,
      );
    }

    const folder =
      certificate.certificateName?.trim().replace(/\s+/g, '-') || idCertificate;
    const key = `certificates/${folder}/${randomUUID()}${extname(originalName).toLowerCase()}`;
    const uploaded = await this.storageService.upload(file, key, contentType);

    try {
      const image = await this.prisma.certificateImage.create({
        data: {
          idCertificate: certificateId,
          imageUrl: uploaded.publicUrl,
          storageKey: uploaded.key,
          imageName: originalName,
          sort: null,
        },
      });
      return serializeCertificateImage(image);
    } catch (error) {
      try {
        await this.storageService.delete(uploaded.key);
      } catch (cleanupError) {
        this.logger.error(
          'Failed to clean up uploaded certificate image',
          cleanupError instanceof Error ? cleanupError.stack : undefined,
        );
      }
      throw error;
    }
  }

  async selectByCertificate(idCertificate: string) {
    const certificateId = parseBigIntId(idCertificate);
    await this.ensureCertificateExists(certificateId);

    const images = await this.prisma.certificateImage.findMany({
      where: { idCertificate: certificateId },
      orderBy: { id: 'asc' },
    });
    return images.map(serializeCertificateImage);
  }

  async deleteByCertificate(idCertificate: string, imageId: string) {
    const certificateId = parseBigIntId(idCertificate);
    const parsedImageId = parseBigIntId(imageId);
    await this.ensureCertificateExists(certificateId);

    const image = await this.prisma.certificateImage.findFirst({
      where: { id: parsedImageId, idCertificate: certificateId },
    });
    if (!image) {
      throw new NotFoundException(
        'Certificate image not found in this certificate',
      );
    }

    if (image.storageKey) {
      try {
        await this.storageService.delete(image.storageKey);
      } catch (error) {
        this.logger.error(
          `Failed to delete storage object: ${image.storageKey}`,
          error instanceof Error ? error.stack : String(error),
        );
        throw error;
      }
    }

    await this.prisma.certificateImage.delete({ where: { id: parsedImageId } });

    return {
      message: 'Certificate image successfully deleted',
      storageDeleted: image.storageKey ? true : null,
    };
  }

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

    if (existingImage.storageKey) {
      try {
        await this.storageService.delete(existingImage.storageKey);
      } catch (error) {
        this.logger.error(
          `Failed to delete storage object: ${existingImage.storageKey}`,
          error instanceof Error ? error.stack : String(error),
        );
        throw error;
      }
    }

    await this.prisma.certificateImage.delete({ where: { id: imageId } });

    return {
      message: `Certificate image ${id} has been deleted`,
      storageDeleted: existingImage.storageKey ? true : null,
    };
  }

  async cleanupStorageByCertificate(idCertificate: string) {
    const certificateId = parseBigIntId(idCertificate);
    const images = await this.prisma.certificateImage.findMany({
      where: { idCertificate: certificateId },
      select: { storageKey: true },
    });

    for (const image of images) {
      if (image.storageKey) await this.storageService.delete(image.storageKey);
    }

    return { deletedFiles: images.filter((image) => image.storageKey).length };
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
