import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { parseBigIntId } from '../common/parse-bigint-id.js';
import { CreateProjectImageDto } from './dto/create-project-image.dto.js';
import { UpdateProjectImageDto } from './dto/update-project-image.dto.js';
import { StorageService } from '../storage/storage.service.js';
import { randomUUID } from 'node:crypto';
import { extname, parse } from 'node:path';

function serializeProjectImage<
  T extends {
    id: bigint;
    idProject: bigint | null;
    sort: { toString(): string } | null;
  },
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
  private readonly logger = new Logger(ProjectImagesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
  ) {}

  async upload(
    // fungsi buat upload image sekalian naro metadata di postgreSQL nya
    idProject: string,
    file: Buffer,
    originalName: string,
    contentType: string,
  ) {
    const projectId = parseBigIntId(idProject);

    await this.ensureProjectExists(projectId); // kalo ga ada langsung ke return

    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        projectName: true,
      },
    });

    if (!project) {
      throw new NotFoundException(`Project with ID ${idProject} not found`);
    }

    const projectName = project.projectName?.trim().replace(/\s+/g, '-');

    const extension = extname(originalName).toLowerCase();
    const key = `projects/${projectName}/${randomUUID()}${extension}`; // ini object key nya, contoh: projects/12/550e8400-e29b-41d4-a716-446655440000.png
    // randomUUID digunakan agar nama file unique dan ga bentrok dengan file lain

    // projects disitu menentukan akan masuk ke folder mana di supabase storagenya

    const uploaded = await this.storageService.upload(file, key, contentType); // ngambil fungsi upload dari StorageService

    // contoh isi uploaded: {
    //   "key": "projects/12/550e8400-e29b-41d4-a716-446655440000.png",
    //   "publicUrl": "https://your-project.supabase.co/storage/v1/object/public/..."
    // }

    try {
      const image = await this.prisma.projectImage.create({
        // simpen metadata
        data: {
          idProject: projectId,
          imageUrl: uploaded.publicUrl,
          storageKey: uploaded.key,
          imageName: originalName,
          sort: null,
        },
      });

      return serializeProjectImage(image);
    } catch (error) {
      try {
        // kalo gagal maka hapus file dan key yg tadi
        await this.storageService.delete(uploaded.key);
      } catch (cleanUpError) {
        this.logger.error(
          'Failed to clean up uploaded project image',
          cleanUpError instanceof Error ? cleanUpError.stack : undefined,
        );
      }

      throw error;
    }
  }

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
    // hapus langsung ngarah ke id image
    const imageId = parseBigIntId(id);
    const existingImage = await this.prisma.projectImage.findUnique({
      where: { id: imageId },
    });

    if (!existingImage) {
      // cek ada ga imagenya
      throw new NotFoundException(`Project image ${id} not found`);
    }

    await this.prisma.projectImage.delete({ where: { id: imageId } }); // hapus project iamgesnya yg id nya sekian di postgreSQL

    if (existingImage.storageKey) {
      try {
        await this.storageService.delete(existingImage.storageKey); // hapus image di storagenya
        return { message: `Project image ${id} has been deleted` };
      } catch (error) {
        this.logger.error(
          `Failed to delete storage file: ${existingImage.storageKey}`,
          error instanceof Error ? error.stack : undefined,
        );

        return {
          message: `Project image ${id} metadata has been deleted, but storage cleanup failed`,
          storageDeleted: false,
        };
      }
    }
  }

  async deleteByProject(idProject: string, imageId: string) {
    // hapus image tapi liat dari projectnya dulu
    const projectId = parseBigIntId(idProject); // parsing id project
    const parsedImageId = parseBigIntId(imageId); // parsing id image

    await this.ensureProjectExists(projectId); // cek projectnya ada atau ga

    const existingImage = await this.prisma.projectImage.findFirst({
      // dari parameter kan dapet id project dan id image, cari dulu yang mana imagenya
      where: {
        id: parsedImageId,
        idProject: projectId,
      },
    });

    if (!existingImage) {
      // kalo ga ada throw ga ketemu
      throw new NotFoundException('Project image not found in this project');
    }

    await this.prisma.projectImage.delete({
      // hapus path imagenya di postgreSQL
      where: {
        id: parsedImageId,
      },
    });

    if (existingImage.storageKey) {
      try {
        await this.storageService.delete(existingImage.storageKey); // hapus image di storagenya
      } catch (error) {
        this.logger.error(
          `Failed to delete storage object: ${existingImage.storageKey}`,
          error instanceof Error ? error.stack : String(error),
        );

        return {
          message: 'Image record deleted, but storage cleanup failed',
          storageDeleted: false,
        };
      }
    }

    return {
      message: 'Project image successfully deleted',
      storageDeleted: existingImage.storageKey ? true : null,
    };
  }

  async cleanupStorageByProject(idProject: string) {
    const projectId = parseBigIntId(idProject);

    const images = await this.prisma.projectImage.findMany({
      where: {
        id: projectId,
      },
      select: {
        storageKey: true,
      },
    });

    for (const image of images) {
      if (image.storageKey) {
        await this.storageService.delete(image.storageKey);
      }
    }

    return {
      deletedFiles: images.filter((image) => image.storageKey).length,
    };
  }

  async selectByProject(idProject: string) {
    // function buat ambil seluruh gambar dengan id project yang kita tentuin
    const projectId = parseBigIntId(idProject);

    await this.ensureProjectExists(projectId);

    const images = await this.prisma.projectImage.findMany({
      where: {
        idProject: projectId,
      },
      orderBy: {
        id: 'asc',
      },
    });

    return images.map(serializeProjectImage);
  }

  private async ensureProjectExists(id: bigint) {
    // cek proyek dengan id tersebut ada ngga
    const project = await this.prisma.project.findUnique({ where: { id } });
    if (!project) throw new NotFoundException(`Project ${id} not found`);
  }
}
