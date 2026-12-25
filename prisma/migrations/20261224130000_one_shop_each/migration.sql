-- the app knows one shop per owner, so two requests at once must not make two
DROP INDEX "Shop_ownerId_idx";
CREATE UNIQUE INDEX "Shop_ownerId_key" ON "Shop"("ownerId");
