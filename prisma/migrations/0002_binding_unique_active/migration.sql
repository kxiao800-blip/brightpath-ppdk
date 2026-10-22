-- One ACTIVE binding per student, enforced at DB level as a race-safe
-- backstop for the non-transactional (find-then-create) binding flow of
-- the Neon HTTP driver (no interactive transactions available).
CREATE UNIQUE INDEX IF NOT EXISTS "DeviceBinding_active_student_unique"
ON "DeviceBinding"("studentId")
WHERE "status" = 'ACTIVE';
