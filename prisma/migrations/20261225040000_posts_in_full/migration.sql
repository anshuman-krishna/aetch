ALTER TABLE "LinkPreview" DROP COLUMN "site";

ALTER TABLE "Post" ADD COLUMN "imageAlt" TEXT,
ADD COLUMN "linkUrl" TEXT;

CREATE INDEX "Post_designId_idx" ON "Post"("designId");

ALTER TABLE "Post" ADD CONSTRAINT "Post_linkUrl_fkey" FOREIGN KEY ("linkUrl") REFERENCES "LinkPreview"("url") ON DELETE SET NULL ON UPDATE CASCADE;
