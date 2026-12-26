-- AlterEnum
ALTER TYPE "DeclarationStatus" ADD VALUE 'DRAFT';

-- AlterTable
ALTER TABLE "declarations" ALTER COLUMN "telegram_token" DROP NOT NULL;

-- CreateTable
CREATE TABLE "attachments" (
    "id" UUID NOT NULL,
    "declaration_id" UUID,
    "original_name" TEXT NOT NULL,
    "mime_type" TEXT,
    "size_bytes" INTEGER NOT NULL,
    "file_path" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attachments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "attachments_declaration_id_idx" ON "attachments"("declaration_id");

-- AddForeignKey
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_declaration_id_fkey" FOREIGN KEY ("declaration_id") REFERENCES "declarations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
