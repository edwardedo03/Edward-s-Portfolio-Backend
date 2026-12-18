import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { UpdateProjectDto } from './dto/update-project.dto.js';
import { parseBigIntId } from '../common/parse-bigint-id.js';
import { ProjectImagesService } from '../project-images/project-images.service.js';

function serializeProject<
  T extends {
    id: bigint;
    images: {
      id: bigint;
      idProject: bigint | null;
      sort: { toString(): string } | null;
    }[];
  },
>(project: T) {
  const { images, ...data } = project;

  return {
    ...data,
    id: data.id.toString(),
    images: images.map((image) => ({
      ...image,
      id: image.id.toString(),
      idProject: image.idProject?.toString() ?? null,
      sort: image.sort?.toString() ?? null,
    })),
  };
}

function parseOptionalDate(value: string | null | undefined) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return new Date(value);
}

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectImageService: ProjectImagesService,
  ) {}

  async create(dto: CreateProjectDto) {
    const project = await this.prisma.project.create({
      data: {
        projectName: dto.projectName,
        category: dto.category,
        description: dto.description,
        startDate: parseOptionalDate(dto.startDate),
        finishedDate: parseOptionalDate(dto.finishedDate),
        githubRepositoryUrl: dto.githubRepositoryUrl,
      },
      include: { images: true },
    });

    return serializeProject(project);
  }

  async selectAll() {
    const projects = await this.prisma.project.findMany({
      include: { images: true },
      orderBy: { createdAt: 'desc' },
    });

    return projects.map(serializeProject);
  }

  async selectOne(id: string) {
    const project = await this.prisma.project.findUnique({
      where: { id: parseBigIntId(id) },
      include: { images: true },
    });

    if (!project) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }

    return serializeProject(project);
  }

  async update(id: string, dto: UpdateProjectDto) {
    const projectId = parseBigIntId(id);
    const existingProject = await this.prisma.project.findUnique({
      where: { id: projectId },
    });

    if (!existingProject) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }

    const project = await this.prisma.project.update({
      where: { id: projectId },
      data: {
        projectName: dto.projectName,
        category: dto.category,
        description: dto.description,
        startDate: parseOptionalDate(dto.startDate),
        finishedDate: parseOptionalDate(dto.finishedDate),
        githubRepositoryUrl: dto.githubRepositoryUrl,
      },
      include: { images: true },
    });

    return serializeProject(project);
  }

  async delete(id: string) {
    const projectId = parseBigIntId(id);
    const existingProject = await this.prisma.project.findUnique({
      where: { id: projectId },
    });

    if (!existingProject) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }

    await this.projectImageService.cleanupStorageByProject(id);

    await this.prisma.project.delete({ where: { id: projectId } });

    return {
      message: `Project with ID ${id} has been deleted`,
    };
  }
}
