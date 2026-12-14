import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ProjectImagesController } from './project-images.controller.js';
import { ProjectImagesService } from './project-images.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [ProjectImagesController],
  providers: [ProjectImagesService],
})
export class ProjectImagesModule {}
