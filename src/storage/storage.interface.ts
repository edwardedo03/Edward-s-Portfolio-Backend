export interface StorageProvider {
  // interface nentuin apa yang harus tersedia
  // definisiin struktur atau kontrak
  upload( // fungsi upload
    file: Buffer, // buffer: data mentah binary
    key: string, // nama dan lokasi bucket storage (di storage (misal supabase))
    contentType: string, // Multipurpose Internet Mail Extensions (MIME), label standar dua bagian untuk mengidentifikasi format file misal image/jpeg agar browser, server, dan aplikasi tahu cara memprosesnya
  ): Promise<{
    // memberikan promise ketika selesai (hasil setelah upload)
    key: string; // lokasi file di storage
    publicUrl: string; // url untuk akses gambar
  }>;

  delete(key: string): Promise<void>; // fungsi delete, promise void karena ga perlu kembaliin apa apa lagi

  getPublicUrl(key: string): string; // fungsi hasilin url dari key
}
