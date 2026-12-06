-- Integridad del usuario que actualizo cada umbral. Los IDs huerfanos de
-- bases antiguas se limpian antes de crear la llave foranea.
UPDATE "Threshold" AS threshold
SET "updatedById" = NULL
WHERE threshold."updatedById" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "User" AS app_user WHERE app_user.id = threshold."updatedById"
  );

ALTER TABLE "Threshold"
ADD CONSTRAINT "Threshold_updatedById_fkey"
FOREIGN KEY ("updatedById") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
