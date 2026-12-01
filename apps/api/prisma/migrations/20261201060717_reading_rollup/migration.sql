-- CreateTable
CREATE TABLE "ReadingRollup" (
    "id" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "variable" "Variable" NOT NULL,
    "bucketStart" TIMESTAMP(3) NOT NULL,
    "bucketMinutes" INTEGER NOT NULL,
    "sum" DOUBLE PRECISION NOT NULL,
    "count" INTEGER NOT NULL,
    "min" DOUBLE PRECISION NOT NULL,
    "max" DOUBLE PRECISION NOT NULL,
    "first" DOUBLE PRECISION NOT NULL,
    "last" DOUBLE PRECISION NOT NULL,
    "firstTs" TIMESTAMP(3) NOT NULL,
    "lastTs" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReadingRollup_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReadingRollup_variable_bucketStart_idx" ON "ReadingRollup"("variable", "bucketStart");

-- CreateIndex
CREATE UNIQUE INDEX "ReadingRollup_locationId_variable_bucketStart_bucketMinutes_key" ON "ReadingRollup"("locationId", "variable", "bucketStart", "bucketMinutes");

-- AddForeignKey
ALTER TABLE "ReadingRollup" ADD CONSTRAINT "ReadingRollup_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE CASCADE ON UPDATE CASCADE;
