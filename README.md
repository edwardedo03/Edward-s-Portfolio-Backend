# Portfolio Backend — Catatan Belajar NestJS

> Dokumentasi ini menjelaskan implementasi yang ditemukan di repository pada 16 Desember 2026. Contoh dan status fitur merujuk pada source code saat ini; bagian rencana pengembangan ditandai terpisah.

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

### Arsitektur komunikasi

Secara target, Next.js dan aplikasi Flutter dapat menjadi client REST API. Namun implementasi repository sekarang menunjukkan Next.js mengambil data langsung dari Supabase; belum ditemukan pemanggilan API NestJS dari frontend. Folder `portfolio-mobile` juga belum berisi source file yang terlihat. Karena itu, panah putus-putus di diagram menunjukkan integrasi yang masih direncanakan, bukan fitur aktif.

```mermaid
flowchart LR
  subgraph Current[Alur yang terlihat saat ini]
    Next[Next.js portfolio] -->|Supabase client| Supabase[(Supabase)]
    Nest[NestJS REST API] --> Prisma[Prisma Client]
    Prisma --> PG[(PostgreSQL)]
  end
  Next -. Integrasi API direncanakan .-> Nest
  Flutter[Flutter Admin — belum ada source] -. Integrasi direncanakan .-> Nest
```

Backend berperan sebagai pusat pengelolaan data dan autentikasi untuk client yang menggunakannya. Resource portfolio dapat dibaca secara publik; operasi tulis CRUD memerlukan token admin.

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

- `portfolio-backend/prisma/schema.prisma` mendefinisikan model, kolom, tipe, default, relasi, dan nama tabel.
- `portfolio-backend/prisma7.config.ts` memberi lokasi schema/migration dan URL datasource dari `DATABASE_URL`. Nama file bukan default `prisma.config.ts`, jadi CLI perlu `--config prisma7.config.ts`.
- `prisma/migrations` menyimpan perubahan database berurutan dalam SQL. `migrate dev` untuk development; `migrate deploy` menerapkan migration yang sudah ada saat deploy.
- Generator mengeluarkan client di `src/generated/prisma`, yang diabaikan Git dan dibuat dengan `prisma generate`.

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

| Variable                                            | Kegunaan                                                     |
| --------------------------------------------------- | ------------------------------------------------------------ |
| `DATABASE_URL`                                      | Koneksi Prisma ke PostgreSQL.                                |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Membuat database dalam container Docker Compose.             |
| `POSTGRES_PORT`                                     | Port host; Compose memakai `5433` jika tidak ditentukan.     |
| `JWT_SECRET`                                        | Menandatangani dan memverifikasi access token.               |
| `JWT_EXPIRES_IN`                                    | Masa berlaku token yang ditandatangani.                      |
| `EMAIL_ADMIN`, `PASSWORD_ADMIN`                     | Input credential seed admin; password disimpan sebagai hash. |
| `PORT`                                              | Port HTTP NestJS; default `3000`.                            |

File `.env` ada secara lokal di backend dan diabaikan oleh Git. Tidak ditemukan `.env.example`. Buat file environment sendiri; jangan salin secret ke README, source, commit, log, atau screenshot. Frontend memiliki variable Supabase berbeda: `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Prefix `NEXT_PUBLIC_` berarti nilainya dapat dibaca browser, jadi jangan isi dengan secret server.

Development dapat memakai PostgreSQL lokal via Docker Compose. Production sebaiknya memakai secret manager/environment platform deploy, secret kuat, database network terbatas, backup, dan TLS. `.env` tidak boleh di-commit karena dapat berisi password dan signing key.

## L. Database Seeding

Seeding mengisi data awal yang diperlukan aplikasi; di repository ini seed membuat akun admin. File `prisma/seed.ts`:

1. Memuat environment lewat `dotenv/config`.
2. Membuat adapter `PrismaPg` dan PrismaClient dari `DATABASE_URL`.
3. Membaca `EMAIL_ADMIN` serta `PASSWORD_ADMIN`.
4. Membuat hash Argon2 melalui `argon2.hash(password)`.
5. Memakai `upsert` berdasarkan email: membuat admin baru, atau memperbarui hash password admin yang ada.
6. Menutup koneksi Prisma pada blok `finally`.

Password disimpan sebagai hash supaya kebocoran tabel tidak langsung mengungkap password asli. Seed tidak mengembalikan password/hash ke API response.

**Catatan implementasi saat ini:** seed file tersedia, tetapi `prisma7.config.ts` belum memiliki `migrations.seed`, `package.json` belum memiliki script seed, dan `tsx` belum tercantum sebagai dependency. Jadi belum ada command seed repository yang tersambung. Prisma 7 hanya menjalankan seeding melalui command yang dikonfigurasi pada `migrations.seed`; file `prisma/seed.ts` tidak otomatis ditemukan. Lihat [dokumentasi seeding Prisma 7](https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/seeding) dan [referensi Prisma config](https://www.prisma.io/docs/orm/v7/reference/prisma-config-reference). Jangan jalankan seed sebelum koneksi dan runtime TypeScript disiapkan.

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

Buat `.env` lokal. File contoh tidak ditemukan di repository. Berikut nama variable dan placeholder aman; ganti placeholder pada mesin lokal dan jangan commit secret:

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
PORT=3000
```

