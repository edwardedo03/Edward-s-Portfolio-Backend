import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { parseBigIntId } from '../common/parse-bigint-id.js';
import { CreateProjectImageDto } from './dto/create-project-image.dto.js';
import { UpdateProjectImageDto } from './dto/update-project-image.dto.js';

function serializeProjectImage<
  T extends { id: bigint; idProject: bigint | null; sort: { toString(): string } | null },
>(image: T) {
  return {
    ...image,
    id: image.id.toString(),
    idProject: image.idProject?.toString() ?? null,
    sort: image.sort?.toString() ?? null,
  };
}

@Injectable()
export class ProjectImagesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateProjectImageDto) {
    const idProject =
      dto.idProject == null ? dto.idProject : parseBigIntId(dto.idProject);
    if (idProject != null) await this.ensureProjectExists(idProject);

    const image = await this.prisma.projectImage.create({
      data: {
        idProject,
        imageUrl: dto.imageUrl,
        imageName: dto.imageName,
        sort: dto.sort,
      },
    });

    return serializeProjectImage(image);
  }

  async selectAll() {
    const images = await this.prisma.projectImage.findMany({
      orderBy: { id: 'asc' },
    });

    return images.map(serializeProjectImage);
  }

  async selectOne(id: string) {
    const image = await this.prisma.projectImage.findUnique({
      where: { id: parseBigIntId(id) },
    });

    if (!image) throw new NotFoundException(`Project image ${id} not found`);
    return serializeProjectImage(image);
  }

  async update(id: string, dto: UpdateProjectImageDto) {
    const imageId = parseBigIntId(id);
    const existingImage = await this.prisma.projectImage.findUnique({
      where: { id: imageId },
    });

    if (!existingImage) {
      throw new NotFoundException(`Project image ${id} not found`);
    }

    const idProject =
      dto.idProject === undefined
        ? undefined
        : dto.idProject === null
          ? null
          : parseBigIntId(dto.idProject);
    if (idProject != null) await this.ensureProjectExists(idProject);

    const updatedImage = await this.prisma.projectImage.update({
      where: { id: imageId },
      data: {
        idProject,
        imageUrl: dto.imageUrl,
        imageName: dto.imageName,
        sort: dto.sort,
      },
    });

    return serializeProjectImage(updatedImage);
  }

  async delete(id: string) {
    const imageId = parseBigIntId(id);
    const existingImage = await this.prisma.projectImage.findUnique({
      where: { id: imageId },
    });

    if (!existingImage) {
      throw new NotFoundException(`Project image ${id} not found`);
    }

    await this.prisma.projectImage.delete({ where: { id: imageId } });
    return { message: `Project image ${id} has been deleted` };
  }

  private async ensureProjectExists(id: bigint) {
    const project = await this.prisma.project.findUnique({ where: { id } });
    if (!project) throw new NotFoundException(`Project ${id} not found`);
  }
}
