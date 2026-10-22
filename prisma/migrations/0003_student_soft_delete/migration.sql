-- Soft delete for student profiles (T2.3): deleting a student must NOT
-- cascade-delete history (device bindings, results, bests). Roster queries
-- filter on deletedAt IS NULL; historical rows keep resolving via the FK.
ALTER TABLE "Student" ADD COLUMN "deletedAt" TIMESTAMP(3);
