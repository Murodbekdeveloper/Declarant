-- CreateEnum
CREATE TYPE "DocumentType" AS ENUM ('DEKLARATSIYA', 'INVOICE', 'PACKING_LIST', 'CMR', 'GENERIC', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "documents" (
    "id" UUID NOT NULL,
    "job_id" TEXT NOT NULL,
    "document_type" "DocumentType" NOT NULL DEFAULT 'UNKNOWN',
    "status" "DocumentStatus" NOT NULL DEFAULT 'PENDING',
    "file_paths" JSONB NOT NULL,
    "mime_types" JSONB NOT NULL,
    "original_filenames" JSONB NOT NULL,
    "total_size_bytes" INTEGER NOT NULL,
    "total_pages" INTEGER NOT NULL DEFAULT 1,
    "pages_processed" INTEGER NOT NULL DEFAULT 0,
    "extracted_data" JSONB,
    "extracted_pages" JSONB,
    "error_message" TEXT,
    "ai_model_used" TEXT,
    "processing_ms" INTEGER,
    "tokens_used" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "processed_at" TIMESTAMP(3),

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "documents_job_id_key" ON "documents"("job_id");

-- CreateIndex
CREATE INDEX "documents_status_idx" ON "documents"("status");

-- CreateIndex
CREATE INDEX "documents_document_type_idx" ON "documents"("document_type");

-- CreateIndex
CREATE INDEX "documents_created_at_idx" ON "documents"("created_at");
