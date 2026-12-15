-- CreateTable
CREATE TABLE "RealCapitalReport" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "lens" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en',
    "monthStatus" TEXT NOT NULL,
    "triggerType" TEXT NOT NULL,
    "modelId" TEXT NOT NULL,
    "reportJson" JSONB NOT NULL,
    "contextJson" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RealCapitalReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RealCapitalReport_userId_month_idx" ON "RealCapitalReport"("userId", "month");

-- CreateIndex
CREATE UNIQUE INDEX "RealCapitalReport_userId_month_lens_language_key" ON "RealCapitalReport"("userId", "month", "lens", "language");

-- AddForeignKey
ALTER TABLE "RealCapitalReport" ADD CONSTRAINT "RealCapitalReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("clerkUserId") ON DELETE CASCADE ON UPDATE CASCADE;
