import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { NotFoundException } from '@nestjs/common';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateProjectDto) {
    const project = await this.prisma.project.create({
      data: {
        projectName: dto.projectName,
        category: dto.category,
        description: dto.description,
        startDate: dto.startDate ? new Date(dto.startDate) : undefined,
        finishedDate: dto.finishedDate ? new Date(dto.finishedDate) : undefined,
        githubRepositoryUrl: dto.githubRepositoryUrl,
      },
    });

    return {
      ...project,
      id: project.id.toString(),
    };
  }

  async findAll() {
    const projects = await this.prisma.project.findMany({
      include: {
        images: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return projects.map((project) => ({
      ...project,
      id: project.id.toString(),
      images: project.images.map((image) => ({
        ...image,
        id: image.id.toString(),
        idProject: image.idProject?.toString() ?? null,
      })),
    }));
  }

  async findOne(id: string) {
    const project = await this.prisma.project.findUnique({
      where: {
        id: BigInt(id),
      },
      include: {
        images: true,
      },
    });

    if (!project) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }

    return {
      ...project,
      id: project.id.toString(),
      images: project.images.map((image) => ({
        ...image,
        id: image.id.toString(),
        idProject: image.idProject?.toString() ?? null,
      })),
    };
  }
}
