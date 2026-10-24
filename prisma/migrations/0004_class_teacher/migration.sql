-- 0004: a class belongs to exactly one teacher, assigned by an admin.
-- Nullable so existing classes survive the migration; the seed/backfill
-- assigns the two demo classes to Farah.
ALTER TABLE "Class" ADD COLUMN "teacherId" TEXT;

CREATE INDEX "Class_teacherId_idx" ON "Class"("teacherId");

ALTER TABLE "Class"
  ADD CONSTRAINT "Class_teacherId_fkey"
  FOREIGN KEY ("teacherId") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
