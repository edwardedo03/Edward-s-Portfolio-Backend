import { Module } from '@nestjs/common';
import { StorageController } from './storage.controller.js';
import { StorageService } from './storage.service.js';
import { ConfigModule } from '@nestjs/config';
import { STORAGE_PROVIDER } from './storage.constants.js';
import { SupabaseStorageProvider } from './providers/supabase-storage.provider.js';

@Module({
  imports: [ConfigModule],
  controllers: [StorageController],
  providers: [
    {
      provide: STORAGE_PROVIDER, // hubungin token dengan provider supabase
      useClass: SupabaseStorageProvider,
    },
    StorageService,
  ],
  exports: [StorageService],
})
export class StorageModule {}
