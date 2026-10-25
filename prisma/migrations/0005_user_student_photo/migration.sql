-- 0005: optional real photos for staff and students.
-- Both columns are nullable so existing rows and the preset emoji avatars
-- keep working; photos are uploaded images served from /media/[filename].
ALTER TABLE "User" ADD COLUMN "photoUrl" TEXT;

ALTER TABLE "Student" ADD COLUMN "photoUrl" TEXT;
