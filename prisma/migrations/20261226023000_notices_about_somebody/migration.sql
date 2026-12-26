-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "fromId" TEXT;

-- CreateIndex
CREATE INDEX "Notification_fromId_idx" ON "Notification"("fromId");

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
