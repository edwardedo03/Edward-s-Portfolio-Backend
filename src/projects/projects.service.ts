import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { NotFoundException } from '@nestjs/common';
import { UpdateProjectDto } from './dto/update-project.dto.js';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateProjectDto) {
    // CreateProjectDto adalah export class dari create-project.dto.ts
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

  async selectAll() {
    // ini nama function nya findAll, dan query prisma nya ada di dalam function ini
    const projects = await this.prisma.project.findMany({
      // query prisma nya yg ini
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

  async selectOne(id: string) {
    // ini nama function nya findOne, dan query prisma nya ada di dalam function ini
    const project = await this.prisma.project.findUnique({
      // query prisma nya yg ini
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

  async update(id: string, dto: UpdateProjectDto) {
    const existingProject = await this.prisma.project.findUnique({
      where: {
        id: BigInt(id),
      },
    });

    if (!existingProject) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }

    const project = await this.prisma.project.update({
      where: {
        id: BigInt(id),
      },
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

  async delete(id: string) {
    const existingProject = await this.prisma.project.findUnique({
      where: {
        id: BigInt(id),
      },
    });

    if (!existingProject) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }

    const project = await this.prisma.project.delete({
      where: {
        id: BigInt(id),
      },
    });

    return {
      message: `Project with ID ${id} has been deleted`,
    };
  }
}
