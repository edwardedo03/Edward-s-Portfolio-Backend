import { BadRequestException } from '@nestjs/common';
import { fileTypeFromBuffer } from 'file-type'; // import file-type

const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp']; // MIME yang diperbolehkan

const allowedExtensions: Record<string, string[]> = {
  // ekstension yang di perbolehkan
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
};

export async function validateImageFile( // fungsi validatornya
  file: Express.Multer.File,
): Promise<void> {
  if (!file || !file.buffer || file.buffer.length === 0) {
    // kalo file ga ada, throw error
    throw new BadRequestException('File is required or empty');
  }

  // Deteksi tipe file berdasarkan isi buffer, bukan MIME dari client.
  const detectedType = await fileTypeFromBuffer(file.buffer);

  if (!detectedType || !allowedMimeTypes.includes(detectedType.mime)) {
    // kalo ga ke detected, throw error
    throw new BadRequestException('Unsupported or invalid image file');
  }

  // Pastikan MIME yang dikirim client sesuai dengan isi file sebenarnya.
  if (file.mimetype !== detectedType.mime) {
    throw new BadRequestException(
      'File MIME type does not match its actual content',
    );
  }

  // Pastikan ekstensi nama file juga sesuai dengan isi file.
  const originalExtension = file.originalname.split('.').pop()?.toLowerCase(); // ambil ekstension di file yang di kirim

  const validExtensions = allowedExtensions[detectedType.mime]; // ambil ekstension yang udah ke detect

  if (!originalExtension || !validExtensions.includes(originalExtension)) {
    // kalo ga ada ekstension atau ekstension yg ke detect ga sama dengan yang di nama file, maka throw error
    throw new BadRequestException(
      'File extension does not match its actual content',
    );
  }
}
