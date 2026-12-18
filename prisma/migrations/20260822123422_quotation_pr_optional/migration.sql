-- DropForeignKey
ALTER TABLE "Quotation" DROP CONSTRAINT "Quotation_purchaseRequestId_fkey";

-- AlterTable
ALTER TABLE "Quotation" ALTER COLUMN "purchaseRequestId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_purchaseRequestId_fkey" FOREIGN KEY ("purchaseRequestId") REFERENCES "PurchaseRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;
