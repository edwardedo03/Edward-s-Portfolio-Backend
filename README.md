# Portfolio Backend — Catatan Belajar NestJS

> Dokumentasi ini menggabungkan panduan belajar NestJS dengan catatan deployment production. Detail kode merujuk pada repository; detail operasi VPS merangkum proses deployment yang dicatat pemilik project. Secret dan IP server tidak dicantumkan.

## Daftar Isi

- [A. Ringkasan Project](#a-ringkasan-project)
- [B. Mengenal NestJS](#b-mengenal-nestjs)
- [C. Arsitektur Inti NestJS](#c-arsitektur-inti-nestjs)
- [D. Siklus Request dan Response](#d-siklus-request-dan-response)
- [E. Dasar REST API](#e-dasar-rest-api)
- [F. DTO dan Validasi](#f-dto-dan-validasi)
- [G. Prisma ORM dan PostgreSQL](#g-prisma-orm-dan-postgresql)
- [H. Authentication dan JWT](#h-authentication-dan-jwt)
- [I. Endpoint Protected dan Public](#i-endpoint-protected-dan-public)
- [J. Dokumentasi API dengan Swagger](#j-dokumentasi-api-dengan-swagger)
- [K. Environment Variables dan Konfigurasi](#k-environment-variables-dan-konfigurasi)
- [L. Database Seeding](#l-database-seeding)
- [M. Error Handling dan HTTP Exceptions](#m-error-handling-dan-http-exceptions)
- [N. Konsep TypeScript dalam Project](#n-konsep-typescript-dalam-project)
- [O. Referensi Endpoint](#o-referensi-endpoint)
- [P. Menjalankan Backend](#p-menjalankan-backend)
- [Q. Arsitektur Saat Ini dan Rencana](#q-arsitektur-saat-ini-dan-rencana)
- [R. File Upload, Storage Provider, dan Dependency Injection](#r-file-upload-storage-provider-dan-dependency-injection)
- [S. Integrasi Project Images dengan Supabase Storage](#s-integrasi-project-images-dengan-supabase-storage)
- [T. Integrasi Certificate Images dengan Supabase Storage](#t-integrasi-certificate-images-dengan-supabase-storage)
- [U. Production Deployment — Ubuntu VPS, Docker, Nginx, dan HTTPS](#u-production-deployment--ubuntu-vps-docker-nginx-dan-https)
- [V. Maintenance dan Troubleshooting](#v-maintenance-dan-troubleshooting)
- [W. Dependency Security](#w-dependency-security)

## A. Ringkasan Project

Backend ini menyediakan REST API untuk data portfolio pribadi. Resource CRUD-nya meliputi data personal, proyek, gambar proyek, sertifikat, dan gambar sertifikat. Ada pula endpoint login admin berbasis JWT. PostgreSQL menyimpan data, Prisma menjadi lapisan akses database, dan NestJS mengatur HTTP API serta modul-modul fiturnya.

Teknologi yang ditemukan di `portfolio-backend/package.json`:

- **NestJS 12** untuk aplikasi HTTP dan dependency injection.
- **TypeScript 6** dengan mode ESM (`"type": "module"`). Karena itu, import lokal di source menggunakan ekstensi `.js`.
- **Prisma ORM 7** dengan PostgreSQL driver adapter `@prisma/adapter-pg`.
- **class-validator** dan **class-transformer** untuk validasi serta transformasi DTO.
- **Passport, Passport-JWT, dan `@nestjs/jwt`** untuk autentikasi token.
- **argon2** untuk memverifikasi hash password.
- **Swagger** untuk dokumentasi endpoint.
- **Multer** melalui `@nestjs/platform-express` untuk memproses upload `multipart/form-data`; provider storage mengirim file ke Supabase Storage.

### Arsitektur komunikasi

Frontend Next.js berjalan di Vercel. Route Handler/proxy Next.js meneruskan request data ke REST API NestJS di VPS; Flutter Admin juga menggunakan REST API tersebut melalui HTTPS. NestJS mengelola PostgreSQL melalui Prisma dan menyimpan file ke Supabase Storage.

```mermaid
flowchart LR
  Next[Next.js di Vercel] -->|Route Handler / proxy, HTTPS| Nginx[Nginx + Let's Encrypt di VPS]
  Flutter[Flutter Admin] -->|HTTPS REST API| Nginx
  Nginx -->|localhost:3000| Nest[NestJS di Docker]
  Nest -->|Prisma 7 + PostgreSQL adapter| PG[(PostgreSQL di Docker)]
  Nest -->|Supabase SDK| Supabase[(Supabase Storage)]
```

Vercel menangani delivery frontend dan Route Handler; VPS menyediakan kontrol atas runtime API serta database. PostgreSQL berada pada Docker network dan tidak dipublikasikan ke internet. Nginx menjadi reverse proxy TLS dan meneruskan request ke port localhost NestJS. Supabase Storage memisahkan object file dari record metadata relasional. Resource portfolio dapat dibaca publik; operasi tulis CRUD memerlukan token admin.

## B. Mengenal NestJS

### Apa itu NestJS?

NestJS adalah framework server-side untuk Node.js. Framework ini menyediakan struktur aplikasi berbasis module, decorator untuk menyatakan peran class dan method, dependency injection, serta integrasi untuk hal umum seperti validasi, guard, database, dan dokumentasi API.

### Hubungan dengan Node.js dan TypeScript

Node.js menjalankan JavaScript di luar browser. TypeScript menambahkan tipe statis dan fitur bahasa yang dikompilasi atau ditransformasikan agar dapat dijalankan oleh Node.js. NestJS berjalan di atas Node.js dan menggunakan TypeScript sebagai bahasa utama project ini.

### Mengapa NestJS digunakan?

Ketika fitur bertambah, memisahkan HTTP handling, aturan bisnis, dan akses database membuat kode lebih mudah dirawat. NestJS memberi tempat yang jelas untuk tiap bagian:

- Controller menangani route HTTP.
- Service mengerjakan alur bisnis dan berkomunikasi dengan Prisma.
- Module mendaftarkan komponen dan batas fitur.

### NestJS dan Express

Express adalah framework HTTP minimal: developer biasanya menyusun sendiri pola folder, dependency wiring, dan middleware. NestJS secara default menggunakan adapter HTTP (di project ini `@nestjs/platform-express`), tetapi menambahkan struktur, dependency injection, decorator, dan pola arsitektur di atasnya. Express dapat menjadi lapisan HTTP yang dipakai NestJS.

## C. Arsitektur Inti NestJS

### 1. Controller

Controller menerima HTTP request, memilih handler berdasarkan method dan path, mengambil input request, lalu meneruskan pekerjaan ke service. Controller sebaiknya tidak mengandung query database atau aturan domain yang panjang agar HTTP layer tetap mudah dibaca.

`@Controller('projects')` menetapkan prefix route untuk class. Method decorator menggabungkan prefix tersebut dengan route method:

- `@Get()` membaca koleksi; `@Get(':id')` membaca satu resource.
- `@Post()` membuat resource.
- `@Patch(':id')` mengubah sebagian resource.
- `@Delete(':id')` menghapus resource.

`@Body()` mengambil JSON body dan memasukkannya ke DTO. `@Param('id')` mengambil segmen `:id`. `@Query()` mengambil query string seperti `?page=2`; konsep ini tersedia di NestJS, tetapi belum digunakan oleh endpoint repository.

Contoh dari `ProjectsController` (diringkas):

```ts
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get(':id')
  selectOne(@Param('id') id: string) {
    return this.projectsService.selectOne(id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateProjectDto) {
    return this.projectsService.update(id, dto);
  }
}
```

GET meneruskan ID ke service tanpa membawa aturan database di controller. PATCH dilindungi guard, dan body divalidasi sebagai `UpdateProjectDto` oleh global `ValidationPipe` sebelum handler dijalankan.

### 2. Service

Service menjadi tempat operasi aplikasi: mengubah data request menjadi input Prisma, mencari resource, menangani kondisi seperti data tidak ditemukan, dan menyiapkan hasil untuk dikirim kembali. Service memperoleh `PrismaService` melalui constructor injection. NestJS menyediakan provider saat menyusun module sehingga service tidak membuat koneksi database sendiri.

Contoh pola dalam `ProjectsService`:

```ts
async selectOne(id: string) {
  const project = await this.prisma.project.findUnique({
    where: { id: parseBigIntId(id) },
    include: { images: true },
  });
  if (!project) throw new NotFoundException(`Project with ID ${id} not found`);
  return serializeProject(project);
}
```

`async` membuat method mengembalikan `Promise`. `await` menunggu query Prisma selesai. Query memuat relasi gambar (`include`), lalu service mengubah hasilnya agar `BigInt` aman dikirim sebagai JSON.

### 3. Module

Module mengelompokkan komponen berdasarkan fitur atau tanggung jawab. `@Module()` memberi NestJS metadata untuk menyusun graph dependency aplikasi.

- `imports`: module lain yang provider-nya dibutuhkan.
- `controllers`: class yang mendaftarkan endpoint HTTP.
- `providers`: service, guard, strategy, atau dependency lain yang dibuat oleh NestJS.
- `exports`: provider yang boleh digunakan module lain.

`ProjectsModule` mendaftarkan `ProjectsController` dan `ProjectsService`, lalu mengimpor `PrismaModule`. `PrismaModule` mendaftarkan dan mengekspor `PrismaService`. `AuthModule` mengimpor Prisma, Passport, dan Jwt module serta menyediakan AuthService, JwtStrategy, dan JwtAuthGuard. `AppModule` menggabungkan module fitur.

```mermaid
flowchart TB
  App[AppModule]
  App --> Projects[ProjectsModule]
  App --> Images[ProjectImagesModule]
  App --> Personal[PersonalDataModule]
  App --> Certificates[CertificatesModule]
  App --> CertImages[CertificateImagesModule]
  App --> Auth[AuthModule]
  Projects --> PC[ProjectsController]
  Projects --> PS[ProjectsService]
  Images --> IC[ProjectImagesController]
  Images --> IS[ProjectImagesService]
  Auth --> AC[AuthController]
  Auth --> AS[AuthService]
  Auth --> Strategy[JwtStrategy]
  Projects --> DB[PrismaModule]
  Images --> DB
  Personal --> DB
  Certificates --> DB
  CertImages --> DB
  Auth --> DB
  DB --> PrismaService[PrismaService]
```

Resource image memiliki module dan service tersendiri, tetapi foreign key-nya merujuk ke model proyek atau sertifikat.

## D. Siklus Request dan Response

```mermaid
sequenceDiagram
  participant C as Client
  participant G as JwtAuthGuard (route terlindungi)
  participant V as ValidationPipe
  participant CT as Controller
  participant S as Service
  participant P as Prisma Client
  participant DB as PostgreSQL
  C->>G: HTTP request + token bila diperlukan
  G-->>C: 401 jika token tidak valid/expired
  G->>V: request lolos guard
  V-->>C: 400 jika DTO tidak valid
  V->>CT: DTO tertransformasi
  CT->>S: panggil method service
  S->>P: operasi Prisma
  P->>DB: query melalui adapter PostgreSQL
  DB-->>P: hasil query
  P-->>S: hasil bertipe Prisma
  S-->>CT: hasil serialisasi atau exception
  CT-->>C: HTTP response JSON
```

NestJS menjalankan guard sebelum pipe dan handler. Route publik melewati tahap autentikasi. Exception seperti `NotFoundException` dipetakan oleh exception layer bawaan menjadi response HTTP yang sesuai.

### Contoh GET `/api/projects`

1. Client mengirim `GET /api/projects`.
2. Controller memanggil `ProjectsService.selectAll()`.
3. Service memakai Prisma `findMany`, memuat relasi gambar, dan mengurutkan data berdasarkan `createdAt` menurun.
4. Service mengubah ID `BigInt` dan `sort` `Decimal` menjadi string, lalu mengembalikan array JSON.

### Contoh POST `/api/projects`

1. Client mengirim JSON dan header `Authorization: Bearer <token>`.
2. `JwtAuthGuard` memvalidasi token. Tanpa token valid, operasi tidak diteruskan.
3. `ValidationPipe` memvalidasi body sebagai `CreateProjectDto`; field asing ditolak.
4. Controller memanggil `ProjectsService.create(dto)`.
5. Service memetakan DTO ke `prisma.project.create()` dan mengembalikan proyek beserta gambar terkait.

## E. Dasar REST API

API adalah kontrak agar program dapat meminta layanan/data program lain. REST API memakai HTTP dan URL resource. Prefix global backend ini adalah `/api`.

| Method   | Tujuan umum                        | Penggunaan dalam project                                          |
| -------- | ---------------------------------- | ----------------------------------------------------------------- |
| `GET`    | Membaca data                       | Daftar/detail resource; public                                    |
| `POST`   | Membuat data atau menjalankan aksi | Membuat resource dan login; operasi CRUD dilindungi, login public |
| `PATCH`  | Mengubah sebagian data             | Update resource melalui `:id`; protected                          |
| `PUT`    | Mengganti keseluruhan resource     | Tidak ada route `PUT` saat ini                                    |
| `DELETE` | Menghapus resource                 | Delete dengan `:id`; protected                                    |

Endpoint adalah kombinasi method dan path, misalnya `GET /api/projects`. `:id` adalah route parameter. Controller menerimanya sebagai string; `parseBigIntId()` memastikan angka positif dalam rentang PostgreSQL `BIGINT` sebelum dipakai Prisma.

Request body umumnya JSON untuk `POST`/`PATCH`. Header menyampaikan metadata; `Authorization: Bearer <token>` membawa access token. Response juga memakai JSON agar client dapat membaca data/error.

Status code penting:

- `200 OK`: GET, PATCH, dan DELETE yang berhasil.
- `201 Created`: default NestJS untuk POST yang berhasil, termasuk login.
- `400 Bad Request`: DTO tidak valid, ID tidak valid, atau body PATCH kosong.
- `401 Unauthorized`: kredensial login salah, token hilang, invalid, atau expired.
- `403 Forbidden`: identitas valid tidak memiliki izin; role/permission khusus belum diterapkan.
- `404 Not Found`: record yang dicari tidak ditemukan.
- `500 Internal Server Error`: error tak terduga pada aplikasi atau database.

## F. DTO dan Validasi

DTO (Data Transfer Object) mendefinisikan bentuk data yang diterima/dikirim antar-lapisan. Di sini DTO dipakai untuk request body, bukan model database. Prisma schema tetap menjadi definisi persistence dan Prisma Client menghasilkan tipe database.

Controller proyek menggunakan `CreateProjectDto` untuk POST dan `UpdateProjectDto` untuk PATCH. Create DTO menetapkan nama wajib, tanggal kalender `YYYY-MM-DD`, serta URL repository bila dikirim. Update memakai `PartialType(CreateProjectDto)`, yang menjadikan semua properti opsional untuk pola PATCH. Kelima resource CRUD memiliki pasangan Create/Update DTO; login memakai `LoginDto`.

Global `ValidationPipe` di `main.ts` disetel dengan:

- `whitelist: true`: hanya properti dengan decorator validasi yang diizinkan.
- `forbidNonWhitelisted: true`: properti asing menghasilkan error, alih-alih hanya dibuang.
- `transform: true`: plain JSON diubah menjadi instance DTO.

Decorator yang benar-benar ditemukan:

- `@IsString()`, `@IsInt()`, `@IsNumber()`, `@IsEmail()`, `@IsUrl()`, `@IsDateString()` memeriksa tipe/format.
- `@IsOptional()` membuat field boleh tidak dikirim. Pada class-validator, `null` juga melewati decorator validasi lain di field itu.
- `@IsNotEmpty()` dan `@Matches(/\S/)` memastikan teks tertentu tidak kosong/whitespace saja.
- `@Min(0)` dan `@Max(150)` membatasi `age`.
- `@Matches(/^[1-9]\d*$/)` memeriksa format string ID relasi positif.
- Field tanggal PostgreSQL DATE harus `YYYY-MM-DD`, lalu `@IsDateString({ strict: true })` memastikan tanggal kalendernya valid.

`class-transformer` dipakai oleh ValidationPipe untuk transformasi instance. Tidak ditemukan decorator `@Type()` atau `@Transform()` pada DTO. JSON number harus dikirim sebagai angka; `transform: true` tidak berarti semua string numerik otomatis dikonversi.

Validasi request terjadi sebelum query database, sedangkan constraint Prisma/PostgreSQL tetap melindungi persistence. Contohnya, DTO ID relasi memeriksa format, lalu service memeriksa bahwa proyek/sertifikat yang direferensikan benar-benar ada.

## G. Prisma ORM dan PostgreSQL

ORM menjembatani model aplikasi dan tabel relasional. Prisma menghasilkan Prisma Client bertipe dari schema sehingga service memakai method TypeScript, bukan menyusun SQL mentah.

### Schema, config, migration

- `prisma/schema.prisma` mendefinisikan model, kolom, tipe, default, relasi, dan nama tabel.
- `prisma7.config.ts` memberi lokasi schema/migration, command seed, dan URL datasource dari `DATABASE_URL`. Walaupun nama file bukan nama default `prisma.config.ts`, Prisma CLI project ini otomatis mendeteksinya, termasuk saat Docker build; command normal tidak perlu `--config`.
- `prisma/migrations` menyimpan perubahan database berurutan dalam SQL. `migrate dev` untuk development; `migrate deploy` menerapkan migration yang sudah ada saat deploy.
- Prisma ORM dan Prisma CLI dikunci pada 7.10.1 melalui lockfile; adapter PostgreSQL adalah `@prisma/adapter-pg`. Generator `prisma-client` mengeluarkan Prisma Client bertipe di `src/generated/prisma`, yang diabaikan Git dan dibuat dengan `npx prisma generate`.

Command yang sering dipakai:

| Command | Fungsi dan kapan dipakai |
| --- | --- |
| `npx prisma generate` | Menghasilkan ulang Prisma Client dari schema. Dipakai setelah schema/client berubah dan dalam Docker build; tidak mengubah database. |
| `npx prisma migrate dev` | Development: membandingkan schema, membuat migration bila perlu, lalu menerapkannya ke database development. Tinjau SQL/migration yang dihasilkan dan commit migration. |
| `npx prisma migrate deploy` | Development deployment dan production: menerapkan migration yang sudah tersimpan di `prisma/migrations`; tidak membuat migration baru. Image `migrate` menjalankan command ini. |
| `npx prisma db seed` | Menjalankan command `migrations.seed` pada config, yaitu `tsx prisma/seed.ts`; bukan migration schema. Di production jalankan eksplisit melalui service `migrate`. |

`migrate dev` ditujukan untuk siklus pengembangan. Production memakai `migrate deploy` agar hanya migration yang sudah ditinjau dan masuk repository diterapkan.

### PrismaService dan PrismaModule

`PrismaService` mewarisi `PrismaClient`, membuat adapter `PrismaPg` dari `DATABASE_URL`, menghubungkan client di `onModuleInit()`, dan menutupnya di `onModuleDestroy()`. `PrismaModule` mendaftarkan dan mengekspor service tersebut.

### Operasi Prisma yang digunakan

- `create({ data })`: membuat record.
- `findMany({ orderBy, include })`: membaca koleksi, urutan, dan relasi.
- `findUnique({ where })`: mencari record menurut primary key/unique field.
- `update({ where, data })`: mengubah field yang dikirim. `undefined` berarti tidak mengubah; `null` dapat mengosongkan kolom nullable.
- `delete({ where })`: menghapus record.

`where` menentukan record yang dicari/diubah. `data` berisi field tulis. `include` memuat relasi gambar. `select` memilih field tertentu; `JwtStrategy` hanya mengambil ID dan email Admin.

### Model dan relasi

| Model              | Ringkasan                                                                                                                          |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `personalData`     | Data profil; `id` BigInt, `age` Int, beberapa field wajib dan lainnya nullable. Default `shortName` Prisma saat ini string `"32"`. |
| `Project`          | Data proyek; nama, kategori, deskripsi, URL dan dua tanggal nullable. Tanggal `@db.Date`.                                          |
| `ProjectImage`     | Gambar proyek; `idProject` nullable dan `sort` Decimal nullable. Relasi cascade saat proyek dihapus.                               |
| `Certificate`      | Metadata sertifikat; field konten nullable, tanggal `@db.Date`, relasi ke gambar.                                                  |
| `CertificateImage` | Gambar sertifikat; foreign key nullable, URL/nama nullable, `sort` Decimal nullable, relasi cascade.                               |
| `Admin`            | Email unik, hash password, timestamp; tabel dipetakan ke `admins`.                                                                 |

```mermaid
erDiagram
  Project ||--o{ ProjectImage : has
  Certificate ||--o{ CertificateImage : has
  personalData {
    BigInt id PK
    String fullName
    Int age
  }
  Project {
    BigInt id PK
    String projectName
    Date startDate
    Date finishedDate
  }
  ProjectImage {
    BigInt id PK
    BigInt idProject FK
    Decimal sort
  }
  Certificate {
    BigInt id PK
    String certificateName
    Date dateObtained
  }
  CertificateImage {
    BigInt id PK
    BigInt idCertificate FK
    Decimal sort
  }
  Admin {
    BigInt id PK
    String email UK
    String passwordHash
  }
```

### BigInt, Decimal, dan JSON

PostgreSQL `BIGINT` dipetakan ke JavaScript `bigint`, sementara JSON.stringify tidak mendukung `bigint` langsung. Karena itu service mengubah ID menjadi string sebelum response. Foreign key gambar juga diserialisasi sebagai string. Prisma `Decimal` pada `sort` juga diubah menjadi string agar tidak bergantung pada presisi floating-point.

`serializeProject()` dan `serializeCertificate()` memetakan relasi hasil Prisma menjadi properti response `images`, sekaligus menserialisasi ID dan urutan gambar.

## H. Authentication dan JWT

### Authentication, authorization, token

Authentication menjawab “siapa kamu?”; admin membuktikan identitas dengan email dan password. Authorization menjawab “apa yang boleh kamu lakukan?”; saat ini operasi tulis membutuhkan identitas valid, tetapi role/permission berbeda belum dimodelkan.

Token adalah kredensial yang client kirim pada request berikutnya agar tidak perlu mengirim password terus-menerus. JWT adalah format token yang terdiri dari:

1. **Header**: metadata dan algoritma tanda tangan.
2. **Payload**: klaim seperti `sub` dan `email`.
3. **Signature**: tanda tangan untuk memverifikasi bahwa token dibuat pihak dengan secret yang benar.

JWT yang dipakai di sini ditandatangani, bukan otomatis dienkripsi. Payload dapat dibaca siapa pun yang memperoleh token, jadi jangan masukkan password/secret. JWT bukan password. `JWT_SECRET` dipakai untuk menandatangani dan memverifikasi signature; simpan sebagai secret environment, jangan di Git.

### Login dan Argon2

`POST /api/auth/login` menerima `LoginDto` berisi email dan password. `AuthService.login()` mencari admin, kemudian memanggil `argon2.verify(admin.passwordHash, password)`. Jika admin tidak ditemukan atau password tidak cocok, keduanya menghasilkan `401 Unauthorized` dengan pesan yang sama agar response tidak membocorkan status suatu email.

Hashing bersifat satu arah; password mentah tidak dipulihkan dari hash. Encryption dapat dibalik oleh pihak yang memiliki key. Seed menyimpan hasil `argon2.hash(password)`, bukan password mentah.

Jika login berhasil, AuthService menandatangani payload `{ sub: admin.id.toString(), email: admin.email }` dengan `JwtService`, lalu mengembalikan `accessToken`, `tokenType: "Bearer"`, dan `expiresIn: "15m"`. Waktu berlaku token aktual berasal dari `JWT_EXPIRES_IN`; teks response `expiresIn` saat ini tetap `15m`, sehingga nilainya dapat berbeda jika environment memakai konfigurasi lain.

```mermaid
sequenceDiagram
  participant U as Admin client
  participant C as AuthController
  participant S as AuthService
  participant DB as PostgreSQL via Prisma
  participant A as Argon2
  participant J as JwtService
  U->>C: POST /api/auth/login { email, password }
  C->>S: login(email, password)
  S->>DB: cari Admin menurut email
  DB-->>S: record Admin atau tidak ada
  alt admin tidak ditemukan
    S-->>U: 401 Invalid email or password
  else admin ditemukan
    S->>A: verify(passwordHash, password)
    alt password tidak cocok
      S-->>U: 401 Invalid email or password
    else password cocok
      S->>J: sign({ sub, email })
      J-->>S: access token
      S-->>U: accessToken + tokenType + expiresIn
    end
  end
```

### Validasi access token

Client mengirim `Authorization: Bearer <token>`. `JwtAuthGuard` menghubungkan NestJS dengan Passport strategy `jwt`. `JwtStrategy` memakai `passport-jwt` untuk mengambil bearer token, memverifikasi signature dengan `JWT_SECRET`, dan menolak token expired (`ignoreExpiration: false`).

Setelah token lolos, Passport memanggil `validate(payload)`. Strategy mencari admin berdasarkan `sub`, hanya memilih ID dan email. Bila admin tidak ada, ia melempar `UnauthorizedException`. Jika valid, hasil `validate()` menjadi `request.user`.

```mermaid
sequenceDiagram
  participant C as Client
  participant G as JwtAuthGuard
  participant P as Passport-JWT Strategy
  participant J as JWT verifier
  participant DB as Prisma / PostgreSQL
  participant H as Protected handler
  C->>G: request + Authorization: Bearer token
  G->>P: jalankan strategy jwt
  P->>J: verifikasi signature dan expiry
  J-->>P: payload { sub, email } atau error
  P->>DB: JwtStrategy.validate() cari Admin
  alt token invalid/expired atau admin tidak ada
    P-->>C: 401 Unauthorized
  else valid
    P-->>H: request.user berisi id dan email
    H-->>C: response handler
  end
```

Session authentication umumnya menyimpan state login di server dan client membawa session ID. JWT membawa payload bertanda tangan, tetapi project tetap melakukan lookup Admin dalam `validate()`. Refresh token belum diimplementasikan. Saat access token expired, client perlu login lagi.

## I. Endpoint Protected dan Public

`@UseGuards(JwtAuthGuard)` dipasang per method pada operasi tulis CRUD. Karena guard berada di level method, handler GET dalam controller yang sama tidak ikut dilindungi. Guard di level class akan melindungi semua method controller.

- **Protected**: `POST`, `PATCH`, dan `DELETE` pada personal-data, projects, project-images, certificates, certificate-images.
- **Public**: login, seluruh GET, root welcome, health check.
- Tidak ada role/permission check. Admin dengan token valid memiliki akses yang sama ke seluruh operasi protected.

## J. Dokumentasi API dengan Swagger

Swagger UI menampilkan kontrak API dari OpenAPI agar developer dapat membaca route dan mencoba request. `main.ts` membuat dokumen “Edward's Portfolio API” versi `1.0`, lalu menjalankan `SwaggerModule.setup('api/docs', ...)`. Path UI yang dikonfigurasi adalah `/api/docs`.

CRUD controller memakai `@ApiTags`, `@ApiOperation`, dan `@ApiResponse`. AuthController belum memiliki anotasi operasi/respons sendiri. `DocumentBuilder` belum mendaftarkan bearer scheme dengan `.addBearerAuth()` dan route protected belum memakai `@ApiBearerAuth()`. Guard tetap berjalan saat runtime, tetapi Swagger UI belum menyediakan Authorize button yang terhubung ke token.

## K. Environment Variables dan Konfigurasi

Environment variable memisahkan konfigurasi per environment dari source code. `ConfigModule.forRoot({ isGlobal: true })` menginisialisasi `@nestjs/config`; `ConfigService` membaca `DATABASE_URL` di PrismaService dan `JWT_SECRET`/`JWT_EXPIRES_IN` di AuthModule/JwtStrategy. `getOrThrow()` membuat aplikasi gagal startup jika variabel JWT wajib tidak tersedia.

Nama variable yang dipakai source/config (nilainya sengaja tidak ditampilkan):

| Nama | Fungsi | Lingkungan | Rahasia? |
| --- | --- | --- | --- |
| `POSTGRES_USER` | User database yang dibuat image PostgreSQL. | Dev dan production | Ya, sebagai bagian credential |
| `POSTGRES_PASSWORD` | Password user PostgreSQL. | Dev dan production | Ya |
| `POSTGRES_DB` | Nama database pada container. | Dev dan production | Tidak |
| `POSTGRES_PORT` | Port host untuk database development; Compose lokal default `5433`. | Development | Tidak |
| `DATABASE_URL` | URL koneksi Prisma; production memakai nama service database dan port internal `5432`. | Dev dan production | Ya, memuat credential |
| `NODE_ENV` | Memilih perilaku runtime; `production` menonaktifkan Swagger pada `main.ts`. | Dev dan production | Tidak |
| `PORT` | Port HTTP NestJS; default `3000`. | Dev dan production | Tidak |
| `CORS_ORIGINS` | Daftar origin frontend yang dipisahkan koma. | Dev dan production | Tidak |
| `JWT_SECRET` | Signing/verifying JWT. | Dev dan production | Ya |
| `JWT_EXPIRES_IN` | Masa berlaku JWT. | Dev dan production | Tidak (tetap konfigurasi sensitif operasional) |
| `EMAIL_ADMIN` | Email untuk seed Admin. | Dev dan production seed | Ya sebagai identitas akun |
| `PASSWORD_ADMIN` | Password plaintext input seed; hanya disimpan sebagai hash Argon2. | Dev dan production seed | Ya |
| `STORAGE_PROVIDER` | Token DI pada source, bukan environment variable yang dibaca; binding aktif menunjuk ke Supabase provider. | Source/config | Tidak berlaku |
| `SUPABASE_URL` | Endpoint project Supabase yang dipakai provider. | Dev dan production | Tidak biasanya |
| `SUPABASE_SECRET_KEY` | Credential server untuk operasi Supabase Storage. | Dev dan production | Ya |
| `SUPABASE_STORAGE_BUCKET` | Nama bucket tujuan object file. | Dev dan production | Tidak |

Di development, Compose repository menjalankan PostgreSQL dan memetakan host port (default `5433`), sehingga `DATABASE_URL` dari laptop memakai `localhost:<POSTGRES_PORT>`. Production Compose tidak mempublikasikan PostgreSQL ke host; backend memakai hostname service `database:5432` di Docker network. `localhost` di dalam container menunjuk ke container itu sendiri, bukan host VPS atau container database.

`.env` tidak boleh di-commit ke Git dan dikecualikan dari Docker build context oleh `.dockerignore`. `.env.example` (bila disediakan) hanya berisi placeholder. Prefix `NEXT_PUBLIC_` pada Next.js berarti nilainya masuk ke bundle browser dan harus dianggap publik; URL API boleh publik, tetapi jangan gunakan prefix itu untuk `JWT_SECRET`, `DATABASE_URL`, password database/Admin, atau `SUPABASE_SECRET_KEY`.

## L. Database Seeding

Seeding mengisi data awal yang diperlukan aplikasi; di repository ini seed membuat akun admin. File `prisma/seed.ts`:

1. Memuat environment lewat `dotenv/config`.
2. Membuat adapter `PrismaPg` dan PrismaClient dari `DATABASE_URL`.
3. Membaca `EMAIL_ADMIN` serta `PASSWORD_ADMIN`.
4. Membuat hash Argon2 melalui `argon2.hash(password)`.
5. Memakai `upsert` berdasarkan email: membuat Admin jika belum ada, atau tidak mengubah record jika sudah ada (`update: {}`). Password hash dibuat pada cabang create menggunakan `argon2.hash()`.
6. Menutup koneksi Prisma pada blok `finally`.

Password disimpan sebagai hash supaya kebocoran tabel tidak langsung mengungkap password asli. Seed tidak mengembalikan password/hash ke API response.

`prisma7.config.ts` mengatur `migrations.seed: 'tsx prisma/seed.ts'`; `tsx` ada di devDependencies dan tersedia pada migration image yang dibangun dari seluruh dependency. Command-nya `npx prisma db seed`. `dotenv/config` memuat `DATABASE_URL`; seed membaca `EMAIL_ADMIN` dan `PASSWORD_ADMIN`, membuat hash Argon2 saat membuat akun, lalu selalu memanggil `$disconnect()` pada `finally`. Seed berhasil dijalankan di production. Seed tidak mereset password Admin yang sudah ada; untuk perubahan password gunakan alur operasional terpisah yang aman.

## M. Error Handling dan HTTP Exceptions

NestJS menyediakan exception yang dipetakan menjadi status HTTP:

- `BadRequestException` → `400`; dipakai untuk format/rentang ID BigInt yang salah dan body PATCH kosong.
- `UnauthorizedException` → `401`; dipakai saat login gagal atau Admin pada token tidak ditemukan.
- `NotFoundException` → `404`; dipakai saat resource atau record foreign key tidak ditemukan.
- `ForbiddenException` biasanya → `403`, tetapi belum ditemukan pemakaian di source.

Untuk error tidak terduga, exception handling bawaan NestJS mengembalikan `500`. Service melempar exception Nest daripada membentuk HTTP response sendiri, sehingga Nest mengurus bentuk response error. Jangan bocorkan stack trace atau secret pada response production.

## N. Konsep TypeScript dalam Project

| Konsep                      | Arti dan contoh                                                                                                                                                        |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Interface**               | Kontrak bentuk object. `JwtPayload` mendefinisikan `sub` dan `email`. Interface hanya untuk pemeriksaan tipe, bukan validasi runtime.                                  |
| **Type**                    | Alias suatu tipe/bentuk data. Frontend memakai `type Project` untuk bentuk record yang dibaca dari Supabase.                                                           |
| **Generic `<T>`**           | Parameter tipe reusable. `serializePersonalData<T extends { id: bigint }>` menerima tipe record selama memiliki ID BigInt.                                             |
| **`extends`**               | Pewarisan class atau batas generic. Update DTO `extends PartialType(CreateProjectDto)`; `PrismaService extends PrismaClient`.                                          |
| **Optional property `?`**   | Properti boleh tidak dikirim, misalnya `category?: string`.                                                                                                            |
| **`null` dan `undefined`**  | `null` adalah kosong secara eksplisit; `undefined` berarti nilai tidak diberikan. Service proyek membedakannya untuk mengosongkan tanggal atau tidak mengubah tanggal. |
| **Optional chaining `?.`**  | Mengakses nilai hanya jika bukan nullish, misalnya `image.idProject?.toString()`.                                                                                      |
| **Nullish coalescing `??`** | Memilih fallback hanya untuk `null`/`undefined`, misalnya `idProject?.toString() ?? null`.                                                                             |
| **Spread `...`**            | Menyalin properti object, seperti `{ ...image, id: image.id.toString() }`, lalu mengganti representasi `id`.                                                           |
| **Arrow function**          | Function ringkas yang juga digunakan sebagai callback.                                                                                                                 |
| **`map()`**                 | Membuat array baru dari tiap item; service menggunakannya untuk menserialisasi hasil `findMany()`.                                                                     |
| **`async` / `await`**       | Menangani operasi asynchronous secara berurutan. Query Prisma berjalan async dan ditunggu dengan `await`.                                                              |
| **Type assertion `as`**     | Memberi tahu compiler cara memperlakukan suatu nilai. AuthModule memakai assertion untuk tipe `expiresIn`; assertion tidak memvalidasi nilai runtime.                  |
| **Constructor**             | Dipanggil saat object dibuat. Controller menerima service; service menerima PrismaService.                                                                             |
| **Dependency Injection**    | NestJS menyediakan dependency terdaftar melalui constructor, mengurangi pembuatan dependency manual dan memudahkan pengujian.                                          |

Contoh `null` dan `undefined` dari `ProjectsService`:

```ts
function parseOptionalDate(value: string | null | undefined) {
  if (value === undefined) return undefined; // tidak mengubah kolom
  if (value === null) return null; // kosongkan kolom nullable
  return new Date(value); // simpan tanggal baru
}
```

Prisma mengabaikan properti `undefined` pada update, sedangkan `null` menulis nilai kosong ke kolom nullable.

## O. Referensi Endpoint

Semua path memakai prefix `/api`. `:id` adalah ID positif berbentuk string angka. PATCH menerima subset field DTO; tanggal proyek dapat dikirim `null` untuk mengosongkan tanggal.

### Authentication

| Method | Endpoint          | Controller     | Deskripsi                                               | Auth? | Request body                                          |
| ------ | ----------------- | -------------- | ------------------------------------------------------- | ----- | ----------------------------------------------------- |
| `POST` | `/api/auth/login` | AuthController | Memverifikasi password Argon2 dan membuat access token. | Tidak | `{ "email": "admin@example.com", "password": "..." }` |

### Personal Data

| Method   | Endpoint                 | Deskripsi                                   | Auth? | Request body                                                                                                          |
| -------- | ------------------------ | ------------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------- |
| `POST`   | `/api/personal-data`     | Membuat data personal.                      | Ya    | `CreatePersonalDataDto`: `fullName`, `age`, `currentJob`, `jobDescription`, `cityOfDomicile`; field lainnya opsional. |
| `GET`    | `/api/personal-data`     | Membaca seluruh record.                     | Tidak | —                                                                                                                     |
| `GET`    | `/api/personal-data/:id` | Membaca satu record.                        | Tidak | —                                                                                                                     |
| `PATCH`  | `/api/personal-data/:id` | Mengubah subset field; body kosong ditolak. | Ya    | Subset `UpdatePersonalDataDto`.                                                                                       |
| `DELETE` | `/api/personal-data/:id` | Menghapus record.                           | Ya    | —                                                                                                                     |

### Projects

| Method   | Endpoint            | Deskripsi                                   | Auth? | Request body                                                                                          |
| -------- | ------------------- | ------------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------- |
| `POST`   | `/api/projects`     | Membuat proyek.                             | Ya    | `CreateProjectDto`: `projectName` wajib; `category`, `description`, tanggal, URL repository opsional. |
| `GET`    | `/api/projects`     | Membaca semua proyek beserta gambar.        | Tidak | —                                                                                                     |
| `GET`    | `/api/projects/:id` | Membaca satu proyek beserta gambar.         | Tidak | —                                                                                                     |
| `PATCH`  | `/api/projects/:id` | Mengubah subset field; body kosong ditolak. | Ya    | Subset `UpdateProjectDto`.                                                                            |
| `DELETE` | `/api/projects/:id` | Menghapus proyek.                           | Ya    | —                                                                                                     |

### Project Images

| Method   | Endpoint                  | Deskripsi                                                    | Auth? | Request body                                                                             |
| -------- | ------------------------- | ------------------------------------------------------------ | ----- | ---------------------------------------------------------------------------------------- |
| `POST`   | `/api/project-images`     | Membuat gambar proyek; proyek diperiksa bila direferensikan. | Ya    | `CreateProjectImageDto`: `idProject`, `imageUrl`, `imageName`, `sort` opsional/nullable. |
| `GET`    | `/api/project-images`     | Membaca seluruh gambar proyek.                               | Tidak | —                                                                                        |
| `GET`    | `/api/project-images/:id` | Membaca satu gambar proyek.                                  | Tidak | —                                                                                        |
| `PATCH`  | `/api/project-images/:id` | Mengubah subset field; body kosong ditolak.                  | Ya    | Subset `UpdateProjectImageDto`.                                                          |
| `DELETE` | `/api/project-images/:id` | Menghapus gambar proyek.                                     | Ya    | —                                                                                        |

### Certificates

| Method   | Endpoint                | Deskripsi                                   | Auth? | Request body                                            |
| -------- | ----------------------- | ------------------------------------------- | ----- | ------------------------------------------------------- |
| `POST`   | `/api/certificates`     | Membuat sertifikat.                         | Ya    | `CreateCertificateDto`: field konten opsional/nullable. |
| `GET`    | `/api/certificates`     | Membaca semua sertifikat beserta gambar.    | Tidak | —                                                       |
| `GET`    | `/api/certificates/:id` | Membaca satu sertifikat beserta gambar.     | Tidak | —                                                       |
| `PATCH`  | `/api/certificates/:id` | Mengubah subset field; body kosong ditolak. | Ya    | Subset `UpdateCertificateDto`.                          |
| `DELETE` | `/api/certificates/:id` | Menghapus sertifikat.                       | Ya    | —                                                       |

### Certificate Images

| Method   | Endpoint                      | Deskripsi                                                            | Auth? | Request body                                                                                     |
| -------- | ----------------------------- | -------------------------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------ |
| `POST`   | `/api/certificate-images`     | Membuat gambar sertifikat; sertifikat diperiksa bila direferensikan. | Ya    | `CreateCertificateImageDto`: `idCertificate`, `imageUrl`, `imageName`, `sort` opsional/nullable. |
| `GET`    | `/api/certificate-images`     | Membaca seluruh gambar sertifikat.                                   | Tidak | —                                                                                                |
| `GET`    | `/api/certificate-images/:id` | Membaca satu gambar sertifikat.                                      | Tidak | —                                                                                                |
| `PATCH`  | `/api/certificate-images/:id` | Mengubah subset field; body kosong ditolak.                          | Ya    | Subset `UpdateCertificateImageDto`.                                                              |
| `DELETE` | `/api/certificate-images/:id` | Menghapus gambar sertifikat.                                         | Ya    | —                                                                                                |

### Storage

| Method | Endpoint              | Deskripsi                                                               | Auth? | Request body                    |
| ------ | --------------------- | ----------------------------------------------------------------------- | ----- | ------------------------------- |
| `POST` | `/api/storage/upload` | Upload gambar; response berisi `key` dan `publicUrl`.                  | Ya    | `multipart/form-data`, field `file` |

### Endpoint umum dan dokumentasi

| Method | Endpoint      | Controller       | Deskripsi                              | Auth? |
| ------ | ------------- | ---------------- | -------------------------------------- | ----- |
| `GET`  | `/api`        | AppController    | Mengembalikan `Hello World!`.          | Tidak |
| `GET`  | `/api/health` | HealthController | Status, pesan, dan timestamp.          | Tidak |
| UI     | `/api/docs`   | SwaggerModule    | Swagger UI dari konfigurasi `main.ts`. | Tidak |

## P. Menjalankan Backend

Jalankan perintah dari folder `portfolio-backend`.

### 1. Install dependency

```bash
cd portfolio-backend
npm install
```

### 2. Siapkan environment

Buat `.env` lokal berisi variable yang diperlukan. Jangan menaruh nilai rahasia di Git:

```dotenv
POSTGRES_USER=<user-lokal>
POSTGRES_PASSWORD=<password-lokal>
POSTGRES_DB=<nama-database>
POSTGRES_PORT=5433
DATABASE_URL=postgresql://<user-lokal>:<password-lokal>@localhost:5433/<nama-database>?schema=public
JWT_SECRET=<secret-acak-yang-panjang>
JWT_EXPIRES_IN=15m
EMAIL_ADMIN=<email-admin>
PASSWORD_ADMIN=<password-admin>
SUPABASE_URL=<url-project-supabase>
SUPABASE_SECRET_KEY=<secret-key-server>
SUPABASE_STORAGE_BUCKET=portfolio-web-images
PORT=3000
```

`PORT` boleh dihilangkan untuk memakai default `3000`.

### 3. Jalankan PostgreSQL

Docker Compose backend hanya menjalankan database, bukan container NestJS:

```bash
docker compose up -d database
```

Port container PostgreSQL `5432` dipetakan ke host `POSTGRES_PORT`, default `5433`.

### 4. Generate Prisma Client, migration, dan seed

Karena config bernama `prisma7.config.ts`, berikan opsi config eksplisit:

```bash
npx prisma generate
npx prisma migrate dev
npx prisma db seed
```

`generate` membangun client tanpa mengubah database. `migrate dev` mengelola migration development. `db seed` membuat Admin jika email belum ada dan tidak mengganti password akun yang ada. Prisma CLI project mendeteksi `prisma7.config.ts` otomatis.

### 6. Jalankan NestJS

```bash
npm run start:dev
```

Server memakai `PORT` atau `3000`. Root: `http://localhost:3000/api`; health: `/api/health`; Swagger UI: `/api/docs`.

Script lain di `package.json`: `npm run build`, `npm run start`, `npm run start:prod`, `npm test`, `npm run test:e2e`, dan `npm run lint`. Unit test yang ditemukan hanya untuk AppController; e2e test hanya memeriksa root endpoint.

## Q. Arsitektur Saat Ini dan Batas Integrasi

### Sudah ditemukan di source

- NestJS REST API dengan module CRUD.
- PostgreSQL dan Prisma 7 dengan adapter `pg`, schema, migration, serta PrismaService.
- Login admin berbasis Argon2 dan JWT.
- Guard pada `POST`, `PATCH`, dan `DELETE` lima resource CRUD.
- GET CRUD dan login public; root dan health endpoint tersedia.
- Upload gambar ke Supabase Storage melalui `StorageModule` dan endpoint protected `/api/storage/upload`.
- Swagger UI pada `/api/docs`.
- Docker Compose menyediakan PostgreSQL development.
- Dockerfile multi-stage menyediakan target runtime NestJS dan image migration.
- Deployment production berjalan pada VPS dengan PostgreSQL Docker, Nginx, dan HTTPS; detailnya di [Production Deployment](#u-production-deployment--ubuntu-vps-docker-nginx-dan-https).
- Next.js Vercel memakai backend melalui Route Handler/proxy; URL production adalah konfigurasi frontend, bukan source backend.
- Supabase Storage menjadi object storage untuk upload gambar.

### Batas yang masih perlu diketahui

- Integrasi Flutter Admin production serta CRUD dan upload gambar end-to-end masih pending.
- Cloudflare R2 belum diimplementasikan; provider aktif adalah Supabase Storage.
- Refresh token, logout/revocation, role/permission authorization, atau CRUD admin API.
- Tidak seluruh fitur telah diverifikasi melalui automated test; status deployment yang berhasil dicatat terpisah dari cakupan test.

## R. File Upload, Storage Provider, dan Dependency Injection

Fitur upload berada di `src/storage/`. Client mengirim file ke backend, lalu backend menyimpan objeknya di Supabase Storage. Database tidak menerima isi biner file melalui endpoint ini.

### Struktur Storage Module

| File | Tanggung jawab |
| ---- | -------------- |
| `storage.interface.ts` | Mendefinisikan kontrak `StorageProvider`: `upload(file, key, contentType)`, `delete(key)`, dan `getPublicUrl(key)`. Interface memeriksa bentuk implementasi saat compile-time. |
| `storage.constants.ts` | Mendefinisikan token `STORAGE_PROVIDER` yang dipakai module dan service. File terpisah menjaga satu nilai token yang konsisten di semua import; ini pilihan organisasi kode, bukan syarat NestJS. |
| `providers/supabase-storage.provider.ts` | Implementasi konkret kontrak dengan Supabase SDK. Membaca konfigurasi dari `ConfigService`, meng-upload buffer, menghapus object, dan membuat public URL. Provider ini yang melakukan operasi storage sebenarnya. |
| `storage.service.ts` | Perantara aplikasi yang menerima dependency dengan token `STORAGE_PROVIDER` bertipe `StorageProvider`, lalu meneruskan upload, delete, dan permintaan URL. Service tidak mengikat dirinya ke SDK Supabase. |
| `storage.controller.ts` | Menangani route HTTP upload, validasi file yang diterima, membuat object key, lalu meneruskan buffer dan metadata ke `StorageService`. `JwtAuthGuard` diterapkan pada seluruh controller ini. |
| `storage.module.ts` | Mengimpor `ConfigModule`, mendaftarkan controller dan service, serta memetakan token `STORAGE_PROVIDER` ke `SupabaseStorageProvider`. Module ini mengekspor `StorageService`. |

### Dependency, interface, dan injection token

#### A. Apa itu dependency?

Dependency adalah komponen atau objek yang dibutuhkan class lain untuk melakukan tugasnya. `StorageService` membutuhkan objek yang mampu meng-upload, menghapus, dan menghasilkan public URL. Objek itu adalah dependency bagi service. `SupabaseStorageProvider` adalah implementasi konkret yang menyediakan kemampuan tersebut.

#### B. Mengapa interface tidak menjadi token?

Interface TypeScript hanya dipakai ketika compiler memeriksa tipe. Setelah dikompilasi menjadi JavaScript, interface dihapus dan tidak punya identitas runtime. NestJS perlu identitas runtime untuk mencari objek dependency dalam container-nya, jadi interface tidak dapat dipakai sendiri sebagai injection token.

#### C. Apa itu `STORAGE_PROVIDER`?

```ts
export const STORAGE_PROVIDER = 'STORAGE_PROVIDER';
```

`STORAGE_PROVIDER` adalah injection token berupa string, bukan interface dan bukan instance provider. Token adalah identitas runtime untuk registrasi dan pencarian dependency. `StorageProvider` tetap menjadi kontrak tipe TypeScript untuk objek yang digunakan service.

#### D. Bagaimana token menghubungkan kontrak dan class?

Module mengikat token ke class konkret:

```ts
{
  provide: STORAGE_PROVIDER,
  useClass: SupabaseStorageProvider,
}
```

Service meminta dependency menggunakan token itu:

```ts
constructor(
  @Inject(STORAGE_PROVIDER)
  private readonly storageProvider: StorageProvider,
) {}
```

`provide` mendaftarkan identitas, `useClass` menyatakan class yang dibuat untuk memenuhi pendaftaran itu, dan `@Inject(STORAGE_PROVIDER)` meminta NestJS memberikan dependency yang terdaftar di bawah token tersebut. Tipe `StorageProvider` membantu TypeScript memeriksa pemanggilan method; interface bukan object yang diberikan container. Dengan konfigurasi module saat ini, NestJS menyuntikkan instance `SupabaseStorageProvider`.

```mermaid
flowchart LR
  Service[StorageService] --> Token[STORAGE_PROVIDER token]
  Token --> Container[NestJS Dependency Injection Container]
  Container --> Supabase[SupabaseStorageProvider instance]
  Contract[StorageProvider interface: kontrak tipe] -. memeriksa bentuk .-> Service
  Contract -. dipenuhi oleh .-> Supabase
```

#### E. Mengapa tidak menyuntikkan `SupabaseStorageProvider` langsung?

Suntikan langsung mengikat service pada teknologi tertentu:

```ts
constructor(private readonly supabaseStorageProvider: SupabaseStorageProvider) {}
```

Implementasi project bergantung pada kontrak dan token:

```ts
constructor(
  @Inject(STORAGE_PROVIDER)
  private readonly storageProvider: StorageProvider,
) {}
```

Ini disebut *loose coupling*: service bergantung pada kemampuan yang dibutuhkan, bukan detail vendor. Provider dapat diganti melalui konfigurasi module, sementara logika `StorageService` tetap sama selama provider baru mengikuti interface.

#### F. Jika nanti memakai Cloudflare R2

Provider baru dapat ditambahkan sebagai implementasi kontrak yang sama:

```text
providers/
├── supabase-storage.provider.ts
└── r2-storage.provider.ts
```

Kemudian konfigurasi module dapat menunjuk ke implementasi R2:

```ts
{
  provide: STORAGE_PROVIDER,
  useClass: R2StorageProvider,
}
```

Perubahan pemilihan provider dilakukan di `storage.module.ts`. `StorageService` dan `StorageController` tidak perlu mengetahui layanan storage yang dipakai, asalkan method kontraknya tetap sama. R2 belum menjadi implementasi aktif di repository.

#### G. Mengapa konstanta token berada di file tersendiri?

Pemisahan `storage.constants.ts` bukan kewajiban NestJS. Token dipakai oleh module dan service, sehingga file tersebut menjadi satu sumber nilai, mencegah deklarasi string yang berulang, memudahkan perubahan token, dan memisahkan nama token dari konfigurasi module.

### Multer dan HTTP file upload

#### A. JSON dan `multipart/form-data`

JSON cocok untuk data teks dan angka terstruktur. File biner dikirim sebagai bagian dalam `multipart/form-data`, format yang memisahkan field teks/file dalam satu request. Multer memproses file dari HTTP request dan menyediakan metadata serta isi file kepada aplikasi; Multer sendiri tidak menyimpan file secara permanen.

Tanggung jawab tiap lapisan:

| Komponen | Tanggung jawab |
| -------- | -------------- |
| Multer / `FileInterceptor` | Membaca file dari request `multipart/form-data`. |
| `StorageController` | Menerima hasil parsing, memvalidasi MIME, membuat key, dan menyerahkan pekerjaan. |
| `StorageService` | Meneruskan operasi melalui provider yang diinjeksi. |
| `SupabaseStorageProvider` | Memanggil Supabase SDK untuk melakukan operasi storage. |
| Supabase Storage | Menyimpan object secara persisten di bucket. |

#### B. Package upload

Package berikut sudah tercatat di `portfolio-backend/package.json`:

| Package | Instalasi | Kategori | Kegunaan |
| ------- | --------- | -------- | -------- |
| `@supabase/supabase-js` | `npm install @supabase/supabase-js` | Runtime | SDK yang digunakan provider untuk mengakses Supabase Storage. |
| `@nestjs/platform-express` | `npm install @nestjs/platform-express` | Runtime | Adapter HTTP Express NestJS dan integrasi `FileInterceptor`/Multer. |
| `@types/multer` | `npm install -D @types/multer` | Development / tipe | Deklarasi tipe TypeScript untuk file dan opsi Multer; bukan parser file saat runtime. |
| `@types/express` | `npm install -D @types/express` | Development / tipe | Deklarasi tipe Express, termasuk namespace yang digunakan pada `Express.Multer.File`. |

`npm install` memasang dependency runtime; `npm install -D` mencatat package di `devDependencies` karena package tipe dibutuhkan compiler/editor, bukan saat server berjalan.

#### C. `FileInterceptor`

Controller memakai konfigurasi berikut:

```ts
@UseInterceptors(
  FileInterceptor('file', {
    limits: {
      fileSize: 5 * 1024 * 1024,
    },
  }),
)
```

`@UseInterceptors` memasang interceptor pada handler route. `FileInterceptor` adalah integrasi NestJS dengan Multer untuk mengambil satu file dari field bernama `file`. Karena itu key pada Postman form-data harus persis `file`; nama field lain tidak mengisi parameter file controller. Batas `5 * 1024 * 1024` adalah 5 MiB. Batas ukuran mengendalikan jumlah data yang diproses dan mengurangi risiko konsumsi memori berlebihan dari upload besar.

#### D. `@UploadedFile()` dan `Express.Multer.File`

```ts
@UploadedFile() file: Express.Multer.File
```

`@UploadedFile()` mengambil file yang sudah diproses interceptor dan memberikannya sebagai argumen handler. `Express.Multer.File` adalah tipe metadata file Multer dari deklarasi tipe Express/Multer. `file` adalah object metadata; `file.buffer` adalah isi biner file.

Properti yang digunakan atau berguna:

| Properti | Arti |
| -------- | ---- |
| `originalname` | Nama file yang dikirim client; controller mengambil ekstensinya untuk key. |
| `mimetype` | MIME dari request, misalnya `image/png`; controller membatasi nilainya ke JPEG, PNG, dan WebP. |
| `size` | Ukuran file dalam byte. |
| `buffer` | Byte isi file yang diteruskan ke provider untuk upload. |
| `fieldname` | Nama field form-data, yaitu `file` pada route ini. |

Provider memerlukan byte isi file, bukan object metadata Multer. Karena itu controller meneruskan `file.buffer`, bersama key object dan `file.mimetype` sebagai content type.

#### E. Mengapa `Express.Multer.File` bisa ditandai error di editor?

Package runtime Multer dan deklarasi tipe TypeScript adalah hal berbeda. `@nestjs/platform-express` menyediakan integrasi runtime; `@types/multer` dan `@types/express` menyediakan informasi tipe untuk compiler/editor. Pada `portfolio-backend/tsconfig.json`, opsi `types` dibatasi secara eksplisit ke `vitest/globals`, `node`, `express`, dan `multer`. Ketika opsi `types` ditentukan, TypeScript hanya memuat deklarasi global dari daftar tersebut. Jika tipe Express atau Multer tidak terpasang atau tidak tercantum, namespace `Express.Multer` dapat tidak dikenali.

Konfigurasi repository saat ini sudah mencantumkan kedua tipe tersebut. Sesudah mengubah `tsconfig.json` atau memasang tipe yang hilang, restart TypeScript Server/editor agar language service membaca ulang konfigurasi compiler; server aplikasi tidak perlu diubah hanya untuk menyegarkan diagnostik editor.

### Alur upload end-to-end

```mermaid
sequenceDiagram
  participant U as Pengguna / Postman
  participant M as FileInterceptor + Multer
  participant C as StorageController
  participant S as StorageService
  participant DI as NestJS DI Container
  participant P as SupabaseStorageProvider
  participant B as Bucket portfolio-web-images
  U->>M: POST multipart/form-data, field file
  M->>C: Express.Multer.File
  C->>C: Validasi file dan buat key unik
  C->>S: upload(file.buffer, key, file.mimetype)
  S->>DI: dependency dengan token STORAGE_PROVIDER
  DI->>P: instance provider terdaftar
  S->>P: upload(buffer, key, contentType)
  P->>B: Supabase SDK mengirim file
  B-->>P: object path
  P-->>S: { key, publicUrl }
  S-->>C: { key, publicUrl }
  C-->>U: response JSON { key, publicUrl }
```

Alurnya dimulai ketika pengguna memilih gambar di frontend atau Postman dan mengirimkannya sebagai `multipart/form-data`. Multer memproses request, controller menerima file melalui `@UploadedFile()`, memeriksa file, lalu membuat key `uploads/<UUID><ekstensi>`. Service memanggil provider melalui token; provider menggunakan Supabase SDK untuk mengirim buffer ke bucket `portfolio-web-images`. Response memuat `key` dan `publicUrl`. `file.buffer` adalah isi byte yang diunggah, sedangkan `key` adalah identitas/path object di bucket. `getPublicUrl()` membentuk URL dari bucket dan key; keberhasilan akses publik tetap mengikuti konfigurasi akses bucket Supabase.

### Mencoba upload lewat Postman

| Pengaturan | Nilai |
| ---------- | ----- |
| Method | `POST` |
| URL | `http://localhost:3000/api/storage/upload` (sesuaikan host/port) |
| Authorization | Bearer JWT admin yang valid |
| Body | `form-data` |
| Key / Type | `file` / `File` |
| Batas ukuran | 5 MiB |
| MIME yang diterima controller | `image/jpeg`, `image/png`, `image/webp` |

The controller awaits the shared image validator. It rejects missing or empty files, detects the image signature from the file buffer, allows JPEG, PNG, and WebP, checks that the request MIME type matches the detected type, and checks that the filename extension matches the detected type. Multer enforces the 5 MiB limit before the controller receives the file.

Response sukses sesuai implementasi:

```json
{
  "key": "uploads/<uuid>.png",
  "publicUrl": "https://<project>.supabase.co/storage/v1/object/public/portfolio-web-images/uploads/<uuid>.png"
}
```

The values above illustrate the response shape and are not actual project credentials or URLs. The `storage/upload` endpoint stores the object and returns its key and public URL; it does not create a PostgreSQL image metadata record. Project and certificate image uploads use their resource services to create metadata after the storage upload. Keep server credentials in backend configuration and out of frontend code, logs, and Git.

### Storage reliability for project and certificate images

NestJS image services own resource-specific logic and coordinate the two persistence systems. `StorageService` forwards storage operations through the `StorageProvider` contract, and `SupabaseStorageProvider` performs the Supabase SDK calls. PostgreSQL stores image metadata, including the nullable `storageKey`; Supabase Storage stores the image bytes.

```mermaid
flowchart LR
  Client --> Controllers[Project and certificate controllers]
  Controllers --> ImageServices[ProjectImagesService / CertificateImagesService]
  ImageServices -->|metadata and storageKey| PostgreSQL[(PostgreSQL)]
  ImageServices --> StorageService
  StorageService --> SupabaseProvider[SupabaseStorageProvider]
  SupabaseProvider -->|image objects| Supabase[(Supabase Storage)]
```

#### Resource image upload

Project and certificate image uploads follow this order:

1. Multer enforces a maximum file size of 5 MiB. The shared validator rejects missing or empty files, checks the file signature, permits JPEG, PNG, and WebP, requires the request MIME type to match the detected type, and requires a matching `.jpg`, `.jpeg`, `.png`, or `.webp` extension.
2. The resource service creates an object key with a UUID filename and the validated extension.
3. `StorageService` forwards the file buffer to `SupabaseStorageProvider`, which uploads it to Supabase Storage.
4. The resource service saves the returned public URL, storage key, and image metadata in PostgreSQL.
5. If the PostgreSQL insert fails, the service attempts to delete the uploaded object, logs a cleanup failure, and rethrows the database error.

The generic `POST /api/storage/upload` endpoint uses the same file validation and UUID naming, but returns the storage key and public URL without creating a PostgreSQL metadata record.

#### Image and parent deletion

Individual project images are deleted from storage before their metadata, both through `ProjectImagesService.delete()` and the project-specific `deleteByProject()` path. Certificate images follow the same order in `delete()` and `deleteByCertificate()`. Each nested route first checks that the image belongs to the project or certificate in the URL.

Deleting a project calls `cleanupStorageByProject()` before deleting the project row. Deleting a certificate calls `cleanupStorageByCertificate()` before deleting the certificate row. Each cleanup method deletes associated storage objects sequentially; after it succeeds, Prisma deletes the parent row and the database cascade removes the related image metadata.

Deletion is not transactional across PostgreSQL and Supabase Storage. The current failure behavior and limitations are:

| Outcome | Behavior |
| ------- | -------- |
| Successful individual deletion | Storage object is deleted first, then PostgreSQL metadata. |
| Storage deletion failure | The error is propagated and the corresponding metadata deletion is not attempted. |
| Database deletion failure after storage succeeds | The database error propagates; metadata may remain while its storage object is already gone. |
| Partial failure during parent cleanup | Cleanup stops at the failing object. Earlier objects may already be gone, later objects remain, and the parent/database deletion is not attempted. |
| Upload cleanup failure after a database insert error | The original insert error is rethrown and the cleanup failure is logged; an orphaned storage object may remain. |

Automatic retry queues and background cleanup jobs are not implemented. The database and Supabase Storage therefore do not have guaranteed full transactional consistency; recovery from partial failures requires operational/manual cleanup.

## Hal yang perlu diperiksa manual

1. Default `shortName` di Prisma saat ini adalah `"32"`; pastikan nilai tersebut disengaja.
2. `JWT_EXPIRES_IN` menentukan expiry token, sedangkan response login selalu melaporkan `15m`.
3. Swagger belum mendaftarkan bearer scheme, sehingga route protected belum dapat diotorisasi melalui Swagger UI.
4. Backup database otomatis belum dikonfigurasi; jadikan pekerjaan maintenance berikutnya.

## S. Integrasi Project Images dengan Supabase Storage

Bagian ini mendokumentasikan alur khusus gambar proyek melalui route bertingkat `/api/projects/:id/images`. Route ini memakai `ProjectImagesService` untuk menghubungkan record `ProjectImage` di PostgreSQL dengan object di Supabase Storage. Implementasi saat ini menggunakan bucket yang dikonfigurasi melalui `SUPABASE_STORAGE_BUCKET` (nilai yang dipakai pada contoh repository sebelumnya adalah `portfolio-web-images`).

### Arsitektur dan pembagian tanggung jawab

| Komponen | Tanggung jawab pada alur gambar proyek |
| -------- | -------------------------------------- |
| `ProjectsController` | Menyediakan route bertingkat untuk mengambil, mengunggah, dan menghapus gambar milik proyek. Controller memeriksa file upload dan meneruskan pekerjaan ke `ProjectImagesService`. |
| `ProjectsService` | Mengelola operasi data proyek dan menyertakan relasi `images` pada hasil baca proyek. Operasi gambar bertingkat ditangani oleh `ProjectImagesService`. |
| `ProjectImagesService` | Menjalankan aturan bisnis gambar: memastikan proyek ada, membentuk storage key, menyimpan metadata Prisma, mengambil gambar berdasarkan proyek, serta menghapus record dan object terkait. |
| `ProjectImagesModule` | Mendaftarkan dan mengekspor `ProjectImagesService`, serta mengimpor `PrismaModule` dan `StorageModule`. |
| `StorageService` | Meneruskan upload dan delete kepada provider storage melalui token `STORAGE_PROVIDER`. |
| `StorageProvider` | Kontrak untuk operasi `upload`, `delete`, dan `getPublicUrl`; interface ini tidak menjadi token runtime NestJS. |
| `SupabaseStorageProvider` | Implementasi aktif kontrak yang memakai Supabase SDK dan konfigurasi server untuk mengelola object di bucket. |

`ProjectsModule` mengimpor `ProjectImagesModule`, yang mengekspor `ProjectImagesService`. Karena itu NestJS dapat menyuntikkan service tersebut ke constructor `ProjectsController`. Controller tetap menjadi lapisan HTTP, sementara logika bisnis dan akses storage/database berada di service.

### Model database dan `storageKey`

Dalam Prisma, `Project` memiliki relasi `images ProjectImage[]`. `ProjectImage.idProject` menjadi foreign key opsional yang menunjuk ke `Project.id`; saat sebuah proyek dihapus, relasi database menghapus record gambar terkait melalui `onDelete: Cascade`.

| Field | Tujuan |
| ----- | ------ |
| `id` | ID unik gambar, bertipe `BigInt`. |
| `idProject` | ID proyek pemilik gambar; nullable pada schema, tetapi upload bertingkat mengisinya dengan ID proyek yang dipilih. |
| `imageUrl` | URL publik untuk menampilkan gambar. |
| `imageName` | Nama file asli yang dikirim client. |
| `storageKey` | Path object di dalam bucket Supabase, misalnya `projects/NutriLens/<uuid>.png`. |
| `sort` | Nilai urutan opsional bertipe `Decimal`. |

`imageUrl` dan `storageKey` menyimpan dua hal berbeda: client memakai URL untuk membaca/menampilkan gambar, sedangkan backend memerlukan key object untuk menghapus file dari bucket. URL tidak dipakai sebagai alamat penghapusan. Pada upload, keduanya disimpan bersama metadata `imageName` dan `idProject`. Record lama atau yang dibuat melalui operasi metadata manual dapat memiliki `storageKey` bernilai `null`.

### Struktur key di Supabase Storage

Upload project image membentuk key dengan pola berikut:

```text
projects/<nama-proyek>/<UUID><ekstensi-asli-lowercase>
```

Service mengambil nama proyek, menghapus spasi di awal/akhir, lalu mengganti setiap rangkaian whitespace dengan tanda hubung. Ekstensi diambil dari nama file asli dan diubah menjadi huruf kecil; nama file object dibuat dengan `randomUUID()` agar unik. Contohnya:

```text
portfolio-web-images/             # bucket, bukan bagian dari key
└── projects/                      # prefix object
    ├── NutriLens/<uuid>.png
    ├── Bank-Sampah/<uuid>.jpg
    └── First-Game-Development/<uuid>.webp
```

Ini contoh ilustratif, bukan daftar file yang benar-benar ada. Supabase Storage menyimpan object dengan key seperti `projects/NutriLens/<uuid>.png`; tampilan folder hanya representasi dari prefix key, bukan direktori fisik. Nama bucket ditentukan konfigurasi provider.

Schema mengizinkan `Project.projectName` bernilai `null`. Kode saat ini tidak menetapkan fallback khusus: jika nilainya `null`, interpolasi string menghasilkan segmen `undefined` (contoh `projects/undefined/<uuid>.png`); nama kosong menghasilkan segmen folder kosong. Ini perilaku implementasi sekarang, bukan folder default yang dikonfigurasi.

### Endpoint gambar proyek bertingkat

| Method | Endpoint | Deskripsi | Authentication |
| ------ | -------- | --------- | -------------- |
| `GET` | `/api/projects/:id/images` | Mengambil gambar milik proyek. | Public |
| `POST` | `/api/projects/:id/images/upload` | Mengunggah file dan membuat record gambar untuk proyek. | JWT required |
| `DELETE` | `/api/projects/:id/images/:imageId` | Menghapus gambar yang dimiliki proyek tersebut. | JWT required |

Controller memasang `JwtAuthGuard` pada route POST dan DELETE. Route GET tidak memasang guard. ID diparse oleh `parseBigIntId()`, yang menolak ID yang tidak valid sebelum query database.

#### GET gambar proyek

`ProjectImagesService.selectByProject()` memvalidasi ID, memastikan proyek masih ada, lalu menjalankan `findMany()` dengan filter `idProject` dan urutan `id` menaik. Hasilnya diserialisasi sebelum dikembalikan: `id` dan `idProject` bertipe `BigInt` diubah menjadi string, sedangkan `sort` bertipe Prisma Decimal diubah menjadi string (atau `null`). Konversi ini membuat nilai tersebut aman dikirim sebagai JSON.

#### POST upload gambar

The request uses `multipart/form-data` with the field name `file`. Multer enforces the 5 MiB limit, and the controller awaits the shared validator for signature, MIME, and extension checks before calling `ProjectImagesService.upload()`. See [Resource image upload](#resource-image-upload) for the full validation and persistence order.

Service memastikan proyek ada, membentuk key berbasis nama proyek dan UUID, lalu memanggil `StorageService.upload()`. Provider mengunggah buffer ke Supabase dan menghasilkan `key` serta `publicUrl`. Service menyimpan URL sebagai `imageUrl`, key sebagai `storageKey`, dan metadata file di PostgreSQL. Jika pembuatan record Prisma gagal setelah file berhasil diunggah, service mencoba menghapus object tersebut; kegagalan cleanup dicatat ke log, lalu error database tetap dilempar.

#### DELETE gambar proyek

The route receives the project `id` and image `imageId`. The service validates both IDs, confirms the project exists, and uses `findFirst()` requiring both the image ID and matching `idProject`. If the image does not belong to the project in the URL, the service returns 404 without deleting it.

The service deletes the object from Supabase first, then deletes its database record. If storage deletion fails, it logs and propagates the error without deleting metadata. If storage succeeds but the database deletion fails, the metadata can remain while the object is gone. See [Image and parent deletion](#image-and-parent-deletion) for the known cross-system failure limitations. On success, the nested endpoint returns `storageDeleted`:

| Nilai | Arti |
| ----- | ---- |
| `true` | Key tersedia dan object berhasil dihapus dari storage. |
| `null` | Record tidak memiliki `storageKey`, sehingga tidak ada object yang dicoba untuk dihapus. |

### Contoh pemakaian melalui Postman

Ambil gambar proyek 12 (tanpa autentikasi):

```http
GET http://localhost:3000/api/projects/12/images
```

Upload file ke proyek 12 (gunakan JWT valid):

```http
POST http://localhost:3000/api/projects/12/images/upload
Authorization: Bearer <JWT_TOKEN>
Content-Type: multipart/form-data
```

Di bagian Body pilih `form-data`, lalu buat key `file` bertipe `File` dan pilih gambar JPEG, PNG, atau WebP berukuran maksimal 5 MiB. `<JWT_TOKEN>` adalah placeholder, bukan token yang dapat dipakai.

Hapus gambar 25 dari proyek 12 (gunakan JWT valid):

```http
DELETE http://localhost:3000/api/projects/12/images/25
Authorization: Bearer <JWT_TOKEN>
```

Angka `12` adalah ID proyek pada `projects.id`; angka `25` adalah ID gambar pada `project_images.id`. Jika gambar 25 ada tetapi terhubung ke proyek lain, endpoint ini menjawab 404 `Project image not found in this project` dan tidak menghapus gambar tersebut.

### Contoh struktur response

Contoh berikut memakai nilai ilustratif. Properti metadata nullable pada model dapat bernilai `null`.

GET mengembalikan array gambar:

```json
[
  {
    "id": "25",
    "idProject": "12",
    "imageUrl": "https://example.supabase.co/storage/v1/object/public/portfolio-web-images/projects/NutriLens/uuid.png",
    "storageKey": "projects/NutriLens/uuid.png",
    "imageName": "nutrition-dashboard.png",
    "sort": null
  }
]
```

POST mengembalikan record yang baru dibuat dengan bentuk yang sama:

```json
{
  "id": "25",
  "idProject": "12",
  "imageUrl": "https://example.supabase.co/storage/v1/object/public/portfolio-web-images/projects/NutriLens/uuid.png",
  "storageKey": "projects/NutriLens/uuid.png",
  "imageName": "nutrition-dashboard.png",
  "sort": null
}
```

DELETE dengan cleanup storage berhasil:

```json
{
  "message": "Project image successfully deleted",
  "storageDeleted": true
}
```

When a record has no `storageKey`, no storage operation is attempted and `storageDeleted` is `null`. A storage deletion failure propagates as an error and does not return a success response.

### Alur dashboard admin yang direncanakan

Alur berikut adalah rencana integrasi frontend/admin; repository belum menunjukkan dashboard yang menggunakan endpoint bertingkat ini:

1. Admin membuka halaman pengelolaan Projects.
2. Admin memilih sebuah proyek.
3. Frontend meminta `GET /api/projects/:id/images`.
4. Admin melihat gambar yang terkait dengan proyek tersebut.
5. Admin mengunggah gambar melalui `POST /api/projects/:id/images/upload`.
6. Admin menghapus gambar terpilih melalui `DELETE /api/projects/:id/images/:imageId`.

Route bertingkat selalu membawa konteks proyek saat mengambil atau menghapus gambar, sehingga kepemilikan lebih jelas dan dapat divalidasi oleh backend daripada mengandalkan ID gambar saja.

### Status implementasi dan pengembangan

**Implemented:** retrieval by project ID, nested upload and deletion routes, ownership checks before nested deletion, Supabase Storage integration, `storageKey` and `imageUrl` metadata, and storage keys grouped by project name. The service also attempts storage cleanup if metadata insertion fails. Project deletion cleans up associated storage objects before deleting the project row.

**Cakupan tes:** tidak ditemukan file tes khusus untuk `ProjectImagesService` atau endpoint Project Images di repository yang diperiksa; daftar fitur di atas menjelaskan dukungan source code dan tidak menyatakan bahwa semuanya telah diverifikasi oleh automated test.

**Known limitations:** storage and PostgreSQL operations are not transactional; bulk cleanup can partially delete objects before an error, and a database failure after successful storage cleanup can leave metadata pointing to a missing object. Automatic retry jobs are not implemented. See [Storage reliability for project and certificate images](#storage-reliability-for-project-and-certificate-images).

Dependency yang digunakan fitur ini sudah tercatat dan dijelaskan pada bagian [Multer dan HTTP file upload](#multer-dan-http-file-upload): `@nestjs/platform-express` menyediakan interceptor/Multer, `@types/multer` menyediakan deklarasi tipe, dan `@supabase/supabase-js` adalah SDK storage. `class-validator` dan `class-transformer` dipakai pada validasi DTO API, bukan pada validasi file upload bertingkat ini. Tidak perlu menambah instruksi instalasi baru untuk package tersebut.

## T. Integrasi Certificate Images dengan Supabase Storage

`CertificateImagesService` memakai `StorageService` yang sama dengan Project Images. Field nullable `CertificateImage.storageKey` dipetakan ke `storage_key`; migration `20261217161413_add_project_and_certificate_storage_key` sudah menambahkan kolom ini. Data lama tetap valid karena nilainya boleh `NULL`. Tidak ada migration baru yang diperlukan.

Upload stores the file under `certificates/<certificate-name>/<UUID><extension>` (whitespace in the certificate name becomes hyphens; the certificate ID is used if the name is empty). The record stores the public URL, storage key, original filename, and certificate ID. The shared validator checks the signature, MIME type, and extension, and Multer enforces the 5 MiB limit. If metadata insertion fails, the service attempts to delete the uploaded object. BigInt IDs and Decimal values are serialized as strings.

| Method | Endpoint | Auth | Fungsi |
| ------ | -------- | ---- | ------ |
| GET | `/api/certificates/:id/images` | Public | Daftar gambar milik sertifikat. |
| POST | `/api/certificates/:id/images/upload` | JWT | Upload file melalui multipart/form-data, field `file`, maksimum 5 MiB, MIME JPEG/PNG/WebP. |
| DELETE | `/api/certificates/:id/images/:imageId` | JWT | Hapus gambar setelah memeriksa kepemilikan sertifikat. |

Individual certificate image deletion removes the storage object before its metadata, whether called through the nested endpoint or the direct image endpoint. A storage failure is logged and propagated, and the metadata delete is not attempted. Deleting a certificate first removes its associated storage objects, then deletes the certificate; Prisma cascade deletion removes related image metadata. A failure during cleanup stops the parent deletion, but earlier objects in the sequential cleanup may already be gone. Storage and database operations are not transactional; see [Storage reliability for project and certificate images](#storage-reliability-for-project-and-certificate-images) for all known failure cases.

### Postman

- **GET** `http://localhost:3000/api/certificates/12/images` — tanpa token.
- **POST** `http://localhost:3000/api/certificates/12/images/upload` — Authorization: Bearer Token; Body → form-data; key `file`, type **File**; pilih JPEG, PNG, atau WebP maksimal 5 MiB.
- **DELETE** `http://localhost:3000/api/certificates/12/images/25` — Authorization: Bearer Token.
- **DELETE certificate** `http://localhost:3000/api/certificates/12` — Authorization: Bearer Token; uji dengan data test dan pastikan object storage serta record terkait sudah bersih.

The integration reuses `StorageService`, `StorageModule`, the Supabase provider, JWT guard, ID parser, and the Project Images key pattern. The direct `/api/certificate-images` CRUD routes remain available.

## U. Production Deployment — Ubuntu VPS, Docker, Nginx, dan HTTPS

Bagian ini adalah catatan prosedur deployment production. Nilai rahasia dan IP aktual sengaja diganti placeholder. File Compose production berada di `/opt/portfolio/compose.yaml` pada VPS dan bukan file Compose production yang disimpan di root repository.

### 1. VPS dan initial setup

Deployment memakai SumoPod, Ubuntu Server 24.04 LTS, region Jakarta, 2 vCPU, RAM 4 GB, dan storage 60 GB. User SSH adalah `ubuntu`. VPS adalah mesin Linux yang hidup terus untuk menjalankan API dan database. Frontend tetap di Vercel agar delivery frontend dan runtime backend bisa dikelola terpisah. PostgreSQL berada pada host yang sama dengan API namun hanya dapat diakses melalui Docker network.

### 2. SSH dan hardening

Login awal dilakukan sebagai `ubuntu`, kemudian paket diperbarui:

```bash
sudo apt update
sudo apt upgrade -y
```

`apt update` mengambil indeks paket terbaru; `apt upgrade -y` memasang pembaruan yang tersedia dan `-y` menjawab konfirmasi otomatis. Ini dapat memperbarui paket server, jadi lakukan saat akses SSH tersedia.

Dari Windows PowerShell, buat key Ed25519:

```powershell
ssh-keygen -t ed25519 -C "portfolio-vps"
```

`-t ed25519` memilih algoritma key; `-C` menambahkan label komentar. Simpan private key di laptop dan jangan kirim; public key (`.pub`) ditambahkan sebagai satu baris di `/home/ubuntu/.ssh/authorized_keys`. Public key boleh disalin ke server, private key harus dijaga. Atur owner dan permission:

```bash
sudo chown -R ubuntu:ubuntu /home/ubuntu/.ssh
chmod 700 /home/ubuntu/.ssh
chmod 600 /home/ubuntu/.ssh/authorized_keys
```

`chown` menetapkan pemilik; `chmod 700` memberi akses penuh hanya kepada owner pada direktori; `chmod 600` memberi baca/tulis hanya kepada owner untuk file key. `sudo` menjalankan perintah dengan hak administrator.

Konfigurasi hardening diletakkan di `/etc/ssh/sshd_config.d/00-hardening.conf`:

```text
PubkeyAuthentication yes
PasswordAuthentication yes
KbdInteractiveAuthentication no
PermitRootLogin no
PermitEmptyPasswords no
MaxAuthTries 4
LoginGraceTime 30
```

Password login SSH tetap diizinkan agar laptop lain yang belum memiliki key masih bisa masuk; root login langsung melalui SSH dimatikan. Sebelum reload, validasi konfigurasi:

```bash
sudo sshd -t
sudo sshd -T | grep -E '^(pubkeyauthentication|passwordauthentication|kbdinteractiveauthentication|permitrootlogin|permitemptypasswords|maxauthtries|logingracetime) '
sudo systemctl reload ssh
```

`sshd -t` memeriksa sintaks dan biasanya tidak mencetak apa pun saat valid. `sshd -T` mencetak konfigurasi efektif; `grep -E` menyaring nilai terkait. `systemctl reload ssh` meminta daemon membaca ulang konfigurasi tanpa menghentikan sesi yang ada. Pertahankan sesi SSH saat ini sampai login baru terverifikasi.

### 3. UFW firewall

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status numbered
sudo ufw status verbose
```

`incoming` adalah koneksi menuju VPS; `outgoing` adalah koneksi yang dimulai VPS. Default incoming `deny` menutup koneksi yang tidak diizinkan; default outgoing `allow` mengizinkan server menghubungi layanan luar. Rule `allow` membuka TCP port 22 (SSH), 80 (HTTP untuk Nginx/ACME), dan 443 (HTTPS). TCP adalah protokol transport untuk koneksi HTTP(S)/SSH. `enable` mengaktifkan firewall; pastikan rule 22 ditambahkan lebih dahulu agar sesi SSH tidak terkunci. `status numbered` menunjukkan nomor rule untuk pengelolaan, sedangkan `verbose` menampilkan default policy dan logging.

Port 3000 dan 5432 tidak dibuka ke internet. NestJS hanya dipetakan ke `127.0.0.1` pada host agar Nginx lokal dapat menghubunginya; PostgreSQL tidak memiliki public port mapping dan hanya menerima koneksi dari container backend/migration lewat Docker network.

### 4. Automatic security updates

`unattended-upgrades` dipakai untuk pemasangan pembaruan keamanan otomatis. Pengaturan periodik berada di `/etc/apt/apt.conf.d/20auto-upgrades`; pembaruan keamanan harian aktif. Periksa nilai `Automatic-Reboot` di konfigurasi unattended-upgrades: reboot otomatis tidak diaktifkan. Pembaruan paket tetap dapat memerlukan reboot manual pada maintenance window.

### 5. Fail2ban

Fail2ban dipasang untuk memantau kegagalan autentikasi SSH dan memblokir sumber yang melewati ambang jail `sshd`. Konfigurasi menggunakan systemd backend untuk membaca log systemd dan nftables ban action untuk memasang blokir firewall.

```bash
sudo systemctl enable --now fail2ban
sudo systemctl status fail2ban
sudo fail2ban-client status
sudo fail2ban-client status sshd
```

`enable --now` mengaktifkan service saat boot sekaligus menjalankannya sekarang. `status` pertama memeriksa service; client status umum menunjukkan jail aktif, sedangkan `status sshd` memperlihatkan penghitung dan IP yang diblokir. Output yang diharapkan adalah jail SSH aktif; ini tidak menggantikan update sistem atau SSH key.

### 6. Instalasi Docker Engine dari repository resmi

Docker dipasang melalui repository Docker APT untuk Ubuntu 24.04. Alur instalasinya: pasang `ca-certificates` dan `curl`, siapkan `/etc/apt/keyrings`, simpan Docker GPG key di sana, tambahkan repository Docker untuk codename Ubuntu, jalankan `apt update`, lalu pasang `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin`, dan `docker-compose-plugin`. GPG key memverifikasi asal paket repository.

- Docker Client (`docker`) mengirim perintah ke Engine/Daemon.
- Docker Engine/Daemon mengelola image, network, volume, dan container di VPS.
- `containerd` mengelola lifecycle container di bawah daemon.
- Buildx menyediakan build berbasis BuildKit dan target multi-stage.
- Docker Compose mengelola beberapa service dari satu file deklaratif.

Verifikasi instalasi:

```bash
docker --version
docker compose version
sudo docker run hello-world
```

Perintah versi mencetak versi client dan Compose. `docker run` meminta daemon menarik image `hello-world` jika belum tersedia, menjalankan container singkat, lalu mencetak pesan sukses. Ini memeriksa download image, komunikasi client-daemon, dan eksekusi container. Perintah memakai `sudo` karena user biasa belum tentu memiliki akses daemon. Menambahkan user ke group `docker` memberi hak setara root pada host; karena itu deployment memakai `sudo docker`.

### 7. Docker logging

`/etc/docker/daemon.json` mengatur log driver dan rotasi:

```json
{
  "log-driver": "local",
  "log-opts": { "max-size": "10m", "max-file": "3" }
}
```

Driver `local` menyimpan log dalam format yang efisien; rotasi membatasi satu file sekitar 10 MB dan menyimpan paling banyak tiga file per container. Setelah perubahan daemon config, restart Docker pada waktu maintenance karena container dapat terpengaruh. Verifikasi driver default daemon:

```bash
sudo docker info --format '{{.LoggingDriver}}'
```

Output yang diharapkan `local`.

### 8. Direktori deployment

```bash
sudo mkdir -p /opt/portfolio
sudo chown ubuntu:ubuntu /opt/portfolio
sudo chmod 750 /opt/portfolio
```

`mkdir -p` membuat direktori beserta parent jika belum ada dan tidak gagal bila sudah ada. `chown` memberikan kepemilikan ke user deployment; `chmod 750` mengizinkan owner baca/tulis/masuk, group baca/masuk, dan menolak akses user lain. Compose, `.env`, dan file operasional disimpan di `/opt/portfolio`.

### 9. Build image dari laptop

Kiri menjadi Docker Engine lokal di Windows. Laptop membangun dua image; GHCR menyimpan image; VPS hanya melakukan pull dan menjalankan image, tidak membangun ulang source code.

```bash
docker build --progress=plain --target runtime -t portfolio-backend:latest .
docker build --progress=plain --target migrate -t portfolio-backend:migrate .
```

`docker build` menjalankan Dockerfile. `--progress=plain` menampilkan log langkah build biasa, berguna untuk diagnosis. `--target` memilih stage akhir: `runtime` untuk API, `migrate` untuk Prisma CLI dan migration. `-t` memberi nama/tag lokal. Titik `.` adalah build context, yaitu direktori yang dikirim ke BuildKit; `.dockerignore` mengurangi isi context. BuildKit menjalankan stage dan memakai cache untuk layer yang inputnya tidak berubah.

Dockerfile memiliki enam stage:

1. `base`: `node:22-bookworm-slim`, `/app`, OpenSSL dan CA certificates. OpenSSL mendukung kebutuhan native/crypto Prisma; CA certificates memungkinkan validasi sertifikat TLS.
2. `dependencies`: menyalin manifest dan lockfile lalu menjalankan `npm ci`, pemasangan deterministik berdasarkan lockfile.
3. `build`: menyalin source/config, menjalankan `prisma generate` dengan URL dummy hanya untuk generation, kemudian `npm run build` untuk output NestJS `dist`.
4. `migrate`: turunan build yang menyimpan Prisma CLI, schema, migration, seed dan dependency terkait; default command adalah `npx prisma migrate deploy`.
5. `production-dependencies`: menjalankan `npm ci --omit=dev` untuk dependency runtime saja. `argon2` dipasang di Linux container agar native module sesuai platform runtime.
6. `runtime`: menyalin node_modules production dan `dist`, menjalankan user `node` non-root, menetapkan `NODE_ENV=production` dan `PORT=3000`, membuka metadata port 3000, menambahkan Docker `HEALTHCHECK` ke `/api/health`, lalu menjalankan `node dist/main.js`.

Instruksi Dockerfile yang perlu dikenali: `FROM` memilih base/stage sebelumnya; `WORKDIR` menetapkan direktori kerja; `COPY` menyalin file; `RUN` menjalankan perintah saat build; `ENV` menetapkan environment; `USER` memilih user runtime; `EXPOSE` mendokumentasikan port container; `CMD` adalah command default container; `HEALTHCHECK` menentukan pemeriksaan kesehatan. `COPY --from=<stage>` mengambil file dari stage lain tanpa membawa seluruh filesystem; `--chown=node:node` mengatur owner file yang disalin.

`.dockerignore` membuang `node_modules`, `dist`, `.env` dan variasinya, `.git`, `src/generated/prisma`, log, cache test dan folder agent dari context. `node_modules`/`dist` lokal tidak sesuai Linux build atau dapat stale; `.env`/`.git` tidak diperlukan dan dapat membocorkan data; `src/generated/prisma` dihasilkan ulang oleh build agar cocok dengan schema dan dependency di image.

Tag lokal `portfolio-backend:latest` adalah runtime API; `portfolio-backend:migrate` adalah image operasional untuk migration/seed, bukan server HTTP.

### 10. GitHub Container Registry (GHCR)

Buat GitHub Personal Access Token classic terpisah sesuai tugas. Token dari laptop untuk push perlu scope `write:packages` dan `read:packages`; token VPS cukup `read:packages`. Simpan token di password manager dan jangan tempelkan ke command history atau README. Login menggunakan stdin agar token tidak menjadi argumen command:

```bash
docker login ghcr.io -u <github-username> --password-stdin
```

Kirim token saat diminta melalui stdin. `docker login` menyimpan kredensial registry untuk client tersebut. Beri nama remote image dan unggah:

```bash
docker tag portfolio-backend:latest ghcr.io/edwardedo03/portfolio-backend:latest
docker tag portfolio-backend:migrate ghcr.io/edwardedo03/portfolio-backend:migrate
docker push ghcr.io/edwardedo03/portfolio-backend:latest
docker push ghcr.io/edwardedo03/portfolio-backend:migrate
```

`tag` menambahkan nama registry/repository ke image lokal tanpa rebuild; `push` mengunggah layer ke GHCR. Contoh image adalah `ghcr.io/edwardedo03/portfolio-backend:latest` dan `ghcr.io/edwardedo03/portfolio-backend:migrate`. Atur package visibility menjadi **Private**.

Di VPS, login dengan PAT read-only yang terpisah, lalu pull image yang akan digunakan:

```bash
sudo docker login ghcr.io -u <github-username> --password-stdin
sudo docker pull ghcr.io/edwardedo03/portfolio-backend:latest
sudo docker pull ghcr.io/edwardedo03/portfolio-backend:migrate
```

`pull` mengunduh image/tag ke VPS. `--password-stdin` menghindari token tampil dalam daftar argumen proses; tetap jangan menyimpan token di file publik.

### 11. Production environment

Buat `/opt/portfolio/.env` dengan editor di VPS, lalu batasi akses:

```bash
sudo chown ubuntu:ubuntu /opt/portfolio/.env
sudo chmod 600 /opt/portfolio/.env
```

File berisi variable sesuai peran: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`, `NODE_ENV`, `PORT`, `CORS_ORIGINS`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `EMAIL_ADMIN`, `PASSWORD_ADMIN`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, dan `SUPABASE_STORAGE_BUCKET`. `POSTGRES_PORT` hanya diperlukan bila Compose production memang menggunakannya; konfigurasi production yang dideskripsikan tidak mem-publish port PostgreSQL. `STORAGE_PROVIDER` adalah token dependency injection dalam kode, bukan environment variable runtime.

`chown` memastikan user `ubuntu` dapat mengelola file; mode `600` membatasi baca/tulis ke owner. `DATABASE_URL` di backend harus memakai hostname service Docker `database` dan port `5432`, bukan `localhost`. Dari container, `localhost` berarti container backend itu sendiri. Jangan salin isi file ke tiket, shell output, commit, atau dokumentasi.

### 12. Docker Compose production

`docker-compose.yaml` di repository hanya menjalankan PostgreSQL development dan memetakan host port. Production file berada di `/opt/portfolio/compose.yaml` pada VPS dan tidak disimpan di root Git. Tiga service-nya: database PostgreSQL 17 Alpine, migration image, dan backend runtime.

Contoh tersanitasi (nama/tag, credential, dan origin harus diisi dari konfigurasi VPS):

```yaml
services:
  database:
    image: postgres:17-alpine
    restart: unless-stopped
    env_file: .env
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    networks: [portfolio-network]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $$POSTGRES_USER -d $$POSTGRES_DB"]
      interval: 10s
      timeout: 5s
      retries: 5
  migrate:
    image: ghcr.io/edwardedo03/portfolio-backend:migrate
    env_file: .env
    networks: [portfolio-network]
    depends_on:
      database:
        condition: service_healthy
  backend:
    image: ghcr.io/edwardedo03/portfolio-backend:latest
    restart: unless-stopped
    env_file: .env
    environment:
      NODE_ENV: production
      PORT: 3000
      DATABASE_URL: ${DATABASE_URL}
    ports:
      - "127.0.0.1:3000:3000"
    networks: [portfolio-network]
    depends_on:
      database:
        condition: service_healthy
volumes:
  postgres_data:
networks:
  portfolio-network:
    driver: bridge
```

`postgres_data` adalah named volume sehingga data PostgreSQL bertahan saat container dibuat ulang. `portfolio-network` memberi resolusi nama service dan koneksi privat antarkontainer. `pg_isready` memeriksa kesiapan menerima koneksi; `depends_on` dengan `service_healthy` menunggu healthcheck database sebelum service terkait berjalan. Backend hanya memetakan `127.0.0.1:3000:3000`; database tidak memiliki `ports`. `env_file` memasukkan environment dari `.env`, sedangkan interpolation `${...}` mengisi YAML saat Compose membaca file. `restart: unless-stopped` mencoba menjalankan ulang container setelah daemon/server restart kecuali sengaja dihentikan.

Command dijalankan dari `/opt/portfolio`:

| Command | Fungsi, flag, dan dampak |
| --- | --- |
| `sudo docker compose config -q` | Mem-parsing/interpolasi file dan memeriksa konfigurasi; `-q` tidak mencetak YAML bila valid. Tidak membuat container. |
| `sudo docker compose up -d` | Membuat/menjalankan service yang diminta; `-d` berjalan di background. Dapat membuat container/network/volume baru. |
| `sudo docker compose ps` | Menampilkan status service/container dan port. Tidak mengubah server. |
| `sudo docker compose logs --tail=100 backend` | Menampilkan 100 baris log terbaru service backend; `--tail` membatasi output. Tidak mengubah container. |
| `sudo docker compose exec backend sh` | Membuka shell pada container backend yang sedang hidup; `exec` tidak membuat container baru. Keluar dengan `exit`. |
| `sudo docker compose run --rm migrate npx prisma db seed` | Membuat container satu kali dari service migrate untuk seed; `--rm` menghapus container sementara setelah selesai, tidak menghapus named volume database. |

### 13. PostgreSQL production dan Prisma migration

Database dijalankan terlebih dahulu melalui Compose. Healthcheck `pg_isready` harus menunjukkan `healthy`. Named volume `postgres_data` menyimpan data antar-recreate. Migration schema adalah perubahan tabel/constraint yang tercatat di `prisma/migrations`; data migration atau backup/restore memindahkan record/data antar database dan merupakan pekerjaan berbeda. Production database awal dimulai tanpa memindahkan data testing lokal.

Image migration menjalankan `prisma migrate deploy` terhadap database production. Ini menerapkan migration yang sudah berada di image/repository dan tidak membuat migration baru. Verifikasi tabel memakai `psql` dari container database, misalnya `sudo docker compose exec database psql -U <POSTGRES_USER> -d <POSTGRES_DB> -c '\\dt'`; ganti placeholder melalui nilai environment lokal tanpa mencetak password. `psql` menampilkan daftar tabel; jangan menjalankan query yang memunculkan data sensitif untuk verifikasi umum.

### 14. Admin seeding production

Seed dijalankan eksplisit melalui service migration:

```bash
sudo docker compose run --rm migrate npx prisma db seed
```

Command membaca `EMAIL_ADMIN` dan `PASSWORD_ADMIN` dari environment Compose, menghitung password hash dengan Argon2, lalu `upsert` berdasarkan email. Jika Admin sudah ada, `update: {}` tidak mengganti password. Seed production berhasil dijalankan. Verifikasi keberadaan/jumlah record dengan query agregat `COUNT(*)` pada tabel `admins`; hasilnya tidak perlu menampilkan email, password, atau hash.

### 15. Menjalankan dan memeriksa NestJS

```bash
sudo docker compose up -d backend
sudo docker compose ps
sudo docker compose logs --tail=100 backend
curl http://127.0.0.1:3000/api/health
```

`up -d backend` menjalankan/reconcile service backend di background; `ps` menunjukkan status. Log 100 baris membantu melihat startup dan koneksi Prisma. `curl` mengirim HTTP GET lokal; response JSON dengan status sukses menunjukkan handler API merespons. Saat startup, `PrismaService` membuat koneksi menggunakan `DATABASE_URL`. Docker `HEALTHCHECK` memanggil endpoint yang sama secara periodik dan menandai status container.

Healthcheck API hanya membuktikan endpoint HTTP berhasil merespons; healthcheck database `pg_isready` memeriksa kesiapan PostgreSQL. Keduanya menguji lapisan berbeda. NestJS health endpoint saat ini tidak menjalankan query database sebagai bagian response.

### 16. DNS Rumahweb

API memakai `api.edwardedo.my.id`. Di DNS Rumahweb, record yang dibuat adalah `A`, host `api`, TTL `14400`, value `<IP_PUBLIK_VPS>`. Record A memetakan nama host ke IPv4. TTL (time to live) memberi resolver durasi cache record dalam detik. Nameserver/NS menunjukkan server authoritative yang menjadi sumber jawaban DNS untuk zone; perubahan harus dilakukan di provider nameserver aktif. NXDOMAIN berarti resolver menyatakan nama tersebut tidak ada, yang dapat terjadi saat record belum dibuat pada authoritative DNS atau cache belum diperbarui. DNS propagation adalah waktu sampai resolver berbeda memakai jawaban baru.

Periksa NS dan alamat lewat resolver Google, lalu tanyakan langsung ke nameserver authoritative yang ditemukan:

```bash
nslookup -type=NS edwardedo.my.id 8.8.8.8
nslookup api.edwardedo.my.id 8.8.8.8
nslookup api.edwardedo.my.id <nameserver-rumahweb-dari-query-ns>
```

`nslookup` meminta jawaban DNS; `-type=NS` meminta nameserver, dan argumen `8.8.8.8` memilih resolver Google Public DNS. Pada command ketiga ganti placeholder dengan nama nameserver Rumahweb hasil query pertama. Query langsung membedakan cache resolver dengan kondisi authoritative. A record harus menjawab IP VPS. Domain portfolio utama tetap diarahkan ke Vercel dan tidak diubah.

### 17. Nginx reverse proxy

Konfigurasi berada di `/etc/nginx/sites-available/portfolio-api`, lalu diaktifkan melalui symlink di `/etc/nginx/sites-enabled/`:

```nginx
server {
    listen 80;
    server_name api.edwardedo.my.id;
    client_max_body_size 10m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

`proxy_pass` meneruskan request ke NestJS lokal. `proxy_set_header` meneruskan host, IP asal, rantai proxy, dan skema HTTP/HTTPS agar aplikasi downstream punya konteks request. `client_max_body_size 10m` membatasi body upload pada Nginx; validator aplikasi juga memiliki batasnya sendiri.

```bash
sudo ln -s /etc/nginx/sites-available/portfolio-api /etc/nginx/sites-enabled/portfolio-api
sudo nginx -t
sudo systemctl reload nginx
curl -i http://api.edwardedo.my.id/api/health
```

`ln -s` membuat symlink agar file available diaktifkan. `nginx -t` memvalidasi sintaks dan referensi config sebelum reload. `systemctl reload nginx` menerapkan config tanpa restart penuh. `curl -i` menampilkan header dan body HTTP untuk memeriksa status, host, dan proxy response.

### 18. HTTPS Let's Encrypt dan Certbot

Certbot dipasang melalui Snap:

```bash
sudo snap install --classic certbot
sudo ln -s /snap/bin/certbot /usr/bin/certbot
certbot --version
sudo certbot --nginx -d api.edwardedo.my.id
```

Snap adalah mekanisme distribusi paket dengan refresh terkelola. `--classic` memberi Certbot akses sistem yang diperlukan plugin Nginx. Symlink membuat executable tersedia melalui path umum. `--version` memverifikasi instalasi. `certbot --nginx -d ...` meminta sertifikat untuk domain dan memakai plugin Nginx untuk validasi serta pemasangan konfigurasi.

TLS mengenkripsi koneksi dan memverifikasi identitas server melalui certificate yang ditandatangani CA. Let's Encrypt memakai ACME untuk penerbitan/renewal otomatis; HTTP-01 challenge membuktikan kontrol domain melalui request HTTP ke port 80. Plugin Nginx mengatur challenge dan konfigurasi TLS serta redirect HTTP ke HTTPS. Renewal timer otomatis diperiksa secara berkala.

```bash
curl -i https://api.edwardedo.my.id/api/health
curl -I http://api.edwardedo.my.id/api/health
sudo certbot certificates
sudo certbot renew --dry-run
sudo systemctl list-timers | grep -i certbot
```

`curl -i` memeriksa HTTPS status dan body; `curl -I` hanya mengambil header untuk memeriksa redirect dari HTTP. `certbot certificates` menampilkan sertifikat/masa berlaku. `renew --dry-run` mensimulasikan renewal tanpa mengganti sertifikat aktif. `list-timers` menampilkan timer systemd; `grep -i` menyaring nama certbot tanpa membedakan kapitalisasi. Deployment mencatat sertifikat berhasil diterbitkan, HTTP redirect aktif, dan dry-run renewal berhasil.

### 19. Integrasi Next.js Vercel

Variable frontend yang digunakan:

```dotenv
NEXT_PUBLIC_API_URL=https://api.edwardedo.my.id/api
```

`NEXT_PUBLIC_` memasukkan nilai ke bundle yang dapat dibaca browser, sehingga URL API bukan secret. Vercel dapat menampilkan peringatan “Keep This Value Private” untuk variable dengan prefix publik; warning itu bersifat umum, dan nilainya tetap harus diperlakukan publik. Setelah environment variable berubah, buat redeploy agar build/runtime frontend memakai nilai baru.

Route Handler/proxy Next.js meneruskan panggilan Projects, Certificates, dan Personal Data ke backend. NestJS menambahkan global prefix `/api`, sehingga base URL tersebut digabung dengan route resource seperti `/projects`. Frontend tetap di Vercel; backend dan PostgreSQL berjalan di VPS.

### 20. Validasi production yang tercatat

Catatan deployment menyatakan hal berikut berhasil:

- Docker Engine dan Compose berjalan; runtime image dan migration image berhasil dibangun dan di-push ke GHCR.
- PostgreSQL production healthy dan Prisma migration berhasil diterapkan.
- Admin seed production berhasil dijalankan.
- NestJS berjalan dan health endpoint merespons.
- DNS Rumahweb mengarah ke VPS, Nginx reverse proxy berfungsi, sertifikat HTTPS terbit, HTTP redirect ke HTTPS aktif, dan Certbot renewal dry-run berhasil.
- Vercel menggunakan backend production; Personal Data berhasil dibuat melalui POST di database VPS dan dibaca melalui Vercel proxy.
- Data testing lokal tidak ikut dipindahkan.

Daftar ini adalah status deployment yang diberikan untuk dokumentasi; saya tidak memiliki akses sesi VPS/Vercel untuk mengulang verifikasi live. Integrasi Flutter Admin production serta CRUD dan upload image end-to-end masih pending.

## V. Maintenance dan Troubleshooting

### Referensi command operasional

| Kebutuhan | Command | Penjelasan dan dampak |
| --- | --- | --- |
| Status Docker | `sudo systemctl status docker` | Status daemon dan pesan service; read-only. |
| Status Compose | `sudo docker compose ps` (di `/opt/portfolio`) | Status container, health, dan port; read-only. |
| Log API | `sudo docker compose logs --tail=100 backend` | 100 baris terakhir; read-only. |
| Restart API | `sudo docker compose restart backend` | Restart container yang ada; koneksi aktif terputus sebentar. Tidak pull image baru. |
| Ambil image baru | `sudo docker compose pull backend migrate` | Download tag image terbaru sesuai Compose; belum mengganti container yang berjalan. |
| Recreate setelah pull | `sudo docker compose up -d --force-recreate backend` | Membuat ulang backend dari image yang ditarik; request dapat mengalami jeda singkat. Jalankan migration yang dibutuhkan sebelum backend baru. |
| Disk Docker | `sudo docker system df` | Ringkasan pemakaian image, container, volume, dan build cache; read-only. |
| Build cache | `sudo docker builder du` | Menampilkan cache build; read-only. |
| Bersihkan cache | `sudo docker builder prune` | Menghapus cache build yang tidak terpakai setelah konfirmasi; build berikutnya dapat lebih lambat. Tinjau prompt sebelum menyetujui. |
| PostgreSQL status | `sudo docker compose ps database` | Menunjukkan `healthy`/status database. |
| Migration | `sudo docker compose run --rm migrate npx prisma migrate deploy` | Menerapkan migration yang tersimpan; mengubah schema database. Pastikan backup/change plan tersedia sebelum migration berisiko. |
| Nginx config | `sudo nginx -t` | Validasi konfigurasi tanpa menerapkan perubahan. |
| Nginx reload | `sudo systemctl reload nginx` | Menerapkan config valid; koneksi lama biasanya tetap dilayani. |
| Certbot renewal | `sudo certbot renew --dry-run` | Simulasi renewal; tidak mengganti sertifikat aktif. |
| Firewall | `sudo ufw status verbose` | Menampilkan rules dan default policy; read-only. |
| Fail2ban | `sudo fail2ban-client status sshd` | Melihat status jail SSH dan banned IP; read-only. |
| SSH config | `sudo sshd -t` | Memastikan sintaks konfigurasi valid; tidak reload daemon. |

`docker compose down -v` berisiko tinggi: `-v` menghapus named volume yang dideklarasikan Compose, termasuk `postgres_data`, sehingga data PostgreSQL dapat hilang. Jangan gunakan untuk restart/update rutin. `docker compose down` tanpa `-v` menghentikan/menghapus container dan network Compose, tetapi named volume tetap ada.

### Gejala, kemungkinan penyebab, dan langkah pemeriksaan

| Gejala | Kemungkinan penyebab | Pemeriksaan / tindakan |
| --- | --- | --- |
| Backend restart loop atau unhealthy | Environment wajib hilang, DB belum healthy, migration/schema mismatch, atau startup error. | Periksa `docker compose ps`, `logs --tail=100 backend`, dan status database; koreksi environment atau jalankan migration yang memang tersedia. |
| Prisma tidak dapat connect | `DATABASE_URL` memakai `localhost`, credential salah, atau database belum ready. | Dari container backend, host DB harus `database:5432`; cek nama service dan health database tanpa mem-publish port. |
| `502 Bad Gateway` dari Nginx | Backend tidak berjalan atau binding port/target proxy keliru. | Periksa backend logs dan `curl http://127.0.0.1:3000/api/health`; validasi `proxy_pass` dan `nginx -t`. |
| DNS memberi NXDOMAIN atau IP lama | A record belum tersimpan di authoritative nameserver atau resolver masih cache jawaban lama. | Query NS dan record melalui `8.8.8.8`, lalu query langsung ke nameserver authoritative Rumahweb. Tunggu TTL/cache bila authoritative sudah benar. |
| Renewal Certbot gagal | Port 80/firewall, DNS, atau Nginx challenge tidak tersedia. | Periksa A record, UFW 80/tcp, Nginx config/log, dan jalankan `certbot renew --dry-run`. |
| SSH key ditolak | Owner/permission `.ssh` salah, key tidak di `authorized_keys`, atau konfigurasi sshd invalid. | Pastikan owner `ubuntu`, mode direktori `700`, file `600`, lalu `sshd -t`; jangan tutup sesi lama sebelum akses baru berhasil. |
| Upload gambar gagal | Batas Nginx/Multer, file type/size, credential/bucket Supabase, atau koneksi storage. | Baca log API dan validasi file; pastikan secret provider berada di environment server dan cocok dengan bucket yang dikonfigurasi. |

Automatic database backup belum dikonfigurasi dan merupakan pekerjaan maintenance berikutnya. Sebelum operasi berisiko pada schema/data, siapkan backup teruji di luar container/volume yang sama dan prosedur restore. Jangan menganggap named volume sebagai backup.

## W. Dependency Security

Audit dependency dilakukan saat proses deployment setelah instalasi/penyesuaian dependency. `npm install` memasang dependency dan memperbarui lockfile bila manifest berubah; jalankan di development dan tinjau perubahan lockfile. Pada clean install CI/build gunakan `npm ci` agar isi `package-lock.json` dipasang tepat dan tidak diubah.

```bash
npm ls prisma effect mysql2
npm audit
npm audit --omit=dev
```

`npm ls` menampilkan dependency tree/version yang terpasang untuk tiga package, membantu memastikan override benar-benar diterapkan. `npm audit` memeriksa seluruh dependency tree terhadap advisories yang diketahui saat command dijalankan. `--omit=dev` membatasi audit pada dependency production; output sehat berisi `0 vulnerabilities` untuk scope tersebut. Hasil audit berubah seiring advisory baru diterbitkan, jadi angka di bawah adalah snapshot waktu deployment, bukan jaminan untuk masa depan.

Overrides yang tercatat pada `package.json`:

- `effect` dipatok ke `3.22.1` untuk dependency `@prisma/config@7.10.1`.
- `mysql2` dipatok ke `3.25.0` untuk Prisma 7.10.1.
- Prisma tetap pada 7.10.1; dependency tidak dipaksa upgrade ke Prisma 8.

Saat pemeriksaan deployment, production dependency audit menunjukkan **0 vulnerabilities**. Full dependency tree masih menunjukkan **7 temuan: 4 low, 1 moderate, dan 2 high**, termasuk temuan di development dependencies. Karena itu jangan menyebut seluruh dependency tree bebas temuan. `npm audit fix --force` tidak dipakai karena dapat memaksa perubahan major version, termasuk upgrade Prisma yang tidak direncanakan. Tinjau advisory dan kompatibilitas secara terpisah sebelum memperbarui dependency.