`PORT` boleh dihilangkan untuk memakai default `3000`.

### 3. Jalankan PostgreSQL

Docker Compose backend hanya menjalankan database, bukan container NestJS:

```bash
docker compose up -d database
```

Port container PostgreSQL `5432` dipetakan ke host `POSTGRES_PORT`, default `5433`.

### 4. Generate Prisma Client dan jalankan migration

Karena config bernama `prisma7.config.ts`, berikan opsi config eksplisit:

```bash
npx prisma generate --config prisma7.config.ts
npx prisma migrate dev --config prisma7.config.ts
```

`generate` membangun Prisma Client dari schema. `migrate dev` menerapkan migration development dan dapat membuat migration baru jika ada schema drift/perubahan; tinjau hasilnya sebelum commit. Untuk deploy gunakan `migrate deploy` agar migration yang sudah ada diterapkan.

### 5. Admin seed

Seed belum terdaftar di `prisma7.config.ts` atau script npm, jadi belum ada command seed project yang siap pakai. Runtime TypeScript/command perlu disiapkan dahulu. Lihat [Database Seeding](#l-database-seeding). Setelah terkonfigurasi menurut Prisma 7, command umumnya `npx prisma db seed --config prisma7.config.ts`.

### 6. Jalankan NestJS

```bash
npm run start:dev
```

Server memakai `PORT` atau `3000`. Root: `http://localhost:3000/api`; health: `/api/health`; Swagger UI: `/api/docs`.

Script lain di `package.json`: `npm run build`, `npm run start`, `npm run start:prod`, `npm test`, `npm run test:e2e`, dan `npm run lint`. Unit test yang ditemukan hanya untuk AppController; e2e test hanya memeriksa root endpoint.

## Q. Arsitektur Saat Ini dan Rencana

### Sudah ditemukan di source

- NestJS REST API dengan module CRUD.
- PostgreSQL dan Prisma 7 dengan adapter `pg`, schema, migration, serta PrismaService.
- Login admin berbasis Argon2 dan JWT.
- Guard pada `POST`, `PATCH`, dan `DELETE` lima resource CRUD.
- GET CRUD dan login public; root dan health endpoint tersedia.
- Swagger UI pada `/api/docs`.
- Docker Compose menyediakan PostgreSQL development.

### Belum ditemukan sebagai implementasi selesai

- Integrasi Next.js ke NestJS: frontend saat ini memakai Supabase client untuk membaca personal data, proyek, dan sertifikat.
- Source aplikasi Flutter Admin: folder `portfolio-mobile` belum berisi source file yang terlihat.
- Cloudflare R2/upload service: field gambar hanya menyimpan URL/path di database.
- Refresh token, logout/revocation, role/permission authorization, atau CRUD admin API.
- Seed command Prisma 7 yang terkonfigurasi.
- Container untuk NestJS, deployment VPS, reverse proxy, dan HTTPS.
- Test DTO, CRUD service, autentikasi, atau route protected. Test tersedia hanya untuk AppController dan root e2e.

### Rencana pengembangan

Cloudflare R2, integrasi Next.js, integrasi Flutter Admin, testing lebih lengkap, deployment Ubuntu VPS dengan Docker, reverse proxy, dan HTTPS adalah rencana, bukan fitur yang telah selesai.

## Hal yang perlu diperiksa manual

1. Default `shortName` di Prisma saat ini adalah `"32"`; pastikan nilai tersebut disengaja.
2. `JWT_EXPIRES_IN` menentukan expiry token, sedangkan response login selalu melaporkan `15m`.
3. Konfigurasikan seed command/runtime sebelum mencoba membuat admin melalui seed.
4. Swagger belum mendaftarkan bearer scheme, sehingga route protected belum dapat diotorisasi melalui Swagger UI.
5. Pastikan frontend memang akan tetap membaca Supabase langsung atau akan beralih ke NestJS API.
