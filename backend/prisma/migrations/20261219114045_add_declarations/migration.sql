-- CreateEnum
CREATE TYPE "DeclarationStatus" AS ENUM ('PENDING_CONFIRMATION', 'CONFIRMED', 'REJECTED');

-- CreateTable
CREATE TABLE "declarations" (
    "id" UUID NOT NULL,
    "number" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "transport_type" TEXT,
    "form_fields" JSONB NOT NULL,
    "goods" JSONB NOT NULL,
    "status" "DeclarationStatus" NOT NULL DEFAULT 'PENDING_CONFIRMATION',
    "telegram_token" TEXT NOT NULL,
    "telegram_message_id" INTEGER,
    "sender" TEXT,
    "receiver" TEXT,
    "carrier_name" TEXT,
    "vehicle_plate" TEXT,
    "invoice_number" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "decided_at" TIMESTAMP(3),

    CONSTRAINT "declarations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "declarations_number_key" ON "declarations"("number");

-- CreateIndex
CREATE UNIQUE INDEX "declarations_telegram_token_key" ON "declarations"("telegram_token");

-- CreateIndex
CREATE INDEX "declarations_category_idx" ON "declarations"("category");

-- CreateIndex
CREATE INDEX "declarations_status_idx" ON "declarations"("status");

-- CreateIndex
CREATE INDEX "declarations_created_at_idx" ON "declarations"("created_at");
