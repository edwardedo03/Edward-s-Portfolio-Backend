// ini storage provider untuk supabase
// provider secara general ada di file storage.interface.ts

import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config'; // buat baca env
import { createClient, SupabaseClient } from '@supabase/supabase-js'; // createClient untuk buat koneksi client supabase, SupabaseClient = tipe TypeScript untuk instance supabase
import { StorageProvider } from '../storage.interface.js'; // ambil interface yang sudah di buat.

@Injectable()
export class SupabaseStorageProvider implements StorageProvider {
  // implements wajibin class ini ngikutin kontrak interface

  // ini kayak buat variabel
  private readonly supabase: SupabaseClient; // buat instance untuk bisa pake supabase
  private readonly bucket: string; // buat simpen nama bucket di supabase

  constructor(private readonly configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL'); // ambil supabase url dari env dan lempar error kalo ga ketemu, dan tetapkan hasil yang di harapin string

    const supabaseSecretKey = this.configService.getOrThrow<string>(
      'SUPABASE_SECRET_KEY',
    );

    this.bucket = this.configService.getOrThrow<string>(
      'SUPABASE_STORAGE_BUCKET',
    );

    this.supabase = createClient(supabaseUrl, supabaseSecretKey, {
      // buat client supabase dari 2 informasi tersebut
      auth: {
        autoRefreshToken: false, // ga pake refresh token
        persistSession: false, // ga simpen session
        detectSessionInUrl: false, // ga baca session url
      },
    });
  }

  async upload(
    file: Buffer,
    key: string,
    contentType: string,
  ): Promise<{ key: string; publicUrl: string }> {
    // fungsi yg sama kayak di interface
    const { data, error } = await this.supabase.storage // akses layanan storage
      .from(this.bucket) // milih bucket tujuan
      .upload(key, file, {
        // upload file binary ke bucket dengan key yg udah di tentuin
        contentType, // ngasih tau supabase jenis content
        upsert: false, // ga nimpa gambar yang udah ada
        cacheControl: '3600', // cache maksimal 1 jam
      });

    if (error) {
      throw new InternalServerErrorException(
        // kalo error lempar ke http excepton 500
        `Failed to upload file: ${error.message}`,
      );
    }

    return {
      key: data.path, // balikin hasil lokasi file di bucket
      publicUrl: this.getPublicUrl(data.path), // url publik dari lokasi tersebut
    };
  }

  // penjelasannya bisa liat di upload, mirip mirip
  async delete(key: string): Promise<void> {
    const { error } = await this.supabase.storage
      .from(this.bucket)
      .remove([key]);

    if (error) {
      throw new InternalServerErrorException(
        `Failed to delete file: ${error.message}`,
      );
    }
  }

  getPublicUrl(key: string): string {
    const { data } = this.supabase.storage.from(this.bucket).getPublicUrl(key); // dapetin url dari bucket dan object key

    return data.publicUrl; // balikin url publik
  }
}
