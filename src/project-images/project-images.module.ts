import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ProjectImagesController } from './project-images.controller.js';
import { ProjectImagesService } from './project-images.service.js';
import { StorageModule } from '../storage/storage.module.js';

@Module({
  imports: [PrismaModule, StorageModule], // perlu import StorageModule karena StorageModule mengexport StorageService, dan StorageService dibutuhkan endpoint project-images / certificate-images untuk bisa upload file juga
  controllers: [ProjectImagesController],
  providers: [ProjectImagesService],
  exports: [ProjectImagesService],
})
export class ProjectImagesModule {}
