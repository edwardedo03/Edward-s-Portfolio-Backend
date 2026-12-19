import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import type { Express } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { StorageService } from './storage.service.js';
import { validateImageFile } from '../common/validators/image-file.validator.js';

@Controller('storage')
@UseGuards(JwtAuthGuard) // tingkat class, berarti semua endpoint dalam class terlindungi
export class StorageController {
  constructor(private readonly storageService: StorageService) {}

  @Post('upload')
  @UseInterceptors(
    // untuk nerima file dengan field file aja
    FileInterceptor('file', {
      limits: {
        fileSize: 5 * 1024 * 1024, // batasnya 5 MiB aja
      },
    }),
  )
  async upload(@UploadedFile() file: Express.Multer.File) {
    // untuk kirim gambar gabisa pake json, harus pake format request multipart/form-data
    // multer adalah middleware yg bantu nestjs menangani multipart/form-data
    // if (!file) {
    //   // kalo file ga ada isinya, return error 400
    //   throw new BadRequestException('File is required');
    // }

    // const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp']; // MIME yang di izinkan. (MIME = format image/<subtipe>, yang memberi tahu browser, server, atau aplikasi cara mengenali dan merender)

    // if (!allowedMimeTypes.includes(file.mimetype)) {
    //   // kalo ga sesuai MIME ga di terima
    //   throw new BadRequestException('Unsupported image format');
    // }

    await validateImageFile(file); // pengganti validator lama yang di command, disini deteksi file-type aslinya juga

    const extension = extname(file.originalname).toLowerCase(); // ambil ekstensi nama file dan di ubah jadi huruf kecil (Edo.PNG → .png)
    const key = `uploads/${randomUUID()}${extension}`; // buat object key unik (contoh: uploads/550e8400-e29b-41d4-a716-446655440000.png)

    return this.storageService.upload(file.buffer, key, file.mimetype); // nyerahin proses ke storage service dengan ngirimin buffer (file biner), key dan tipe contentnya (png atau yg lain)
  }
}
