-- CreateTable
CREATE TABLE "personal_data" (
    "id_edward" BIGSERIAL NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "full_name" TEXT NOT NULL,
    "short_name" VARCHAR NOT NULL DEFAULT '32',
    "family_name" TEXT,
    "age" INTEGER NOT NULL,
    "current_job" TEXT NOT NULL,
    "job_description" TEXT NOT NULL,
    "city_of_domicile" TEXT NOT NULL,
    "current_institution" TEXT,
    "university_major" TEXT,
    "current_status" TEXT,
    "image_path" TEXT,
    "linkedin_url" TEXT DEFAULT 'https://www.linkedin.com/in/edward-hutauruk-91a701348',
    "github_url" TEXT DEFAULT 'https://github.com/edwardedo03',
    "instagram_url" TEXT DEFAULT 'https://www.instagram.com/edwardedo03/',

    CONSTRAINT "personal_data_pkey" PRIMARY KEY ("id_edward")
);

-- CreateTable
CREATE TABLE "projects" (
    "id" BIGSERIAL NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "project_name" TEXT,
    "category" TEXT,
    "description" TEXT,
    "start_date" DATE,
    "finished_date" DATE,
    "github_repository_url" TEXT,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_images" (
    "id" BIGSERIAL NOT NULL,
    "id_project" BIGINT,
    "image_url" TEXT,
    "image_name" TEXT,
    "sort" DECIMAL(65,30),

    CONSTRAINT "project_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "certificates" (
    "id" BIGSERIAL NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "certificate_name" TEXT,
    "category" TEXT,
    "certificate_authority" TEXT,
    "date_obtained" DATE,
    "credential_url" TEXT,
    "image_url" TEXT,

    CONSTRAINT "certificates_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "project_images" ADD CONSTRAINT "project_images_id_project_fkey" FOREIGN KEY ("id_project") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
