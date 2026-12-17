import { Module } from '@nestjs/common';
import { ProjectsController } from './projects.controller.js';
import { ProjectsService } from './projects.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ProjectImagesModule } from '../project-images/project-images.module.js';

@Module({
  imports: [PrismaModule, ProjectImagesModule],
  controllers: [ProjectsController],
  providers: [ProjectsService],
})
export class ProjectsModule {}
