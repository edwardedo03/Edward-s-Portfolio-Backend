import { Inject, Injectable } from '@nestjs/common';
import { STORAGE_PROVIDER } from './storage.constants.js';
import type { StorageProvider } from './storage.interface.js';

@Injectable()
export class StorageService {
  constructor(
    @Inject(STORAGE_PROVIDER)
    private readonly storageProvider: StorageProvider,
  ) {}

  upload(file: Buffer, key: string, contentType: string) {
    return this.storageProvider.upload(file, key, contentType);
  }

  delete(key: string) {
    return this.storageProvider.delete(key);
  }

  getPublicUrl(key: string) {
    return this.storageProvider.getPublicUrl(key);
  }
}
