/*
  Warnings:

  - You are about to drop the column `image_url` on the `certificates` table. All the data in the column will be lost.
  - The primary key for the `personal_data` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `id_edward` on the `personal_data` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "certificates" DROP COLUMN "image_url";

-- AlterTable
ALTER TABLE "personal_data" DROP CONSTRAINT "personal_data_pkey",
DROP COLUMN "id_edward",
ADD COLUMN     "id" BIGSERIAL NOT NULL,
ADD CONSTRAINT "personal_data_pkey" PRIMARY KEY ("id");

-- CreateTable
CREATE TABLE "certificate_images" (
    "id" BIGSERIAL NOT NULL,
    "id_certificate" BIGINT,
    "image_url" TEXT,
    "image_name" TEXT,
    "sort" DECIMAL(65,30),

    CONSTRAINT "certificate_images_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "certificate_images" ADD CONSTRAINT "certificate_images_id_certificate_fkey" FOREIGN KEY ("id_certificate") REFERENCES "certificates"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
