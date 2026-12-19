import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { validateImageFile } from './image-file.validator.js';

const pngSignature = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/pZ8AAAAASUVORK5CYII=',
  'base64',
);
const makeFile = (
  buffer: Buffer,
  mimetype = 'image/png',
  originalname = 'image.png',
) => ({ buffer, mimetype, originalname }) as Express.Multer.File;

describe('validateImageFile', () => {
  it('accepts a PNG with a matching signature, MIME type, and extension', async () => {
    await expect(
      validateImageFile(makeFile(pngSignature)),
    ).resolves.toBeUndefined();
  });

  it('rejects a missing or empty file', async () => {
    await expect(validateImageFile(undefined as never)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(validateImageFile(makeFile(Buffer.alloc(0)))).rejects.toThrow(
      'File is required or empty',
    );
  });

  it('rejects unsupported or unrecognized file contents', async () => {
    await expect(
      validateImageFile(makeFile(Buffer.from('not an image'))),
    ).rejects.toThrow('Unsupported or invalid image file');
  });

  it('rejects a MIME type that differs from the detected signature', async () => {
    await expect(
      validateImageFile(makeFile(pngSignature, 'image/jpeg')),
    ).rejects.toThrow('File MIME type does not match its actual content');
  });

  it('rejects an extension that differs from the detected signature', async () => {
    await expect(
      validateImageFile(makeFile(pngSignature, 'image/png', 'image.jpg')),
    ).rejects.toThrow('File extension does not match its actual content');
  });

  it.each(['jpg', 'jpeg'])(
    'accepts the .%s JPEG extension',
    async (extension) => {
      const jpeg = Buffer.from([255, 216, 255, 224, 0, 16, 74, 70, 73, 70, 0]);

      await expect(
        validateImageFile(makeFile(jpeg, 'image/jpeg', `image.${extension}`)),
      ).resolves.toBeUndefined();
    },
  );

  it('accepts a WebP signature with its matching MIME type and extension', async () => {
    const webp = Buffer.from('RIFF0000WEBP');

    await expect(
      validateImageFile(makeFile(webp, 'image/webp', 'image.webp')),
    ).resolves.toBeUndefined();
  });
});
