-- black or colour, and how many sittings it will probably take
ALTER TABLE "Booking" ADD COLUMN "palette" "Palette",
  ADD COLUMN "sittings" INTEGER NOT NULL DEFAULT 1;
